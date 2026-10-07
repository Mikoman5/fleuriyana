import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { endBloom, startBloom } from '../data/blooms';
import { db } from '../data/db';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput } from '../data/types';
import { addDays, toDateKey } from '../lib/dates';
import { renderApp } from '../test-utils';

const today = () => toDateKey(new Date());
const add = (name: string) => createOrchid({ ...emptyOrchidInput(), name });

describe('blooms on the orchid page', () => {
  it('starts a bloom with a flower count, then ends it', async () => {
    const o = await add('Bloomer');
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);

    await user.click(await screen.findByRole('button', { name: 'New bloom' }));
    const dialog = screen.getByRole('dialog', { name: 'New bloom' });
    expect(within(dialog).getByLabelText('First flower opened on')).toHaveFocus();
    expect(within(dialog).getByLabelText('First flower opened on')).toHaveValue(today());
    await user.type(within(dialog).getByLabelText('Number of flowers (optional)'), '12');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('button', { name: 'Bloom ended' })).toBeInTheDocument();
    expect(screen.getByText('1 day · 12 flowers')).toBeInTheDocument();
    expect((await db.orchids.get(o.id))?.bloomingSince).toBe(today());

    await user.click(screen.getByRole('button', { name: 'Bloom ended' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Bloom ended' })).getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: 'New bloom' })).toBeInTheDocument();
    expect(screen.getByText('1 bloom')).toBeInTheDocument();
    expect((await db.orchids.get(o.id))?.bloomingSince).toBeNull();
  });

  it('rejects a bad flower count and a future date, keeping the dialog open', async () => {
    const o = await add('Picky');
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: 'New bloom' }));
    const dialog = screen.getByRole('dialog');

    await user.type(within(dialog).getByLabelText('Number of flowers (optional)'), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter a whole number from 1 to 999.');

    await user.clear(within(dialog).getByLabelText('Number of flowers (optional)'));
    const date = within(dialog).getByLabelText('First flower opened on');
    await user.clear(date);
    await user.type(date, addDays(today(), 1));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('The date can’t be in the future.');
    expect(await db.blooms.count()).toBe(0);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('refuses an end date before the bloom started', async () => {
    const o = await add('Early');
    await startBloom(o.id, { startDate: addDays(today(), -3), flowers: null, note: '' }, today());
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: 'Bloom ended' }));
    const dialog = screen.getByRole('dialog');
    const date = within(dialog).getByLabelText('Last flower fell on');
    await user.clear(date);
    await user.type(date, addDays(today(), -5));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/the end can’t be earlier/);
    expect((await db.orchids.get(o.id))?.bloomingSince).toBe(addDays(today(), -3));
  });

  it('deletes a bloom after confirmation', async () => {
    const o = await add('Oops');
    await startBloom(o.id, { startDate: today(), flowers: null, note: '' }, today());
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: /^Delete bloom/ }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect(await db.blooms.count()).toBe(0));
    expect(await screen.findByRole('button', { name: 'New bloom' })).toBeInTheDocument();
  });
});

describe('blooms elsewhere', () => {
  it('shows the badge, the filter and the Home section', async () => {
    const a = await add('Flowering');
    await add('Resting');
    await startBloom(a.id, { startDate: today(), flowers: null, note: '' }, today());
    const user = userEvent.setup();
    renderApp('/orchids');
    expect(await screen.findByText('In bloom', { selector: '.bloom-badge' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'In bloom' }));
    expect(screen.getByText('Flowering')).toBeInTheDocument();
    expect(screen.queryByText('Resting')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Home' }));
    const section = await screen.findByRole('region', { name: 'In bloom now' });
    expect(within(section).getByText('Flowering')).toBeInTheDocument();
    expect(within(section).queryByText('Resting')).not.toBeInTheDocument();
  });

  it('lists bloom start and end in the journal, newest first, without delete buttons', async () => {
    const o = await add('Journaled');
    await startBloom(o.id, { startDate: addDays(today(), -10), flowers: null, note: '' }, today());
    await endBloom(o.id, today(), today());
    renderApp('/journal');
    const todaySection = await screen.findByRole('region', { name: 'Today' });
    expect(within(todaySection).getByText('Bloom ended')).toBeInTheDocument();
    expect(within(todaySection).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Bloom started')).toBeInTheDocument();
  });

  it('uses Russian plurals for flowers and days', async () => {
    const o = await add('Цветущая');
    await startBloom(o.id, { startDate: addDays(today(), -4), flowers: 22, note: '' }, today());
    renderApp(`/orchids/${o.id}`, 'ru');
    expect(await screen.findByText('5 дней · 22 цветка')).toBeInTheDocument();
  });
});
