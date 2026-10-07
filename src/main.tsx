import '@fontsource-variable/manrope';
import './styles/tokens.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { App } from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { WithIntro } from './intro/WithIntro';
import { ThemeProvider } from './theme/ThemeProvider';
import { applyInitialTheme } from './theme/theme';
import { seedSamplesOnFirstVisit } from '@sample';

applyInitialTheme();

// Test website only (a no-op in every other build): fill an empty app with the sample
// orchids on the first visit.
void seedSamplesOnFirstVisit().catch(() => {});

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

// HashRouter: works the same from a web server, a file, and inside the Android wrapper
// without any server-side route fallback.
createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <HashRouter>
          <WithIntro>
            <App />
          </WithIntro>
        </HashRouter>
      </I18nProvider>
    </ThemeProvider>
  </StrictMode>,
);
