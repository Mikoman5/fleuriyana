import { useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BlobImage } from '../components/BlobImage';
import { Choice } from '../components/Choice';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { PhotoImage } from '../components/PhotoImage';
import { Stepper } from '../components/Stepper';
import { GROWING_LABEL, LIGHT_LABEL, TEMPERATURE_LABEL } from '../data/labels';
import { validateInput, type PhotoSlot } from '../data/orchids';
import {
  GROWING,
  LIGHTS,
  MAX_PHOTOS,
  NAME_MAX,
  TEMPERATURES,
  WATER_DAYS_MAX,
  WATER_DAYS_MIN,
  FEED_DAYS_DEFAULT,
  FEED_DAYS_MAX,
  FEED_DAYS_MIN,
  type OrchidInput,
} from '../data/types';
import { useI18n } from '../i18n/context';
import { processImage } from '../lib/images';
import { useBackHandler } from '../native/backButton';

type Slot = PhotoSlot & { key: string };

type Props = {
  title: string;
  initial: OrchidInput;
  initialPhotoIds: readonly string[];
  onSave: (input: OrchidInput, photos: PhotoSlot[]) => Promise<string>;
  onDone: (id: string) => void;
  onClose: () => void;
};

const toPhotoSlot = (slot: Slot): PhotoSlot =>
  slot.kind === 'existing' ? { kind: 'existing', id: slot.id } : { kind: 'new', photo: slot.photo };

export function OrchidForm({ title, initial, initialPhotoIds, onSave, onDone, onClose }: Props) {
  const { t, tp } = useI18n();
  const ids = { name: useId(), nameError: useId(), genus: useId(), species: useId(), location: useId(), notes: useId() };

  const [input, setInput] = useState<OrchidInput>(initial);
  const [slots, setSlots] = useState<Slot[]>(() =>
    initialPhotoIds.map((id) => ({ key: id, kind: 'existing', id })),
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const dirty =
    JSON.stringify(input) !== JSON.stringify(initial) ||
    slots.map((s) => s.key).join('|') !== initialPhotoIds.join('|');

  const set = <K extends keyof OrchidInput>(key: K, value: OrchidInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ''; // so picking the same file again still fires onChange
    if (files.length === 0) return;
    setFormError(null);

    let count = slots.length;
    for (const file of files) {
      if (count >= MAX_PHOTOS) {
        setFormError(t('error.tooManyPhotos', { max: MAX_PHOTOS }));
        break;
      }
      setProcessing((n) => n + 1);
      try {
        const photo = await processImage(file);
        count += 1;
        setSlots((prev) =>
          prev.length >= MAX_PHOTOS ? prev : [...prev, { key: crypto.randomUUID(), kind: 'new', photo }],
        );
      } catch {
        setFormError(t('error.photoRead'));
      } finally {
        setProcessing((n) => n - 1);
      }
    }
  }

  const removePhoto = (key: string) => setSlots((prev) => prev.filter((s) => s.key !== key));
  const makeCover = (key: string) =>
    setSlots((prev) => {
      const slot = prev.find((s) => s.key === key);
      return slot ? [slot, ...prev.filter((s) => s.key !== key)] : prev;
    });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || processing > 0) return;
    setFormError(null);

    const error = validateInput(input);
    if (error === 'nameRequired' || error === 'nameTooLong') {
      setNameError(error === 'nameRequired' ? t('error.nameRequired') : t('error.nameTooLong', { max: NAME_MAX }));
      nameRef.current?.focus();
      return;
    }
    if (error) {
      setFormError(t('error.saveFailed'));
      return;
    }

    setSaving(true);
    try {
      const id = await onSave(input, slots.map(toPhotoSlot));
      onDone(id);
    } catch {
      setFormError(t('error.saveFailed'));
      setSaving(false);
    }
  }

  const requestClose = () => (dirty && !saving ? setConfirmDiscard(true) : onClose());
  // Android Back behaves like the ✕ button: asks before throwing away changes.
  useBackHandler(() => {
    if (!saving) requestClose();
  });

  return (
    <main className="form-screen">
      <header className="form-head">
        <button type="button" className="icon-btn plain" aria-label={t('action.cancel')} onClick={requestClose}>
          <Icon name="close" />
        </button>
        <h1 className="form-title">{title}</h1>
        <span className="icon-btn-spacer" />
      </header>

      <form className="form-body" onSubmit={submit} noValidate>
        <section className="field" aria-label={t('form.photos')}>
          <div className="photo-picker">
            <div className="photo-picker-actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => cameraRef.current?.click()}
                disabled={slots.length >= MAX_PHOTOS}
              >
                <Icon name="camera" size={18} />
                {t('form.takePhoto')}
              </button>
              <button
                type="button"
                className="btn outline"
                onClick={() => galleryRef.current?.click()}
                disabled={slots.length >= MAX_PHOTOS}
              >
                <Icon name="image" size={18} />
                {t('form.gallery')}
              </button>
            </div>
            <p className="hint" aria-live="polite">
              {processing > 0 ? t('form.processing') : t('form.photosHint', { max: MAX_PHOTOS })}
            </p>
          </div>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={addFiles}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            multiple
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={addFiles}
          />

          {slots.length > 0 && (
            <ul className="photo-strip">
              {slots.map((slot, index) => (
                <li key={slot.key} className="photo-tile">
                  {slot.kind === 'existing' ? (
                    <PhotoImage photoId={slot.id} size="thumb" alt="" className="fill" iconSize={24} />
                  ) : (
                    <BlobImage blob={slot.photo.thumb} cacheKey={slot.key} alt="" className="photo fill" />
                  )}
                  {index === 0 ? (
                    <span className="cover-badge">{t('form.cover')}</span>
                  ) : (
                    <button
                      type="button"
                      className="tile-btn tile-btn-left"
                      aria-label={t('form.makeCover', { n: index + 1 })}
                      onClick={() => makeCover(slot.key)}
                    >
                      <Icon name="star" size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="tile-btn tile-btn-right"
                    aria-label={t('form.removePhoto', { n: index + 1 })}
                    onClick={() => removePhoto(slot.key)}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="field">
          <label className="field-label" htmlFor={ids.name}>{t('form.name')}</label>
          <input
            ref={nameRef}
            id={ids.name}
            className="input"
            value={input.name}
            maxLength={NAME_MAX}
            placeholder={t('form.namePlaceholder')}
            autoComplete="off"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? ids.nameError : undefined}
            onChange={(e) => {
              set('name', e.target.value);
              if (nameError) setNameError(null);
            }}
          />
          {nameError && <p id={ids.nameError} className="field-error">{nameError}</p>}
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field-label" htmlFor={ids.genus}>{t('form.genus')}</label>
            <input
              id={ids.genus}
              className="input latin-input"
              value={input.genus}
              autoComplete="off"
              autoCapitalize="words"
              onChange={(e) => set('genus', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor={ids.species}>{t('form.species')}</label>
            <input
              id={ids.species}
              className="input latin-input"
              value={input.species}
              autoComplete="off"
              autoCapitalize="none"
              onChange={(e) => set('species', e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor={ids.location}>{t('form.location')}</label>
          <input
            id={ids.location}
            className="input"
            value={input.location}
            placeholder={t('form.locationPlaceholder')}
            autoComplete="off"
            onChange={(e) => set('location', e.target.value)}
          />
        </div>

        <Choice
          legend={t('form.growing')}
          name="growing"
          variant="segmented"
          value={input.growing}
          onChange={(v) => v && set('growing', v)}
          options={GROWING.map((g) => ({ value: g, label: t(GROWING_LABEL[g]) }))}
        />

        <Choice
          legend={t('form.temperature')}
          name="temperature"
          variant="pills"
          value={input.temperature}
          onChange={(v) => set('temperature', v)}
          options={[
            { value: null, label: t('form.notSet') },
            ...TEMPERATURES.map((v) => ({ value: v, label: t(TEMPERATURE_LABEL[v]) })),
          ]}
        />

        <Choice
          legend={t('form.light')}
          name="light"
          variant="pills"
          value={input.light}
          onChange={(v) => set('light', v)}
          options={[
            { value: null, label: t('form.notSet') },
            ...LIGHTS.map((v) => ({ value: v, label: t(LIGHT_LABEL[v]) })),
          ]}
        />

        <label className="card switch-row">
          <span>{t('trait.fragrant')}</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={input.fragrant}
            onChange={(e) => set('fragrant', e.target.checked)}
          />
        </label>

        <Stepper
          label={t('form.watering')}
          value={input.waterEveryDays}
          min={WATER_DAYS_MIN}
          max={WATER_DAYS_MAX}
          display={tp('water.every', input.waterEveryDays)}
          decreaseLabel={t('form.fewerDays')}
          increaseLabel={t('form.moreDays')}
          onChange={(v) => set('waterEveryDays', v)}
        />

        <label className="card switch-row">
          <span>{t('form.fertilizeOn')}</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={input.fertilizeEveryDays !== null}
            onChange={(e) => set('fertilizeEveryDays', e.target.checked ? FEED_DAYS_DEFAULT : null)}
          />
        </label>
        {input.fertilizeEveryDays !== null && (
          <Stepper
            label={t('form.fertilizing')}
            value={input.fertilizeEveryDays}
            min={FEED_DAYS_MIN}
            max={FEED_DAYS_MAX}
            display={tp('fertilize.every', input.fertilizeEveryDays)}
            decreaseLabel={t('form.fewerFeedDays')}
            increaseLabel={t('form.moreFeedDays')}
            onChange={(v) => set('fertilizeEveryDays', v)}
          />
        )}

        <div className="field">
          <label className="field-label" htmlFor={ids.notes}>{t('form.notes')}</label>
          <textarea
            id={ids.notes}
            className="input textarea"
            rows={3}
            value={input.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>

        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="form-footer">
          <button type="submit" className="btn accent block" disabled={saving || processing > 0}>
            {saving ? t('form.saving') : t('form.save')}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDiscard}
        title={t('confirm.discard.title')}
        text={t('confirm.discard.text')}
        confirmLabel={t('confirm.discard.ok')}
        cancelLabel={t('action.cancel')}
        danger
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
      />
    </main>
  );
}
