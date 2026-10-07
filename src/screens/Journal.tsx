import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { Icon, type IconName } from '../components/Icon';
import { deleteCareEvent } from '../data/care';
import { useAllBlooms, useCareEvents, useOrchids } from '../data/hooks';
import type { CareEvent, Orchid } from '../data/types';
import type { StringKey } from '../i18n/i18n';
import { useI18n } from '../i18n/context';
import { addDays, dateKeyToDate, type DateKey } from '../lib/dates';
import { useToday } from '../lib/useToday';

const PAGE = 100;

type Kind = 'water' | 'fertilize' | 'bloomStart' | 'bloomEnd';
type Entry = { key: string; date: DateKey; at: string; kind: Kind; orchid: Orchid; careEvent?: CareEvent };

const KIND: Record<Kind, { label: StringKey; icon: IconName; tone: string }> = {
  water: { label: 'care.event.water', icon: 'drop', tone: 'tone-water' },
  fertilize: { label: 'care.event.fertilize', icon: 'flask', tone: 'tone-primary' },
  bloomStart: { label: 'bloom.started', icon: 'bloom', tone: 'tone-accent' },
  bloomEnd: { label: 'bloom.ended', icon: 'bloom', tone: 'tone-rest' },
};

export function Journal() {
  const { t, formatDate } = useI18n();
  const today = useToday();
  const [limit, setLimit] = useState(PAGE);
  const events = useCareEvents(limit);
  const blooms = useAllBlooms();
  const orchids = useOrchids();
  const [toDelete, setToDelete] = useState<CareEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { groups, hasMore } = useMemo(() => {
    const byId = new Map((orchids ?? []).map((o) => [o.id, o]));
    const all: Entry[] = [];
    for (const e of events ?? []) {
      const orchid = byId.get(e.orchidId);
      if (orchid) all.push({ key: e.id, date: e.date, at: e.createdAt, kind: e.type, orchid, careEvent: e });
    }
    for (const b of blooms ?? []) {
      const orchid = byId.get(b.orchidId);
      if (!orchid) continue;
      all.push({ key: `${b.id}-start`, date: b.startDate, at: b.createdAt, kind: 'bloomStart', orchid });
      // "~" sorts after the timestamp, so on a same-day bloom the end lists above the start.
      if (b.endDate) all.push({ key: `${b.id}-end`, date: b.endDate, at: `${b.createdAt}~`, kind: 'bloomEnd', orchid });
    }
    all.sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));

    // Care events are fetched `limit` at a time; blooms are all loaded. The newest `limit`
    // entries overall are therefore always within what we have.
    const shown = all.slice(0, limit);
    const out: { date: DateKey; items: Entry[] }[] = [];
    for (const entry of shown) {
      const last = out[out.length - 1];
      if (last?.date === entry.date) last.items.push(entry);
      else out.push({ date: entry.date, items: [entry] });
    }
    return { groups: out, hasMore: all.length > limit || (events?.length ?? 0) >= limit };
  }, [events, blooms, orchids, limit]);

  const dayTitle = (date: DateKey) =>
    date === today
      ? t('journal.today')
      : date === addDays(today, -1)
        ? t('journal.yesterday')
        : formatDate(dateKeyToDate(date), { weekday: 'long', day: 'numeric', month: 'long' });

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteCareEvent(toDelete.id);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  const loading = events === undefined || blooms === undefined || orchids === undefined;

  return (
    <main className="screen">
      <header>
        <h1 className="title">{t('journal.title')}</h1>
        <p className="subtitle">{t('journal.subtitle')}</p>
      </header>

      {loading ? (
        <p className="loading">{t('common.loading')}</p>
      ) : groups.length === 0 ? (
        <EmptyState icon="journal" tone="accent" title={t('journal.empty.title')} text={t('journal.empty.text')} />
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.date} className="home-section" aria-label={dayTitle(g.date)}>
              <h2 className="day-title">{dayTitle(g.date)}</h2>
              <ul className="card care-list">
                {g.items.map((entry) => {
                  const kind = KIND[entry.kind];
                  const what = t(kind.label);
                  const careEvent = entry.careEvent;
                  return (
                    <li key={entry.key} className="care-row">
                      <Link to={`/orchids/${entry.orchid.id}`} className="care-row-main">
                        <span className={`stat-icon ${kind.tone}`}>
                          <Icon name={kind.icon} size={20} />
                        </span>
                        <span className="care-text">
                          <span className="care-name">{what}</span>
                          <span className="care-detail muted">
                            #{entry.orchid.number} · {entry.orchid.name}
                          </span>
                        </span>
                      </Link>
                      {careEvent && (
                        <button
                          type="button"
                          className="icon-btn plain"
                          aria-label={t('journal.delete', { what: `${what} · ${entry.orchid.name}` })}
                          onClick={() => setToDelete(careEvent)}
                        >
                          <Icon name="trash" size={18} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {hasMore && (
            <button type="button" className="btn outline block" onClick={() => setLimit((n) => n + PAGE)}>
              {t('journal.showMore')}
            </button>
          )}
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={t('confirm.deleteEvent.title')}
        text={t('confirm.deleteEvent.text')}
        confirmLabel={t('confirm.delete.ok')}
        cancelLabel={t('action.cancel')}
        danger
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </main>
  );
}
