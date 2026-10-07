import { useState, type ReactNode } from 'react';
import introVideo from '../assets/intro.mp4';
import { Intro } from './Intro';

/** index.html starts with this class so the page is already the intro's green before JS runs. */
const PENDING_CLASS = 'intro-pending';

/** People who turned on "Remove animations" / reduced motion get straight into the app. */
function shouldPlayIntro(): boolean {
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return !reduce;
}

function endPending() {
  document.documentElement.classList.remove(PENDING_CLASS);
}

/**
 * Shows the startup animation over the app on every launch (a fresh start — not when
 * returning from the background, e.g. after taking a photo). The app loads underneath
 * meanwhile, so it's ready the moment the intro ends, but can't be tapped until then.
 */
export function WithIntro({ children }: { children: ReactNode }) {
  const [playing, setPlaying] = useState(() => {
    const play = shouldPlayIntro();
    if (!play) endPending();
    return play;
  });

  return (
    <>
      <div inert={playing}>{children}</div>
      {playing && (
        <Intro
          src={introVideo}
          onDone={() => {
            endPending();
            setPlaying(false);
          }}
        />
      )}
    </>
  );
}
