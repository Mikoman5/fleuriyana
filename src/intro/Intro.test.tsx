import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, LANG_STORAGE_KEY } from '../i18n/I18nProvider';
import { appFake } from '../test-fakes/capacitorApp';
import { NativeBackButton } from '../native/NativeBackButton';
import { MemoryRouter } from 'react-router';
import { Intro } from './Intro';
import { WithIntro } from './WithIntro';

// jsdom has no media playback: pretend play() starts (or refuses) as a phone would.
let playResult: () => Promise<void>;
beforeEach(() => {
  playResult = () => Promise.resolve();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { configurable: true, value: false });
    return playResult();
  });
  window.localStorage.setItem(LANG_STORAGE_KEY, 'en');
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderIntro(onDone = vi.fn()) {
  render(
    <I18nProvider>
      <MemoryRouter>
        <NativeBackButton />
        <Intro src="intro.mp4" onDone={onDone} />
      </MemoryRouter>
    </I18nProvider>,
  );
  return onDone;
}

describe('Intro', () => {
  it('plays muted, and Skip ends it', async () => {
    const onDone = renderIntro();
    const video = screen.getByTestId('intro').querySelector('video')!;
    expect(video.muted).toBe(true);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('ends when tapped anywhere', async () => {
    const onDone = renderIntro();
    fireEvent.click(screen.getByTestId('intro'));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('ends by itself when the video finishes', async () => {
    const onDone = renderIntro();
    fireEvent.ended(screen.getByTestId('intro').querySelector('video')!);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('never gets stuck: a broken video goes straight into the app', async () => {
    const onDone = renderIntro();
    fireEvent.error(screen.getByTestId('intro').querySelector('video')!);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('never gets stuck: autoplay refused goes straight into the app', async () => {
    playResult = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));
    const onDone = renderIntro();
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('never gets stuck: a video that silently never starts', async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => new Promise(() => {})); // hangs
    const onDone = renderIntro();
    await act(async () => {
      vi.advanceTimersByTime(2500 + 400);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('Android Back skips the intro instead of closing the app', async () => {
    const onDone = renderIntro();
    act(() => appFake.pressBack());
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(appFake.minimized).toBe(0);
  });

  it('only finishes once, however many ways it is ended', async () => {
    const onDone = renderIntro();
    fireEvent.click(screen.getByTestId('intro'));
    fireEvent.ended(screen.getByTestId('intro').querySelector('video')!);
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 500));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('WithIntro', () => {
  const renderWith = () =>
    render(
      <I18nProvider>
        <MemoryRouter>
          <WithIntro>
            <button type="button">App button</button>
          </WithIntro>
        </MemoryRouter>
      </I18nProvider>,
    );

  it('blocks the app while playing, then hands over', async () => {
    document.documentElement.classList.add('intro-pending');
    renderWith();
    const app = screen.getByRole('button', { name: 'App button', hidden: true });
    expect(app.closest('[inert]')).not.toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(screen.queryByTestId('intro')).not.toBeInTheDocument());
    expect(app.closest('[inert]')).toBeNull();
    expect(document.documentElement.classList.contains('intro-pending')).toBe(false);
  });

  it('is skipped entirely when the phone asks for reduced motion', () => {
    document.documentElement.classList.add('intro-pending');
    // jsdom has no matchMedia at all: provide one that answers "reduce" for this test only.
    window.matchMedia = ((q: string) =>
      ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
    try {
      renderWith();
      expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
      expect(document.documentElement.classList.contains('intro-pending')).toBe(false);
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });
});
