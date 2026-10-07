import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import { useBackHandler } from '../native/backButton';

const FADE_MS = 350;
/** Autoplay can be refused (e.g. battery saver). If nothing is playing by then, go straight in. */
const START_TIMEOUT_MS = 2500;
/** Never keep anyone waiting longer than this, whatever the video does. */
const MAX_MS = 14_000;

type Props = { src: string; onDone: () => void };

/** Back to normal status/navigation bar icons (dark on light, light on dark — per theme). */
function restoreSystemBars() {
  if (Capacitor.isNativePlatform()) void SystemBars.setStyle({ style: SystemBarsStyle.Default }).catch(() => {});
}

/**
 * Startup animation: plays the intro video once, muted, full screen.
 * Ends by itself when the video ends; tap anywhere, Skip, Escape or Android Back ends it early.
 */
export function Intro({ src, onDone }: Props) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const finished = useRef(false);
  const [leaving, setLeaving] = useState(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setLeaving(true);
    restoreSystemBars();
    window.setTimeout(onDone, FADE_MS);
  }, [onDone]);

  useBackHandler(finish);

  // In the Android app: white status/navigation bar icons over the green video, restored
  // when it ends. (Bars stay visible — hiding them makes Android show a "Viewing full
  // screen" notice over the video the first time.)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => {});
    return restoreSystemBars;
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();
    window.addEventListener('keydown', onKey);
    const cap = window.setTimeout(finish, MAX_MS);
    let startCheck: number | undefined;
    if (video) {
      video.muted = true; // must be muted before play() for autoplay to be allowed
      try {
        void video.play()?.catch(finish);
      } catch {
        finish();
      }
      startCheck = window.setTimeout(() => {
        if (video.paused && video.currentTime === 0) finish();
      }, START_TIMEOUT_MS);
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(cap);
      window.clearTimeout(startCheck);
    };
  }, [finish]);

  return (
    <div className={leaving ? 'intro leaving' : 'intro'} onClick={finish} data-testid="intro">
      <video
        ref={videoRef}
        className="intro-video"
        src={src}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        onEnded={finish}
        onError={finish}
      />
      <div className="intro-brand" aria-hidden="true">
        {t('app.name')}
      </div>
      <button
        type="button"
        className="intro-skip"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
      >
        {t('intro.skip')}
      </button>
    </div>
  );
}
