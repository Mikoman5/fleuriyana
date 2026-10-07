import { useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react';
import { createBackup, readBackup, restoreBackup, type ParsedBackup } from '../backup/backup';
import { saveBackupFile } from '../backup/download';
import { BackupError } from '../backup/format';
import type { StringKey } from '../i18n/i18n';
import { useI18n } from '../i18n/context';
import { dateKeyToDate, isDateKey, toDateKey } from '../lib/dates';
import { readSetting, writeSetting } from '../lib/storage';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon } from './Icon';

export const LAST_BACKUP_KEY = 'ofy.lastBackup';

const ERROR_TEXT: Record<BackupError['code'], StringKey> = {
  notBackup: 'error.backup.notBackup',
  newerVersion: 'error.backup.newerVersion',
  damaged: 'error.backup.damaged',
  readFailed: 'error.backup.readFailed',
};

// The last-backup day, shared through localStorage and re-read when it changes.
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const getLastBackup = () => readSetting(LAST_BACKUP_KEY);

type Status = { kind: 'busy' | 'ok' | 'error'; text: string } | null;

export function BackupCard() {
  const { t, tp, formatDate } = useI18n();
  const lastBackup = useSyncExternalStore(subscribe, getLastBackup, getLastBackup);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const busy = status?.kind === 'busy';

  async function exportNow() {
    setStatus({ kind: 'busy', text: t('backup.exporting') });
    try {
      const { blob, fileName } = await createBackup();
      if (!(await saveBackupFile(blob, fileName, t('app.name')))) {
        setStatus({ kind: 'ok', text: t('backup.notSaved') });
        return;
      }
      writeSetting(LAST_BACKUP_KEY, toDateKey(new Date()));
      listeners.forEach((l) => l());
      setStatus({ kind: 'ok', text: t('backup.saved', { file: fileName }) });
    } catch {
      setStatus({ kind: 'error', text: t('error.backup.exportFailed') });
    }
  }

  async function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // choosing the same file again must still work
    if (!file) return;
    setStatus({ kind: 'busy', text: t('backup.reading') });
    try {
      setPending(await readBackup(file));
      setStatus(null);
    } catch (e) {
      setStatus({ kind: 'error', text: t(e instanceof BackupError ? ERROR_TEXT[e.code] : 'error.backup.failed') });
    }
  }

  async function confirmRestore() {
    if (!pending) return;
    setStatus({ kind: 'busy', text: t('backup.restoring') });
    try {
      await restoreBackup(pending);
      setStatus({ kind: 'ok', text: t('backup.restored') });
    } catch {
      setStatus({ kind: 'error', text: t('error.backup.failed') });
    } finally {
      setPending(null);
    }
  }

  const summary = pending?.summary;
  const exported = summary?.exportedAt ? new Date(summary.exportedAt) : null;

  return (
    <div className="card setting-card reminders">
      <div>
        <span className="setting-title">
          {lastBackup && isDateKey(lastBackup)
            ? t('backup.last', { date: formatDate(dateKeyToDate(lastBackup), { day: 'numeric', month: 'long', year: 'numeric' }) })
            : t('backup.never')}
        </span>
        <span className="hint left">{t('backup.hint')}</span>
      </div>

      <div className="backup-actions">
        <button type="button" className="btn primary" disabled={busy} onClick={() => void exportNow()}>
          <Icon name="download" size={18} />
          {t('backup.export')}
        </button>
        <button type="button" className="btn outline" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={18} />
          {t('backup.restore')}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        // Android's picker filters by MIME type, and Drive/email often label a zip as one
        // of the others — list them all so the backup isn't greyed out.
        accept=".zip,application/zip,application/x-zip-compressed,application/octet-stream"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void pickFile(e)}
      />

      {status && (
        <p
          className={status.kind === 'error' ? 'form-error' : 'hint left'}
          role={status.kind === 'error' ? 'alert' : 'status'}
        >
          {status.text}
        </p>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={t('confirm.restore.title')}
        text={
          summary
            ? t('confirm.restore.text', {
                date: exported && !Number.isNaN(exported.getTime())
                  ? formatDate(exported, { day: 'numeric', month: 'long', year: 'numeric' })
                  : '?',
                orchids: tp('orchids.count', summary.orchids),
                photos: tp('backup.count.photos', summary.photos),
                care: tp('backup.count.care', summary.careEvents),
                blooms: tp('bloom.count', summary.blooms),
              })
            : ''
        }
        confirmLabel={t('confirm.restore.ok')}
        cancelLabel={t('action.cancel')}
        danger
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirmRestore()}
      />
    </div>
  );
}
