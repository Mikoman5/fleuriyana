import { useId, useState } from 'react';
import { BloomError, deleteBloom, endBloom, startBloom, validFlowers } from '../data/blooms';
import { useBlooms } from '../data/hooks';
import { FLOWERS_MAX, type Bloom, type Orchid } from '../data/types';
import { useI18n, type I18n } from '../i18n/context';
import { dateKeyToDate, diffDays, isDateKey, type DateKey } from '../lib/dates';
import { useToday } from '../lib/useToday';
import { ConfirmDialog } from './ConfirmDialog';
import { FormDialog } from './FormDialog';
import { Icon } from './Icon';

type T = I18n['t'];

function errorText(t: T, error: unknown, startDate?: DateKey, fmt?: (d: DateKey) => string): string {
  const code = error instanceof BloomError ? error.code : null;
  switch (code) {
    case 'futureDate':
      return t('error.futureDate');
    case 'invalidDate':
      return t('error.dateRequired');
    case 'invalidFlowers':
      return t('error.flowers', { max: FLOWERS_MAX });
    case 'alreadyBlooming':
      return t('error.alreadyBlooming');
    case 'endBeforeStart':
      return t('error.endBeforeStart', { date: startDate && fmt ? fmt(startDate) : '' });
    default:
      return t('error.saveFailed');
  }
}

/** Inclusive day count: a bloom that opened and fell on the same day lasted 1 day. */
const bloomDays = (start: DateKey, end: DateKey) => diffDays(start, end) + 1;

export function BloomCard({ orchid }: { orchid: Orchid }) {
  const { t, tp, formatDate } = useI18n();
  const today = useToday();
  const blooms = useBlooms(orchid.id);
  const [dialog, setDialog] = useState<'start' | 'end' | null>(null);
  const [toDelete, setToDelete] = useState<Bloom | null>(null);
  const [deleting, setDeleting] = useState(false);

  // The year only when it isn't this year: "Oct 7" vs "Dec 19, 2025".
  // Non-breaking spaces keep a date on one line ("2 сент. 2025 г." never splits).
  const fmt = (d: DateKey) =>
    formatDate(dateKeyToDate(d), {
      day: 'numeric',
      month: 'short',
      ...(d.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    }).replace(/\s/g, ' ');
  const open = blooms?.find((b) => b.endDate === null);
  const past = blooms?.filter((b) => b.endDate !== null) ?? [];
  const facts = (b: Bloom, end: DateKey) =>
    [tp('bloom.days', bloomDays(b.startDate, end)), b.flowers !== null && tp('bloom.flowers', b.flowers), b.note]
      .filter(Boolean)
      .join(' · ');
  const range = (b: Bloom) => t('bloom.range', { start: fmt(b.startDate), end: b.endDate ? fmt(b.endDate) : '…' });

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteBloom(toDelete.id);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  return (
    <section className="card detail-card" aria-labelledby="bloom-heading">
      <div className="card-head">
        <h2 id="bloom-heading" className="card-title">{t('bloom.title')}</h2>
        {blooms && blooms.length > 0 && <span className="card-meta">{tp('bloom.count', blooms.length)}</span>}
      </div>

      {blooms === undefined ? null : open ? (
        <div className="care-line">
          <span className="stat-icon tone-accent">
            <Icon name="bloom" size={20} />
          </span>
          <div className="care-line-text">
            <div className="care-line-title">{t('bloom.since', { date: fmt(open.startDate) })}</div>
            <div className="care-detail muted">{facts(open, today)}</div>
          </div>
        </div>
      ) : (
        <div className="care-line">
          <span className="stat-icon tone-accent">
            <Icon name="bloom" size={20} />
          </span>
          <div className="care-line-text">
            <div className="care-line-title">{t('bloom.notBlooming')}</div>
          </div>
          <button type="button" className="btn accent small" onClick={() => setDialog('start')}>
            <Icon name="plus" size={16} />
            {t('bloom.new')}
          </button>
        </div>
      )}

      {open && (
        <div className="bloom-actions">
          <button type="button" className="btn primary small grow" onClick={() => setDialog('end')}>
            {t('bloom.end')}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('bloom.delete', { range: range(open) })}
            onClick={() => setToDelete(open)}
          >
            <Icon name="trash" size={18} />
          </button>
        </div>
      )}

      {past.length > 0 && (
        <ul className="bloom-list">
          {past.map((b) => (
            <li key={b.id} className="bloom-item">
              <div className="care-line-text">
                <div className="bloom-range">{range(b)}</div>
                <div className="care-detail muted">{facts(b, b.endDate ?? today)}</div>
              </div>
              <button
                type="button"
                className="icon-btn plain"
                aria-label={t('bloom.delete', { range: range(b) })}
                onClick={() => setToDelete(b)}
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {dialog === 'start' && (
        <StartBloomDialog orchidId={orchid.id} today={today} onClose={() => setDialog(null)} errorFor={(e) => errorText(t, e)} />
      )}
      {dialog === 'end' && open && (
        <EndBloomDialog
          orchidId={orchid.id}
          startDate={open.startDate}
          today={today}
          onClose={() => setDialog(null)}
          errorFor={(e) => errorText(t, e, open.startDate, fmt)}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={t('confirm.deleteBloom.title')}
        text={t('confirm.deleteBloom.text')}
        confirmLabel={t('confirm.delete.ok')}
        cancelLabel={t('action.cancel')}
        danger
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

type DialogProps = { orchidId: string; today: DateKey; onClose: () => void; errorFor: (e: unknown) => string };

function StartBloomDialog({ orchidId, today, onClose, errorFor }: DialogProps) {
  const { t } = useI18n();
  const ids = { date: useId(), flowers: useId(), note: useId(), error: useId() };
  const [date, setDate] = useState<string>(today);
  const [flowers, setFlowers] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!isDateKey(date)) return setError(t('error.dateRequired'));
    if (date > today) return setError(t('error.futureDate'));
    const trimmed = flowers.trim();
    const count = trimmed === '' ? null : /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
    if (count !== null && !validFlowers(count)) return setError(t('error.flowers', { max: FLOWERS_MAX }));

    setBusy(true);
    try {
      await startBloom(orchidId, { startDate: date, flowers: count, note }, today);
      onClose();
    } catch (e) {
      setError(errorFor(e));
      setBusy(false);
    }
  }

  return (
    <FormDialog title={t('bloom.new')} submitLabel={t('bloom.save')} cancelLabel={t('action.cancel')} busy={busy} onSubmit={submit} onCancel={onClose}>
      <div className="field">
        <label className="field-label" htmlFor={ids.date}>{t('bloom.startDate')}</label>
        <input
          id={ids.date}
          type="date"
          className="input"
          value={date}
          max={today}
          aria-describedby={error ? ids.error : undefined}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor={ids.flowers}>{t('bloom.flowersLabel')}</label>
        <input
          id={ids.flowers}
          className="input"
          inputMode="numeric"
          autoComplete="off"
          value={flowers}
          onChange={(e) => setFlowers(e.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor={ids.note}>{t('bloom.note')}</label>
        <input id={ids.note} className="input" value={note} autoComplete="off" onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && (
        <p id={ids.error} className="form-error" role="alert">
          {error}
        </p>
      )}
    </FormDialog>
  );
}

function EndBloomDialog({ orchidId, startDate, today, onClose, errorFor }: DialogProps & { startDate: DateKey }) {
  const { t } = useI18n();
  const ids = { date: useId(), error: useId() };
  const [date, setDate] = useState<string>(today);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!isDateKey(date)) return setError(t('error.dateRequired'));
    setBusy(true);
    try {
      await endBloom(orchidId, date, today);
      onClose();
    } catch (e) {
      setError(errorFor(e));
      setBusy(false);
    }
  }

  return (
    <FormDialog title={t('bloom.end')} submitLabel={t('bloom.save')} cancelLabel={t('action.cancel')} busy={busy} onSubmit={submit} onCancel={onClose}>
      <div className="field">
        <label className="field-label" htmlFor={ids.date}>{t('bloom.endDate')}</label>
        <input
          id={ids.date}
          type="date"
          className="input"
          value={date}
          min={startDate}
          max={today}
          aria-describedby={error ? ids.error : undefined}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      {error && (
        <p id={ids.error} className="form-error" role="alert">
          {error}
        </p>
      )}
    </FormDialog>
  );
}
