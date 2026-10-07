import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Props = {
  icon: IconName;
  tone: 'primary' | 'accent' | 'water';
  title: string;
  text: string;
  action?: ReactNode;
};

export function EmptyState({ icon, tone, title, text, action }: Props) {
  return (
    <div className="card empty">
      <div className={`empty-icon tone-${tone}`}>
        <Icon name={icon} size={30} />
      </div>
      <h2 className="empty-title">{title}</h2>
      <p className="empty-text">{text}</p>
      {action}
    </div>
  );
}
