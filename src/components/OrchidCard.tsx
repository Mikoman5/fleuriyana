import { Link } from 'react-router';
import { TEMPERATURE_LABEL, botanicalName } from '../data/labels';
import type { Orchid } from '../data/types';
import { useI18n } from '../i18n/context';
import { PhotoImage } from './PhotoImage';

export function OrchidCard({ orchid }: { orchid: Orchid }) {
  const { t } = useI18n();
  const latin = botanicalName(orchid.genus, orchid.species);

  return (
    <Link to={`/orchids/${orchid.id}`} className="card orchid-card">
      <div className="orchid-card-photo">
        <PhotoImage photoId={orchid.photoIds[0]} size="thumb" alt="" className="fill" iconSize={52} />
        <span className="number-badge">#{orchid.number}</span>
        {orchid.bloomingSince && <span className="bloom-badge">{t('bloom.inBloom')}</span>}
      </div>
      <div className="orchid-card-body">
        <div className="orchid-card-name">{orchid.name}</div>
        {latin && latin !== orchid.name && <div className="latin">{latin}</div>}
        {orchid.temperature && (
          <div className="chips">
            <span className="chip tone-primary">{t(TEMPERATURE_LABEL[orchid.temperature])}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
