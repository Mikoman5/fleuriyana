import { useParams } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { useOrchid } from '../data/hooks';
import { updateOrchid } from '../data/orchids';
import type { Orchid, OrchidInput } from '../data/types';
import { useI18n } from '../i18n/context';
import { useGoBack } from '../lib/navigation';
import { OrchidForm } from './OrchidForm';

function toInput(o: Orchid): OrchidInput {
  return {
    name: o.name,
    genus: o.genus,
    species: o.species,
    location: o.location,
    growing: o.growing,
    temperature: o.temperature,
    light: o.light,
    fragrant: o.fragrant,
    waterEveryDays: o.waterEveryDays,
    fertilizeEveryDays: o.fertilizeEveryDays,
    notes: o.notes,
  };
}

export function EditOrchid() {
  const { t } = useI18n();
  const { id } = useParams();
  const orchid = useOrchid(id);
  const goBack = useGoBack(id ? `/orchids/${id}` : '/orchids');

  if (orchid === undefined) return <p className="loading">{t('common.loading')}</p>;
  if (orchid === null) {
    return (
      <main className="screen">
        <EmptyState icon="orchid" tone="primary" title={t('detail.notFound.title')} text={t('detail.notFound.text')} />
      </main>
    );
  }

  return (
    <OrchidForm
      // Form state is seeded once per orchid; later live updates don't reset what Yana is typing.
      key={orchid.id}
      title={t('form.editTitle')}
      initial={toInput(orchid)}
      initialPhotoIds={orchid.photoIds}
      onSave={async (input, photos) => (await updateOrchid(orchid.id, input, photos)).id}
      onDone={goBack}
      onClose={goBack}
    />
  );
}
