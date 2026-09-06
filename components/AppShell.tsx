import type { ReactNode } from 'react';

import { AppNav } from '@/components/AppNav';
import { CategorizationNotificationBanner } from '@/components/CategorizationNotificationBanner';
import { PrivacyButton } from '@/components/privacy/PrivacyButton';

type AppShellProps = {
  children: ReactNode;
};

/** Shared page shell: mobile column, wider desktop canvas, unified bottom nav. */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background md:max-w-5xl">
      <CategorizationNotificationBanner />
      <TopBar />
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <AppNav />
    </div>
  );
}

/** Slim shared top bar hosting the privacy (eye) control on every tab. */
function TopBar() {
  return (
    <div className="flex items-center justify-end border-b border-border px-2 py-1">
      <PrivacyButton />
    </div>
  );
}

/** Shared header padding and title styles for Budget and Advisor. */
export const pageHeaderClassName = 'border-b border-border px-4 py-5 md:px-8 md:py-6';
export const pageTitleClassName = 'text-xl font-semibold text-foreground md:text-2xl';
export const pageMainClassName =
  'flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-8 md:py-6';
