import { App } from '@capacitor/app';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { handleBack, type BackContext } from './backButton';

/** Connects Android's Back to handleBack(). Renders nothing; harmless in a browser. */
export function NativeBackButton() {
  const navigate = useNavigate();
  const location = useLocation();
  const ctx = useRef<BackContext | null>(null);

  useEffect(() => {
    ctx.current = {
      isFirstScreen: location.key === 'default',
      isHome: location.pathname === '/',
      goBack: () => navigate(-1),
      goHome: () => navigate('/', { replace: true }),
      minimize: () => void App.minimizeApp().catch(() => {}),
    };
  }, [location, navigate]);

  useEffect(() => {
    let removed = false;
    let handle: { remove: () => Promise<void> } | null = null;
    App.addListener('backButton', () => {
      if (ctx.current) handleBack(ctx.current);
    })
      .then((h) => {
        handle = h;
        if (removed) void h.remove();
      })
      .catch(() => {});
    return () => {
      removed = true;
      void handle?.remove();
    };
  }, []);

  return null;
}
