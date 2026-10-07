import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { OrchidCard } from '../components/OrchidCard';
import { useOrchids } from '../data/hooks';
import { countGenera } from '../data/orchids';
import { careStatus, isDueToday } from '../data/schedule';
import type { CareType } from '../data/types';
import { useI18n } from '../i18n/context';
import { dateKeyToDate } from '../lib/dates';
import { greetingKey } from '../lib/greeting';
import { useToday } from '../lib/useToday';

const RECENT_COUNT = 4;

export function Home({ now = new Date() }: { now?: Date }) {
  const { t, tp, formatDate } = useI18n();
  const today = useToday();
  const orchids = useOrchids();
  const dueCount = (type: CareType) =>
    orchids?.filter((o) => isDueToday(careStatus(o, type, today), today)).length ?? 0;
  const waterDue = dueCount('water');
  // Longest-blooming first.
  const blooming = (orchids ?? [])
    .filter((o) => o.bloomingSince !== null)
    .sort((a, b) => (a.bloomingSince ?? '').localeCompare(b.bloomingSince ?? ''));
  const feedDue = dueCount('fertilize');
  const orchidCount = orchids?.length ?? 0;
  const generaCount = orchids ? countGenera(orchids) : 0;
  const recent = orchids
    ? [...orchids].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, RECENT_COUNT)
    : [];

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <div className="eyebrow">{t(greetingKey(now.getHours()))}</div>
          <h1 className="title">{t('home.title')}</h1>
        </div>
        <Link to="/add" className="icon-btn accent" aria-label={t('action.addOrchid')}>
          <Icon name="plus" />
        </Link>
      </header>

      <section className="hero">
        <div className="hero-eyebrow">
          <Icon name="drop" size={16} />
          {t('home.today', { date: formatDate(dateKeyToDate(today), { weekday: 'short', month: 'short', day: 'numeric' }) })}
        </div>
        {waterDue + feedDue === 0 ? (
          <div className="hero-text">{t('home.nothingToday')}</div>
        ) : (
          <>
            <div className="hero-text">
              {[
                waterDue > 0 && tp('home.todo.water', waterDue),
                feedDue > 0 && tp('home.todo.fertilize', feedDue),
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
            <Link to="/care" className="btn hero-btn">
              {t('home.seeCare')}
            </Link>
          </>
        )}
      </section>

      {orchids === undefined ? (
        <p className="loading">{t('common.loading')}</p>
      ) : orchidCount === 0 ? (
        <EmptyState
          icon="orchid"
          tone="primary"
          title={t('empty.orchids.title')}
          text={t('empty.orchids.text')}
          action={
            <Link to="/add" className="btn accent">
              <Icon name="plus" size={18} />
              {t('action.addOrchid')}
            </Link>
          }
        />
      ) : (
        <>
          <section className="stats">
            <div className="card stat">
              <div className="stat-icon tone-primary"><Icon name="orchid" /></div>
              <div>
                <div className="stat-value">{orchidCount}</div>
                <div className="stat-label">{tp('home.stat.orchids', orchidCount)}</div>
              </div>
            </div>
            <div className="card stat">
              <div className="stat-icon tone-accent"><Icon name="bloom" /></div>
              <div>
                <div className="stat-value">{blooming.length}</div>
                <div className="stat-label">{t('home.stat.blooming')}</div>
              </div>
            </div>
            <div className="card stat">
              <div className="stat-icon tone-water"><Icon name="drop" /></div>
              <div>
                <div className="stat-value">{waterDue}</div>
                <div className="stat-label">{t('home.stat.toWater')}</div>
              </div>
            </div>
            <div className="card stat">
              <div className="stat-icon tone-rest"><Icon name="journal" /></div>
              <div>
                <div className="stat-value">{generaCount}</div>
                <div className="stat-label">{tp('home.stat.genera', generaCount)}</div>
              </div>
            </div>
          </section>

          {blooming.length > 0 && (
            <section className="home-section" aria-labelledby="blooming-heading">
              <h2 id="blooming-heading" className="section-title">{t('home.blooming')}</h2>
              <ul className="orchid-grid">
                {blooming.slice(0, RECENT_COUNT).map((o) => (
                  <li key={o.id}>
                    <OrchidCard orchid={o} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="home-section" aria-labelledby="recent-heading">
            <div className="section-head">
              <h2 id="recent-heading" className="section-title">{t('home.recent')}</h2>
              <Link to="/orchids" className="link">{t('home.seeAll')}</Link>
            </div>
            <ul className="orchid-grid">
              {recent.map((o) => (
                <li key={o.id}>
                  <OrchidCard orchid={o} />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
