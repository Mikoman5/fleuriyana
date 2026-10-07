import { NavLink } from 'react-router';
import type { StringKey } from '../i18n/i18n';
import { useI18n } from '../i18n/context';
import { Icon, type IconName } from './Icon';

const TABS: readonly { to: string; label: StringKey; icon: IconName }[] = [
  { to: '/', label: 'nav.home', icon: 'home' },
  { to: '/orchids', label: 'nav.orchids', icon: 'orchid' },
  { to: '/care', label: 'nav.care', icon: 'drop' },
  { to: '/journal', label: 'nav.journal', icon: 'journal' },
  { to: '/more', label: 'nav.more', icon: 'more' },
];

export function BottomNav() {
  const { t } = useI18n();
  return (
    <nav className="nav" aria-label={t('nav.label')}>
      <div className="nav-inner">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            <Icon name={tab.icon} />
            {t(tab.label)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
