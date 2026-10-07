import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { db } from '../data/db';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput } from '../data/types';
import { appFake } from '../test-fakes/capacitorApp';
import { renderApp } from '../test-utils';

const back = () => act(() => appFake.pressBack());

describe('Android Back button', () => {
  it('on the add form: asks before discarding, Back again keeps editing', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    await user.type(screen.getByLabelText('Name'), 'Typed');
    back();
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard changes?' });
    back(); // Back closes the dialog, not the form
    expect(dialog).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Typed');

    back();
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
    expect(await db.orchids.count()).toBe(0);
  });

  it('on an untouched form: just closes it', async () => {
    renderApp('/add');
    back();
    expect(await screen.findByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
  });

  it('goes back through screens, then to Home, then puts the app in the background', async () => {
    const o = await createOrchid({ ...emptyOrchidInput(), name: 'Back test' });
    const user = userEvent.setup();
    renderApp('/orchids');
    await user.click(await screen.findByText('Back test'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Back test' })).toBeInTheDocument();

    back();
    expect(await screen.findByRole('heading', { level: 1, name: 'Orchids' })).toBeInTheDocument();
    back(); // first screen in this session, not Home → Home
    expect(await screen.findByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
    back(); // Home → background
    await waitFor(() => expect(appFake.minimized).toBe(1));
    back(); // and again: Back on Home must never go dead
    await waitFor(() => expect(appFake.minimized).toBe(2));
    expect(o.id).toBeTruthy();
  });

  it('Back on Home leaves the app even after moving between tabs', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('link', { name: 'Care' }));
    await user.click(screen.getByRole('link', { name: 'Home' }));
    back();
    await waitFor(() => expect(appFake.minimized).toBe(1));
  });

  it('closes a bloom dialog before anything else', async () => {
    const o = await createOrchid({ ...emptyOrchidInput(), name: 'Dialog test' });
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: 'New bloom' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    back();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Dialog test' })).toBeInTheDocument();
  });
});
