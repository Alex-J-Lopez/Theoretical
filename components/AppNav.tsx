'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

type Tab = {
  href: string;
  label: string;
  icon: ReactNode;
};

const TABS: Tab[] = [
  { href: '/', label: 'Budget', icon: <GridIcon /> },
  { href: '/accounts', label: 'Accounts', icon: <LandmarkIcon /> },
  { href: '/advisor', label: 'Advisor', icon: <ChatIcon /> },
  { href: '/generative', label: 'Generative', icon: <SparkIcon /> },
];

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
              className={`flex flex-1 flex-col items-center gap-1 rounded-xl px-3 py-2 text-center transition-colors ${
                isActive
                  ? 'text-mint'
                  : 'text-muted hover:bg-card hover:text-foreground'
              }`}
            >
              <span
                className={`flex h-7 items-center justify-center rounded-lg px-3 ${
                  isActive ? 'bg-mint/15' : ''
                }`}
              >
                {tab.icon}
              </span>
              <span className="text-xs font-medium md:text-sm">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** 2x2 grid glyph for the Budget tab. */
function GridIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="3.5" width="5.5" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="3.5" y="11" width="5.5" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="11" width="5.5" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Landmark/bank glyph for the Accounts tab. */
function LandmarkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3.5 6.5L10 3l6.5 3.5M4.5 6.5v8M8.2 6.5v8M11.8 6.5v8M15.5 6.5v8M3 17h14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Chat bubble glyph for the Advisor tab. */
function ChatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M16.5 9.5c0 3.035-2.686 5.5-6 5.5-.732 0-1.44-.102-2.105-.292L5 16.5l1.02-2.72A5.12 5.12 0 014.5 9.5c0-3.035 2.686-5.5 6-5.5s6 2.465 6 5.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 9.5h.01M10.5 9.5h.01M13.5 9.5h.01"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Sparkle glyph for the Generative tab. */
function SparkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 3.5l1.6 4.4 4.4 1.6-4.4 1.6L10 15.5 8.4 11.1 4 9.5l4.4-1.6L10 3.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M15 14l.7 1.8 1.8.7-1.8.7L15 19l-.7-1.8-1.8-.7 1.8-.7L15 14Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}
