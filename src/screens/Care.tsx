import { useState } from 'react';
import { CareRow } from '../components/CareRow';
import { Choice } from '../components/Choice';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { logCare, undoCare } from '../data/care';
import { useOrchids } from '../data/hooks';
import { careStatus, isScheduledOn, type CareStatus } from '../data/schedule';
import { CARE_TYPES, type CareType, type Orchid } from '../data/types';
import { useI18n } from '../i18n/context';
import { statusText } from '../lib/careText';
import { addDays, dateKeyToDate, type DateKey } from '../lib/dates';
import { useToday } from '../lib/useToday';

type Row = { orchid: Orchid; status: CareStatus };

const byUrgency = (a: Row, b: Row) => b.status.overdueDays - a.status.overdueDays || a.orchid.number - b.orchid.number;

export function Care() {
  const i18n = useI18n();
  const { t, tp, formatDate } = i18n;
  const today = useToday();
  const orchids = useOrchids();
  const [type, setType] = useState<CareType>('water');
  const [pickedDay, setPickedDay] = useState<DateKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A day picked yesterday has slid into the past after midnight: fall back to today.
  const day = pickedDay && pickedDay >= today ? pickedDay : today;
  const isToday = day === today;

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

  const header = (
    <header>
      <h1 className="title">{t('care.title')}</h1>
      <p className="subtitle">{t('care.subtitle')}</p>
    </header>
  );

  if (orchids === undefined) {
    return (
      <main className="screen">
        {header}
        <p className="loading">{t('common.loading')}</p>
      </main>
    );
  }
  if (orchids.length === 0) {
    return (
      <main className="screen">
        {header}
        <EmptyState icon="drop" tone="water" title={t('care.empty.title')} text={t('care.empty.text')} />
      </main>
    );
  }

  const rows: Row[] = orchids.flatMap((orchid) => {
    const status = careStatus(orchid, type, today);
    return status ? [{ orchid, status }] : [];
  });
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i);
    return { key, count: rows.filter((r) => isScheduledOn(r.status, key, today)).length };
  });
  const due = rows.filter((r) => isScheduledOn(r.status, day, today)).sort(byUrgency);
  const done = isToday ? rows.filter((r) => r.status.doneToday).sort((a, b) => a.orchid.number - b.orchid.number) : [];
  const markLabel = type === 'water' ? 'care.markWater' : 'care.markFertilize';

  return (
    <main className="screen">
      {header}

      <Choice
        legend={t('care.kind')}
        hideLegend
        name="care-type"
        variant="segmented"
        value={type}
        onChange={(v) => v && setType(v)}
        options={CARE_TYPES.map((c) => ({ value: c, label: t(c === 'water' ? 'care.type.water' : 'care.type.fertilize') }))}
      />

      {rows.length === 0 ? (
        <EmptyState icon="drop" tone="water" title={t('care.noSchedule')} text={t('care.noFeeding')} />
      ) : (
        <>
          <section className="card week" aria-label={t('care.days')}>
            {week.map((d) => {
              const date = dateKeyToDate(d.key);
              const label = `${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${tp('care.dayDue', d.count)}`;
              return (
                <button
                  key={d.key}
                  type="button"
                  className={d.key === day ? 'week-day active' : 'week-day'}
                  aria-pressed={d.key === day}
                  aria-label={label}
                  onClick={() => setPickedDay(d.key)}
                >
                  <span className="week-name">{formatDate(date, { weekday: 'short' })}</span>
                  <span className="week-num">{date.getDate()}</span>
                  <span className={d.count > 0 ? 'week-dot on' : 'week-dot'} aria-hidden="true" />
                </button>
              );
            })}
          </section>

          <div className="section-head">
            <h2 className="section-title">
              {isToday ? t('care.today') : formatDate(dateKeyToDate(day), { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
            {isToday && due.length > 1 && (
              <button
                type="button"
                className="link-btn"
                disabled={busy}
                onClick={() => run(() => logCare(due.map((r) => r.orchid.id), type, today))}
              >
                {t('care.markAll')}
              </button>
            )}
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {due.length === 0 ? (
            <div className="card care-empty">
              <Icon name="drop" size={20} />
              {isToday ? t('care.allDone') : t('care.nothingDue')}
            </div>
          ) : (
            <ul className="card care-list">
              {due.map((r) => (
                <CareRow
                  key={r.orchid.id}
                  orchid={r.orchid}
                  detail={isToday ? statusText(i18n, r.status) : tp(type === 'water' ? 'water.every' : 'fertilize.every', r.status.interval)}
                  tone={isToday && r.status.overdueDays > 0 ? 'alert' : 'muted'}
                  action={
                    isToday ? (
                      <button
                        type="button"
                        className="check-btn"
                        aria-label={t(markLabel, { name: r.orchid.name })}
                        disabled={busy}
                        onClick={() => run(() => logCare([r.orchid.id], type, today))}
                      />
                    ) : undefined
                  }
                />
              ))}
            </ul>
          )}

          {done.length > 0 && (
            <section className="home-section" aria-labelledby="done-heading">
              <h2 id="done-heading" className="section-title">{t('care.doneToday')}</h2>
              <ul className="card care-list">
                {done.map((r) => (
                  <CareRow
                    key={r.orchid.id}
                    orchid={r.orchid}
                    detail={t(type === 'water' ? 'care.event.water' : 'care.event.fertilize')}
                    tone="done"
                    action={
                      <button
                        type="button"
                        className="check-btn checked"
                        aria-label={t('care.undo', { name: r.orchid.name })}
                        disabled={busy}
                        onClick={() => run(() => undoCare(r.orchid.id, type, today))}
                      >
                        <Icon name="check" size={20} />
                      </button>
                    }
                  />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
