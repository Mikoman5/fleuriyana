import { version } from '../../package.json';
import { BackupCard } from '../components/BackupCard';
import { RemindersCard } from '../components/RemindersCard';
import { SampleCard } from '@sample';
import { useI18n } from '../i18n/context';
import { LANGS, LANG_NAMES } from '../i18n/i18n';
import { useTheme } from '../theme/context';
import { THEME_PREFS } from '../theme/theme';

const THEME_LABEL = {
  system: 'settings.theme.system',
  light: 'settings.theme.light',
  dark: 'settings.theme.dark',
} as const;

export function More() {
  const { t, lang, setLang } = useI18n();
  const { pref, setPref } = useTheme();

  return (
    <main className="screen">
      <header>
        <h1 className="title">{t('more.title')}</h1>
      </header>

      {SampleCard && (
        <section className="home-section" aria-labelledby="samples-heading">
          <h2 id="samples-heading" className="day-title">{t('samples.title')}</h2>
          <SampleCard />
        </section>
      )}

      <section className="home-section" aria-labelledby="reminders-heading">
        <h2 id="reminders-heading" className="day-title">{t('reminders.title')}</h2>
        <RemindersCard />
      </section>

      <section className="home-section" aria-labelledby="backup-heading">
        <h2 id="backup-heading" className="day-title">{t('backup.title')}</h2>
        <BackupCard />
      </section>

      <div className="card setting-card">
        <fieldset className="setting">
          <legend>{t('settings.theme')}</legend>
          <div className="segmented">
            {THEME_PREFS.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name="theme"
                  value={option}
                  checked={pref === option}
                  onChange={() => setPref(option)}
                />
                {t(THEME_LABEL[option])}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="card setting-card">
        <fieldset className="setting">
          <legend>{t('settings.language')}</legend>
          <div className="segmented">
            {LANGS.map((option) => (
              <label key={option} lang={option}>
                <input
                  type="radio"
                  name="language"
                  value={option}
                  checked={lang === option}
                  onChange={() => setLang(option)}
                />
                {LANG_NAMES[option]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <p className="muted-note">
        {t('app.name')} · {t('more.version', { version })}
      </p>
    </main>
  );
}
