import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../data/db';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput } from '../data/types';
import { ImageReadError, processImage } from '../lib/images';
import { fakePhoto, renderApp } from '../test-utils';

// jsdom has no canvas/createImageBitmap; compression itself is covered by images.test.ts.
vi.mock('../lib/images', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/images')>();
  return { ...actual, processImage: vi.fn() };
});

const add = (name: string, over = {}) => createOrchid({ ...emptyOrchidInput(), name, ...over });
const jpeg = (name = 'flower.jpg') => new File(['x'], name, { type: 'image/jpeg' });
const fileInputs = () => document.querySelectorAll<HTMLInputElement>('input[type="file"]');

beforeEach(() => {
  vi.mocked(processImage).mockReset();
  vi.mocked(processImage).mockImplementation(async () => fakePhoto());
});

describe('adding an orchid', () => {
  it('saves and opens the new orchid, numbered #1', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    await user.type(screen.getByLabelText('Name'), 'Cattleya walkeriana');
    await user.type(screen.getByLabelText('Genus'), 'Cattleya');
    await user.click(screen.getByRole('radio', { name: 'Intermediate' }));
    await user.click(screen.getByRole('button', { name: 'More days' }));
    await user.click(screen.getByRole('button', { name: 'Save orchid' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Cattleya walkeriana' })).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Watering · every 8 days')).toBeInTheDocument();
    expect(screen.getByText('Fertilizing · every 14 days')).toBeInTheDocument();
    expect(await db.orchids.count()).toBe(1);
  });

  it('asks for a name and saves nothing without one', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    await user.click(screen.getByRole('button', { name: 'Save orchid' }));
    expect(screen.getByText('Please enter a name.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(await db.orchids.count()).toBe(0);
  });

  it('adds gallery photos, marks the first as cover, and stores them', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    const gallery = fileInputs()[1]!;
    await user.upload(gallery, [jpeg('a.jpg'), jpeg('b.jpg')]);

    expect(await screen.findByText('Cover')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove photo 2' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove photo 2' }));
    expect(screen.queryByRole('button', { name: 'Remove photo 2' })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'Aerangis');
    await user.click(screen.getByRole('button', { name: 'Save orchid' }));
    await screen.findByRole('heading', { level: 1, name: 'Aerangis' });
    expect(await db.photos.count()).toBe(1);
  });

  it('explains when a photo cannot be read', async () => {
    vi.mocked(processImage).mockRejectedValue(new ImageReadError('bad'));
    const user = userEvent.setup();
    renderApp('/add');
    await user.upload(fileInputs()[0]!, jpeg());
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t read that photo');
  });

  it('asks before discarding typed changes', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    await user.type(screen.getByLabelText('Name'), 'Half typed');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    const dialog = screen.getByRole('alertdialog', { name: 'Discard changes?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Half typed');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
    expect(await db.orchids.count()).toBe(0);
  });

  it('closes straight away when nothing was changed', async () => {
    const user = userEvent.setup();
    renderApp('/add');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'My orchids' })).toBeInTheDocument();
  });
});

describe('editing and deleting', () => {
  it('edits an orchid and returns to it', async () => {
    const o = await add('Old name', { genus: 'Cattleya' });
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}/edit`);
    const name = await screen.findByLabelText('Name');
    expect(name).toHaveValue('Old name');
    await user.clear(name);
    await user.type(name, 'New name');
    await user.click(screen.getByRole('button', { name: 'Save orchid' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'New name' })).toBeInTheDocument();
    expect((await db.orchids.get(o.id))?.name).toBe('New name');
  });

  it('deletes after confirmation and goes to the list', async () => {
    const o = await add('Doomed', {});
    await createOrchid({ ...emptyOrchidInput(), name: 'Survivor' }, [fakePhoto()]);
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: 'Delete orchid' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Doomed?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Orchids' })).toBeInTheDocument();
    expect(await screen.findByText('Survivor')).toBeInTheDocument();
    expect(screen.queryByText('Doomed')).not.toBeInTheDocument();
    await waitFor(async () => expect(await db.orchids.get(o.id)).toBeUndefined());
  });

  it('cancelling delete keeps the orchid', async () => {
    const o = await add('Kept');
    const user = userEvent.setup();
    renderApp(`/orchids/${o.id}`);
    await user.click(await screen.findByRole('button', { name: 'Delete orchid' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await db.orchids.get(o.id)).toBeDefined();
  });

  it('shows "not found" for a missing orchid', async () => {
    renderApp('/orchids/does-not-exist');
    expect(await screen.findByText('Orchid not found')).toBeInTheDocument();
  });
});

describe('the list and Home', () => {
  it('searches and filters', async () => {
    await add('Cattleya walkeriana', { genus: 'Cattleya' });
    await add('Aerangis biloba', { genus: 'Aerangis', growing: 'mounted' });
    const user = userEvent.setup();
    renderApp('/orchids');
    expect(await screen.findByText('2 plants')).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox'), 'cattl');
    expect(screen.getByText('Cattleya walkeriana')).toBeInTheDocument();
    expect(screen.queryByText('Aerangis biloba')).not.toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox'));
    await user.click(screen.getByRole('radio', { name: 'Mounted' }));
    expect(screen.getByText('Aerangis biloba')).toBeInTheDocument();
    expect(screen.queryByText('Cattleya walkeriana')).not.toBeInTheDocument();

    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('Nothing found')).toBeInTheDocument();
  });

  it('uses Russian plurals for the count', async () => {
    await add('Одна');
    await add('Две');
    renderApp('/orchids', 'ru');
    expect(await screen.findByText('2 растения')).toBeInTheDocument();
  });

  it('Home shows counts and the recently added', async () => {
    await add('First', { genus: 'Cattleya' });
    await add('Second', { genus: 'cattleya' });
    await add('Third', { genus: 'Phalaenopsis' });
    renderApp('/');
    expect(await screen.findByText('Recently added')).toBeInTheDocument();
    const values = screen.getAllByText(/^\d+$/, { selector: '.stat-value' }).map((el) => el.textContent);
    const labels = screen.getAllByText(/.+/, { selector: '.stat-label' }).map((el) => el.textContent);
    // 3 orchids, none in bloom, 3 never watered (so due today), 2 genera (Cattleya counted once).
    expect(values).toEqual(['3', '0', '3', '2']);
    expect(labels).toEqual(['Orchids', 'In bloom', 'To water today', 'Genera']);
    expect(screen.getByText('Third')).toBeInTheDocument();
  });
});
