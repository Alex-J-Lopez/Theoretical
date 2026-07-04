import { formatMoney } from '@/lib/money';
import type { BudgetSummary } from '@/lib/types';

type BudgetSummaryProps = {
  summary: BudgetSummary;
};

type SummaryCardProps = {
  label: string;
  amount: number;
  highlight?: boolean;
};

/** Single summary metric card. */
function SummaryCard({ label, amount, highlight }: SummaryCardProps) {
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-xl bg-card px-3 py-3 md:px-4 md:py-4">
      <span className="text-xs text-muted md:text-sm">{label}</span>
      <span
        className={`text-base font-semibold tabular-nums md:text-xl ${highlight ? 'text-mint' : 'text-foreground'}`}
      >
        {formatMoney(amount)}
      </span>
    </div>
  );
}

/** To budget, budgeted, and spent summary cards for the current month. */
export function BudgetSummaryCards({ summary }: BudgetSummaryProps) {
  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <div className="flex gap-2 md:flex-col">
        <SummaryCard label="To budget" amount={summary.toBudget} highlight />
        <SummaryCard label="Budgeted" amount={summary.totalBudgeted} />
        <SummaryCard label="Spent" amount={summary.totalSpent} />
      </div>
      <div className="hidden gap-2 md:flex md:flex-col">
        <SummaryCard label="Income" amount={summary.totalIncome} />
        <SummaryCard
          label="Envelope balance"
          amount={summary.totalBalance}
          highlight={summary.totalBalance >= 0}
        />
      </div>
    </div>
  );
}
