import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Orchid } from '../data/types';
import { PhotoImage } from './PhotoImage';

type Props = { orchid: Orchid; detail: string; tone?: 'muted' | 'alert' | 'done'; action?: ReactNode };

/** One orchid in a care list: thumbnail, name, a status line, and an optional action. */
export function CareRow({ orchid, detail, tone = 'muted', action }: Props) {
  return (
    <li className="care-row">
      <Link to={`/orchids/${orchid.id}`} className="care-row-main">
        <span className="care-thumb">
          <PhotoImage photoId={orchid.photoIds[0]} size="thumb" alt="" className="fill" iconSize={24} />
        </span>
        <span className="care-text">
          <span className={tone === 'done' ? 'care-name done' : 'care-name'}>{orchid.name}</span>
          <span className={`care-detail ${tone}`}>
            #{orchid.number} · {detail}
          </span>
        </span>
      </Link>
      {action}
    </li>
  );
}
