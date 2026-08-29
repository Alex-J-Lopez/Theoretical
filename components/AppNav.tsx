'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/', label: 'Budget' },
  { href: '/accounts', label: 'Accounts' },
  { href: '/advisor', label: 'Advisor' },
  { href: '/generative', label: 'Generative' },
] as const;

/** Bottom tab navigation between Budget, Accounts, Advisor, and Generative routes. */
export function AppNav() {
  const pathname = usePathname();

  return (
    <nav className="sticky bottom-0 border-t border-border bg-background px-4 py-2 md:px-8 md:py-3">
      <div className="flex gap-2">
        {TABS.map(tab => {
          const isActive =
            tab.href === '/'
              ? pathname === '/'
              : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 rounded-xl px-3 py-2.5 text-center text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-mint/15 text-mint'
                  : 'text-muted hover:bg-card hover:text-foreground'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
