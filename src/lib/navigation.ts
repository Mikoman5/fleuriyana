import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/**
 * Go back one screen, or to `fallback` when this screen was opened directly
 * (first history entry, nothing in-app to go back to).
 */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    if (location.key === 'default') navigate(fallback, { replace: true });
    else navigate(-1);
  }, [fallback, location.key, navigate]);
}
