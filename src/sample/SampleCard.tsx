import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useI18n } from '../i18n/context';
import { toDateKey } from '../lib/dates';
import { addSampleOrchids, loadBundledPhoto, removeSampleOrchids, sampleIds } from './seed';

/** Test website only (More screen): remove the example orchids, or add them again. */
export default function SampleCard() {
  const { t, lang } = useI18n();
  const [count, setCount] = useState(() => sampleIds().length);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage(done);
    } catch {
      setMessage(t('error.saveFailed'));
    } finally {
      setCount(sampleIds().length);
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="card setting-card reminders">
      <span className="hint left">{t('samples.hint')}</span>
      {count > 0 ? (
        <button type="button" className="btn outline" disabled={busy} onClick={() => setConfirm(true)}>
          {t('samples.remove')}
        </button>
      ) : (
        <button
          type="button"
          className="btn outline"
          disabled={busy}
          onClick={() => void run(() => addSampleOrchids(lang, toDateKey(new Date()), loadBundledPhoto), t('samples.added'))}
        >
          {t('samples.add')}
        </button>
      )}
      {message && (
        <p className="hint left" role="status">
          {message}
        </p>
      )}
      <ConfirmDialog
        open={confirm}
        title={t('confirm.samples.title')}
        text={t('confirm.samples.text')}
        confirmLabel={t('samples.remove')}
        cancelLabel={t('action.cancel')}
        danger
        busy={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={() => void run(removeSampleOrchids, t('samples.removed'))}
      />
    </div>
  );
}
