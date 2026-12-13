import type { ReactElement } from 'react';
import { NavLink } from 'react-router-dom';
import { Wordmark } from './ui';
import { IconBag, IconBookmark, IconHouse, IconPerson, IconPlusCircle } from './Icons';
import styles from './BottomNav.module.css';

type IconFn = (p: { size?: number; className?: string; filled?: boolean }) => ReactElement;

/** The five Bandana Edition tabs. On a phone they sit along the bottom; from 1024px they become a left rail. */
export const NAV_ITEMS: { to: string; label: string; icon: IconFn; end?: boolean }[] = [
  { to: '/', label: 'Discover', icon: IconHouse, end: true },
  { to: '/watchlist', label: 'Watchlist', icon: IconBookmark },
  { to: '/launch', label: 'Launch', icon: IconPlusCircle },
  { to: '/portfolio', label: 'Portfolio', icon: IconBag },
  { to: '/profile', label: 'Profile', icon: IconPerson },
];

export function BottomNav({ hideOnMobile = false }: { hideOnMobile?: boolean }) {
  return (
    <nav className={`${styles.nav}${hideOnMobile ? ` ${styles.hideMobile}` : ''}`} aria-label="Main">
      <div className={styles.railBrand}>
        <Wordmark />
      </div>
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={!!end} className={({ isActive }) => `${styles.item}${isActive ? ` ${styles.active}` : ''}`}>
          {({ isActive }) => (
            <>
              <Icon size={24} filled={isActive} />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
