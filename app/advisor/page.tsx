import { Suspense } from 'react';

import { AdvisorPage } from '@/components/advisor/AdvisorPage';

/** Advisor route — renders the streaming chat UI. */
export default function AdvisorRoute() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted">
          Loading advisor…
        </div>
      }
    >
      <AdvisorPage />
    </Suspense>
  );
}
