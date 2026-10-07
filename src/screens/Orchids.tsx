import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { OrchidCard } from '../components/OrchidCard';
import { useOrchids } from '../data/hooks';
import { GROWING_LABEL } from '../data/labels';
import { filterOrchids, sortByNumberDesc, type OrchidFilter } from '../data/search';
import { GROWING } from '../data/types';
import { useI18n } from '../i18n/context';

export function Orchids() {
  const { t, tp } = useI18n();
  const orchids = useOrchids();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<OrchidFilter>('all');

  const visible = useMemo(
    () => (orchids ? filterOrchids(sortByNumberDesc(orchids), query, filter) : []),
    [orchids, query, filter],
  );

  const filters: { value: OrchidFilter; label: string }[] = [
    { value: 'all', label: t('filter.all') },
    { value: 'blooming', label: t('filter.blooming') },
    ...GROWING.map((g) => ({ value: g, label: t(GROWING_LABEL[g]) })),
  ];

  return (
    <main className="screen">
      <header className="screen-head">
        <div>
          <h1 className="title">{t('orchids.title')}</h1>
          {orchids && <p className="subtitle">{tp('orchids.count', orchids.length)}</p>}
        </div>
        <Link to="/add" className="icon-btn accent" aria-label={t('action.addOrchid')}>
          <Icon name="plus" />
        </Link>
      </header>

      {orchids === undefined ? (
        <p className="loading">{t('common.loading')}</p>
      ) : orchids.length === 0 ? (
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
          <label className="search">
            <Icon name="search" size={18} />
            <input
              type="search"
              className="search-input"
              placeholder={t('orchids.search')}
              aria-label={t('orchids.search')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <fieldset className="filter-row">
            <legend className="visually-hidden">{t('orchids.filters')}</legend>
            <div className="pills nowrap">
              {filters.map((f) => (
                <label key={f.value}>
                  <input
                    type="radio"
                    name="orchid-filter"
                    value={f.value}
                    checked={filter === f.value}
                    onChange={() => setFilter(f.value)}
                  />
                  {f.label}
                </label>
              ))}
            </div>
          </fieldset>

          {visible.length === 0 ? (
            <EmptyState icon="search" tone="primary" title={t('orchids.noMatch.title')} text={t('orchids.noMatch.text')} />
          ) : (
            <ul className="orchid-grid">
              {visible.map((o) => (
                <li key={o.id}>
                  <OrchidCard orchid={o} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
