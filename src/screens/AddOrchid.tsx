import { useState } from 'react';
import { useNavigate } from 'react-router';
import { createOrchid } from '../data/orchids';
import { emptyOrchidInput, type NewPhoto } from '../data/types';
import { useI18n } from '../i18n/context';
import { useGoBack } from '../lib/navigation';
import { OrchidForm } from './OrchidForm';

export function AddOrchid() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const goBack = useGoBack('/');
  const [initial] = useState(emptyOrchidInput);

  return (
    <OrchidForm
      title={t('form.addTitle')}
      initial={initial}
      initialPhotoIds={[]}
      onSave={async (input, photos) => {
        const newPhotos = photos.flatMap((p): NewPhoto[] => (p.kind === 'new' ? [p.photo] : []));
        return (await createOrchid(input, newPhotos)).id;
      }}
      // Replace the form in history, so Back from the new orchid doesn't reopen an empty form.
      onDone={(id) => navigate(`/orchids/${id}`, { replace: true })}
      onClose={goBack}
    />
  );
}
