import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LANG_STORAGE_KEY } from './i18n/I18nProvider';
import { THEME_STORAGE_KEY } from './theme/theme';
import { renderApp } from './test-utils';

describe('App shell', () => {
  it('opens on Home with the empty collection', async () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
    expect(await screen.findByText('No orchids yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });

  it('moves between tabs with the bottom menu', async () => {
    const user = userEvent.setup();
    renderApp();
    for (const [tab, heading] of [
      ['Orchids', 'Orchids'],
      ['Care', 'Care'],
      ['Journal', 'Journal'],
      ['More', 'More'],
      ['Home', 'My orchids'],
    ] as const) {
      await user.click(screen.getByRole('link', { name: tab }));
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page');
    }
  });

  it('switches to Russian and remembers it', async () => {
    const user = userEvent.setup();
    renderApp('/more');
    await user.click(screen.getByRole('radio', { name: 'Русский' }));
    expect(screen.getByRole('link', { name: 'Главная' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('ru');
    expect(window.localStorage.getItem(LANG_STORAGE_KEY)).toBe('ru');
  });

  it('switches to dark and remembers it', async () => {
    const user = userEvent.setup();
    renderApp('/more');
    expect(screen.getByRole('radio', { name: 'Auto' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('sends unknown addresses Home', () => {
    renderApp('/nope');
    expect(screen.getByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
  });

  it('hides the bottom menu on the add form', () => {
    renderApp('/add');
    expect(screen.getByRole('heading', { level: 1, name: 'Add orchid' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});
