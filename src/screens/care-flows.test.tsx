import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { logCare } from '../data/care';
import { db } from '../data/db';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput, type OrchidInput } from '../data/types';
import { addDays, toDateKey } from '../lib/dates';
import { renderApp } from '../test-utils';

const today = () => toDateKey(new Date());
const add = (name: string, over: Partial<OrchidInput> = {}) => createOrchid({ ...emptyOrchidInput(), name, ...over });

describe('Care screen', () => {
  it('lists what is due, most overdue first, and marks one done', async () => {
    const recent = await add('Recent');
    const late = await add('Late');
    const fine = await add('Fine');
    await logCare([recent.id], 'water', addDays(today(), -7)); // due today
    await logCare([late.id], 'water', addDays(today(), -10)); // 3 days overdue
    await logCare([fine.id], 'water', addDays(today(), -2)); // not due

    const user = userEvent.setup();
    renderApp('/care');
    const list = await screen.findByRole('list');
    const names = within(list).getAllByText(/^(Recent|Late|Fine)$/).map((el) => el.textContent);
    expect(names).toEqual(['Late', 'Recent']);
    expect(within(list).getByText('#2 · 3 days overdue')).toBeInTheDocument();
    expect(within(list).getByText('#1 · Due today')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark Late watered' }));
    expect(await screen.findByRole('heading', { name: 'Done today' })).toBeInTheDocument();
    expect((await db.orchids.get(late.id))?.lastWatered).toBe(today());

    // Undo puts it back.
    await user.click(screen.getByRole('button', { name: 'Undo Late' }));
    await waitFor(async () => expect((await db.orchids.get(late.id))?.lastWatered).toBe(addDays(today(), -10)));
    expect(await screen.findByRole('button', { name: 'Mark Late watered' })).toBeInTheDocument();
  });

  it('marks everything due in one tap', async () => {
    await add('A');
    await add('B'); // never watered → due from the day added (today)
    const user = userEvent.setup();
    renderApp('/care');
    await user.click(await screen.findByRole('button', { name: 'Mark all done' }));
    expect(await screen.findByText('All done for today')).toBeInTheDocument();
    expect(await db.careEvents.count()).toBe(2);
  });

  it('switches to fertilizing and shows a future day read-only', async () => {
    const o = await add('Feeder', { fertilizeEveryDays: 3 });
    await logCare([o.id], 'fertilize', today());
    const user = userEvent.setup();
    renderApp('/care');
    await user.click(await screen.findByRole('radio', { name: 'Fertilize' }));
    expect(screen.getByText('All done for today')).toBeInTheDocument();

    const in3 = screen.getAllByRole('button', { pressed: false })[2]!; // today+3 (index 3 overall, today is pressed)
    await user.click(in3);
    expect(screen.getByText('Feeder')).toBeInTheDocument();
    expect(screen.getByText('#1 · every 3 days')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark Feeder/ })).not.toBeInTheDocument();
  });

  it('explains when no orchid has a feeding schedule', async () => {
    await add('No food', { fertilizeEveryDays: null });
    const user = userEvent.setup();
    renderApp('/care');
    await user.click(await screen.findByRole('radio', { name: 'Fertilize' }));
    expect(screen.getByText(/No orchid has a feeding schedule/)).toBeInTheDocument();
  });

  it('speaks Russian plurals for overdue days', async () => {
    const o = await add('Поздняя');
    await logCare([o.id], 'water', addDays(today(), -12)); // 5 days overdue
    renderApp('/care', 'ru');
    expect(await screen.findByText('#1 · просрочено на 5 дней')).toBeInTheDocument();
  });
});

describe('Orchid page care card', () => {
  it('logs watering with one tap and can undo it', async () => {
    const o = await add('Tapper');
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: 'Watered' }));
    await waitFor(async () => expect((await db.orchids.get(o.id))?.lastWatered).toBe(today()));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect((await db.orchids.get(o.id))?.lastWatered).toBeNull());
  });
});

describe('Home today card', () => {
  it('counts what is due and links to Care', async () => {
    await add('Thirsty one');
    await add('Thirsty two', { fertilizeEveryDays: null });
    const user = userEvent.setup();
    renderApp('/');
    expect(await screen.findByText('2 orchids need water · 1 needs fertilizer')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'See today’s care' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Care' })).toBeInTheDocument();
  });
});

describe('Journal', () => {
  it('shows history by day and deleting an entry recalculates the schedule', async () => {
    const o = await add('Logged');
    await logCare([o.id], 'water', addDays(today(), -1));
    await logCare([o.id], 'water', today());
    await logCare([o.id], 'fertilize', today());

    const user = userEvent.setup();
    renderApp('/journal');
    const todaySection = await screen.findByRole('region', { name: 'Today' });
    expect(within(todaySection).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Yesterday' })).toBeInTheDocument();

    await user.click(within(todaySection).getByRole('button', { name: 'Delete entry: Watered · Logged' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect((await db.orchids.get(o.id))?.lastWatered).toBe(addDays(today(), -1)));
    expect(await db.careEvents.count()).toBe(2);
  });
});

describe('Form fertilizing switch', () => {
  it('turning the schedule off saves null', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    await user.type(screen.getByLabelText('Name'), 'No feeding');
    await user.click(screen.getByRole('switch', { name: 'Fertilize on a schedule' }));
    expect(screen.queryByText('every 14 days')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save orchid' }));
    await screen.findByRole('heading', { level: 1, name: 'No feeding' });
    const saved = await db.orchids.toArray();
    expect(saved[0]?.fertilizeEveryDays).toBeNull();
  });
});
