'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

const tabs = [
  { href: '/', icon: 'home', label: 'Головна' },
  { href: '/moments', icon: 'moments', label: 'Моменти' },
  { href: '/games', icon: 'games', label: 'Ігри' },
  { href: '/calendar', icon: 'calendar', label: 'Календар' },
  { href: '/profile', icon: 'profile', label: 'Профіль' },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Навігація">
      {tabs.map((t) => {
        const active = t.href === '/' ? path === '/' || path === '/question' : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className="tab" aria-current={active ? 'page' : undefined}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
