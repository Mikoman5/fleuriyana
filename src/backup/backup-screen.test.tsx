import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { db } from '../data/db';
import { createOrchid, deleteOrchid } from '../data/orchids';
import { emptyOrchidInput } from '../data/types';
import { fakePhoto, renderApp } from '../test-utils';

const saved: { blob: Blob; name: string }[] = [];
let shareAnswer = true;
vi.mock('./download', () => ({
  saveBackupFile: async (blob: Blob, name: string) => {
    if (shareAnswer) saved.push({ blob, name });
    return shareAnswer;
  },
}));

const fileInput = () => document.querySelector<HTMLInputElement>('input[type="file"][accept*="zip"]')!;
const asFile = async (blob: Blob, name: string) => new File([await blob.arrayBuffer()], name, { type: 'application/zip' });

describe('backup on the More screen', () => {
  it('backs up, then restores after a deletion', async () => {
    saved.length = 0;
    const keep = await createOrchid({ ...emptyOrchidInput(), name: 'Keeper' }, [fakePhoto('k')]);
    await createOrchid({ ...emptyOrchidInput(), name: 'Second' });
    const user = userEvent.setup();
    renderApp('/more');

    expect(await screen.findByText('No backup yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back up now' }));
    // Wait for the final message, not just the status line ("Preparing…" comes first).
    expect(await screen.findByText(/^Saved fleuriyana-backup-\d{4}-\d{2}-\d{2}\.zip$/)).toHaveAttribute('role', 'status');
    expect(screen.getByText(/^Last backup: /)).toBeInTheDocument();
    expect(saved).toHaveLength(1);

    await deleteOrchid(keep.id);
    expect(await db.orchids.count()).toBe(1);

    await user.upload(fileInput(), await asFile(saved[0]!.blob, saved[0]!.name));
    const dialog = await screen.findByRole('alertdialog', { name: 'Restore this backup?' });
    expect(dialog).toHaveTextContent('2 plants, 1 photo, 0 care entries, 0 blooms');
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }));

    expect(await screen.findByText('Backup restored.')).toBeInTheDocument();
    await waitFor(async () => expect(await db.orchids.count()).toBe(2));
    expect((await db.orchids.get(keep.id))?.name).toBe('Keeper');
    expect(await db.photos.count()).toBe(1);
  });

  it('does not count a backup the person cancelled in the share sheet', async () => {
    shareAnswer = false;
    const user = userEvent.setup();
    renderApp('/more');
    await user.click(await screen.findByRole('button', { name: 'Back up now' }));
    expect(await screen.findByText('The backup wasn’t saved.')).toHaveAttribute('role', 'status');
    expect(screen.getByText('No backup yet')).toBeInTheDocument();
    shareAnswer = true;
  });

  it('refuses a file that is not a backup and changes nothing', async () => {
    await createOrchid({ ...emptyOrchidInput(), name: 'Untouched' });
    const user = userEvent.setup();
    renderApp('/more');
    await user.upload(fileInput(), new File(['just text'], 'notes.zip', { type: 'application/zip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('isn’t a Fleuriyana backup. Nothing was changed.');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await db.orchids.count()).toBe(1);
  });

  it('cancelling the confirmation changes nothing', async () => {
    saved.length = 0;
    await createOrchid({ ...emptyOrchidInput(), name: 'In backup' });
    const user = userEvent.setup();
    renderApp('/more');
    await user.click(await screen.findByRole('button', { name: 'Back up now' }));
    await screen.findByText(/^Saved /);
    await createOrchid({ ...emptyOrchidInput(), name: 'Added later' });

    await user.upload(fileInput(), await asFile(saved[0]!.blob, 'b.zip'));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await db.orchids.count()).toBe(2);
  });
});
