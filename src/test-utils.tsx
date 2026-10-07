import { render } from '@testing-library/react';
import { Blob as NodeBlob } from 'node:buffer';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import type { NewPhoto } from './data/types';
import { I18nProvider, LANG_STORAGE_KEY } from './i18n/I18nProvider';
import type { Lang } from './i18n/i18n';
import { ThemeProvider } from './theme/ThemeProvider';

export function renderApp(path = '/', lang: Lang = 'en') {
  window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  return render(
    <ThemeProvider>
      <I18nProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </I18nProvider>
    </ThemeProvider>,
  );
}

/**
 * Node's Blob, not jsdom's: fake-indexeddb stores values with Node's structuredClone,
 * which can't clone jsdom Blobs. On a real phone the browser's own Blob is used.
 */
export function fakePhoto(label = 'p'): NewPhoto {
  return {
    full: new NodeBlob([`full-${label}`], { type: 'image/jpeg' }) as unknown as Blob,
    thumb: new NodeBlob([`thumb-${label}`], { type: 'image/jpeg' }) as unknown as Blob,
  };
}
