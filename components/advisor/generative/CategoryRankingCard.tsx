import { formatMoney } from '@/lib/money';
import type { CategoryRanking } from '@/lib/types';

import { ProgressBar } from './ProgressBar';

/** Ranked list of top spending categories with bar widths. */
export function CategoryRankingCard({ data }: { data: CategoryRanking }) {
  if (data.categories.length === 0) {
    return (
      <p className="text-sm text-muted">No spending recorded this month.</p>
    );
  }

  const maxSpent = data.categories[0]?.spent ?? 1;

  return (
    <div className="overflow-hidden rounded-xl bg-card">
      <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Top spending · {formatMoney(data.totalSpent)} total
      </h3>
      <div className="divide-y divide-border">
        {data.categories.map(item => (
          <div key={item.name} className="flex flex-col gap-1.5 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">
                <span className="mr-2 text-xs text-muted">#{item.rank}</span>
                {item.name}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-foreground">
                {formatMoney(item.spent)}
              </span>
            </div>
            <ProgressBar
              percent={Math.round((item.spent / maxSpent) * 100)}
            />
            <p className="text-xs text-muted">{item.percentOfTotal}% of total</p>
          </div>
        ))}
      </div>
    </div>
  );
}
