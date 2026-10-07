import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Android's hardware/gesture Back. Open dialogs and forms register a handler while they
 * are on screen; Back runs the newest one (the dialog on top of the form, say). With no
 * handler registered, the app goes back a screen (or to Home when there's nothing to go
 * back to), and from Home to the background, like other Android apps.
 */
type Entry = { run: () => void };
const stack: Entry[] = [];

export function useBackHandler(handler: () => void, enabled = true): void {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const entry: Entry = { run: () => latest.current() };
    stack.push(entry);
    return () => {
      const i = stack.lastIndexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [enabled]);
}

export type BackContext = {
  /** True when there's no earlier screen inside the app to return to. */
  isFirstScreen: boolean;
  isHome: boolean;
  goBack: () => void;
  goHome: () => void;
  minimize: () => void;
};

export function handleBack(ctx: BackContext): void {
  const top = stack[stack.length - 1];
  if (top) return top.run();
  // Home is the root, as in other bottom-menu apps: Back there always leaves the app.
  // (Checked first: after "go Home" replaced the entry, there is no history to go back to.)
  if (ctx.isHome) return ctx.minimize();
  if (ctx.isFirstScreen) return ctx.goHome();
  ctx.goBack();
}
