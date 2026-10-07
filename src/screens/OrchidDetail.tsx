import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { BloomCard } from '../components/BloomCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { PhotoImage } from '../components/PhotoImage';
import { useOrchid } from '../data/hooks';
import { GROWING_LABEL, LIGHT_LABEL, TEMPERATURE_LABEL, botanicalName } from '../data/labels';
import { logCare, undoCare } from '../data/care';
import { deleteOrchid } from '../data/orchids';
import { careStatus, isDueToday } from '../data/schedule';
import { CARE_TYPES, type Orchid } from '../data/types';
import { useI18n } from '../i18n/context';
import { statusText } from '../lib/careText';
import { dateKeyToDate } from '../lib/dates';
import { useGoBack } from '../lib/navigation';
import { useToday } from '../lib/useToday';

const CARE_UI = {
  water: { title: 'form.watering', every: 'water.every', done: 'care.event.water', icon: 'drop', tone: 'tone-water' },
  fertilize: { title: 'form.fertilizing', every: 'fertilize.every', done: 'care.event.fertilize', icon: 'flask', tone: 'tone-primary' },
} as const;

/** Watering and feeding: schedule, last/next, and one tap to log (or undo) today. */
function CareCard({ orchid }: { orchid: Orchid }) {
  const i18n = useI18n();
  const { t, tp, formatDate } = i18n;
  const today = useToday();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Non-breaking spaces keep a date on one line ("11 окт.", never "11 / окт.").
  const short = (key: string) =>
    formatDate(dateKeyToDate(key), { day: 'numeric', month: 'short' }).replace(/\s/g, ' ');

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError(t('error.careFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card detail-card" aria-labelledby="care-heading">
      <h2 id="care-heading" className="card-title">{t('care.title')}</h2>
      {CARE_TYPES.map((type) => {
        const ui = CARE_UI[type];
        const status = careStatus(orchid, type, today);
        const due = isDueToday(status, today);
        return (
          <div key={type} className="care-line">
            <span className={`stat-icon ${ui.tone}`}>
              <Icon name={ui.icon} size={20} />
            </span>
            <div className="care-line-text">
              <div className="care-line-title">
                {t(ui.title)} · {status ? tp(ui.every, status.interval) : t('care.noSchedule')}
              </div>
              {status && (
                <div className={due && status.overdueDays > 0 ? 'care-detail alert' : 'care-detail muted'}>
                  {status.doneToday
                    ? `${t(ui.done)} · ${t('care.next', { date: short(status.due) })}`
                    : due
                      ? statusText(i18n, status)
                      : `${status.last ? t('care.last', { date: short(status.last) }) : t('care.never')} · ${t('care.next', { date: short(status.due) })}`}
                </div>
              )}
            </div>
            {status &&
              (status.doneToday ? (
                <button
                  type="button"
                  className="btn ghost small"
                  disabled={busy}
                  onClick={() => run(() => undoCare(orchid.id, type, today))}
                >
                  {t('care.undoToday')}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn primary small"
                  disabled={busy}
                  onClick={() => run(() => logCare([orchid.id], type, today))}
                >
                  <Icon name="check" size={16} />
                  {t(ui.done)}
                </button>
              ))}
          </div>
        );
      })}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** Keyed by id so moving between orchids resets the shown photo and dialogs. */
export function OrchidDetailScreen() {
  const { id } = useParams();
  return <OrchidDetail key={id} id={id} />;
}

function OrchidDetail({ id }: { id: string | undefined }) {
  const { t, formatDate } = useI18n();
  const orchid = useOrchid(id);
  const navigate = useNavigate();
  const goBack = useGoBack('/orchids');
  const [shown, setShown] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (orchid === undefined) return <p className="loading">{t('common.loading')}</p>;
  if (orchid === null) {
    return (
      <main className="screen">
        <EmptyState icon="orchid" tone="primary" title={t('detail.notFound.title')} text={t('detail.notFound.text')} />
      </main>
    );
  }

  const photoCount = orchid.photoIds.length;
  // Photos can be removed while this screen is open (edit, then Back); never point past the end.
  const shownIndex = Math.min(shown, Math.max(0, photoCount - 1));
  const latin = botanicalName(orchid.genus, orchid.species);

  async function remove() {
    if (!orchid) return;
    setDeleting(true);
    try {
      await deleteOrchid(orchid.id);
      navigate('/orchids', { replace: true });
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <main className="detail">
      <div className="detail-hero">
        <PhotoImage
          photoId={orchid.photoIds[shownIndex]}
          size="full"
          alt={orchid.name}
          className="fill"
          iconSize={96}
        />
        <div className="detail-hero-bar">
          <button type="button" className="overlay-btn" aria-label={t('action.back')} onClick={goBack}>
            <Icon name="back" />
          </button>
          <Link to={`/orchids/${orchid.id}/edit`} className="overlay-btn" aria-label={t('detail.edit')}>
            <Icon name="edit" size={20} />
          </Link>
        </div>
      </div>

      <div className="screen detail-body">
        {photoCount > 1 && (
          <div className="detail-thumbs">
            {orchid.photoIds.map((pid, index) => (
              <button
                key={pid}
                type="button"
                className={index === shownIndex ? 'thumb-btn active' : 'thumb-btn'}
                aria-label={t('detail.showPhoto', { n: index + 1 })}
                aria-pressed={index === shownIndex}
                onClick={() => setShown(index)}
              >
                <PhotoImage photoId={pid} size="thumb" alt="" className="fill" iconSize={20} />
              </button>
            ))}
          </div>
        )}

        <header className="detail-title">
          <div>
            <h1 className="title">{orchid.name}</h1>
            {latin && latin !== orchid.name && <p className="latin detail-latin">{latin}</p>}
          </div>
          <span className="number-pill">#{orchid.number}</span>
        </header>

        <div className="chips">
          {orchid.temperature && (
            <span className="chip tone-primary">
              <Icon name="thermometer" size={14} />
              {t(TEMPERATURE_LABEL[orchid.temperature])}
            </span>
          )}
          {orchid.light && (
            <span className="chip tone-rest">
              <Icon name="sun" size={14} />
              {t(LIGHT_LABEL[orchid.light])}
            </span>
          )}
          {orchid.fragrant && <span className="chip tone-accent">{t('trait.fragrant')}</span>}
          {orchid.location && (
            <span className="chip chip-outline">
              <Icon name="pin" size={14} />
              {orchid.location}
            </span>
          )}
        </div>

        <CareCard orchid={orchid} />
        <BloomCard orchid={orchid} />

        <section className="card detail-card" aria-labelledby="details-heading">
          <h2 id="details-heading" className="card-title">{t('detail.details')}</h2>
          <dl className="rows">
            {orchid.genus && (
              <div className="row">
                <dt>{t('form.genus')}</dt>
                <dd className="latin-value">{orchid.genus}</dd>
              </div>
            )}
            {orchid.species && (
              <div className="row">
                <dt>{t('form.species')}</dt>
                <dd className="latin-value">{orchid.species}</dd>
              </div>
            )}
            <div className="row">
              <dt>{t('form.growing')}</dt>
              <dd>{t(GROWING_LABEL[orchid.growing])}</dd>
            </div>
          </dl>
        </section>

        {orchid.notes && (
          <section className="card detail-card" aria-labelledby="notes-heading">
            <h2 id="notes-heading" className="card-title">{t('detail.notes')}</h2>
            <p className="notes">{orchid.notes}</p>
          </section>
        )}

        <p className="muted-note">
          {t('detail.added', { date: formatDate(new Date(orchid.createdAt), { day: 'numeric', month: 'long', year: 'numeric' }) })}
        </p>

        <button type="button" className="btn danger-outline block" onClick={() => setConfirmDelete(true)}>
          <Icon name="trash" size={18} />
          {t('detail.delete')}
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t('confirm.delete.title', { name: orchid.name })}
        text={t('confirm.delete.text')}
        confirmLabel={t('confirm.delete.ok')}
        cancelLabel={t('action.cancel')}
        danger
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </main>
  );
}
