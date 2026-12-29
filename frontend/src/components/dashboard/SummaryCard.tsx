import { Card } from '@/components/ui/card';
import { formatCurrency } from '@/lib/transaction-utils';

type SummaryCardProps = {
  income: number;
  expenses: number;
  planned: boolean;
  incomeAmountSlot: React.ReactNode;
};

export function SummaryCard({
  income,
  expenses,
  planned,
  incomeAmountSlot,
}: SummaryCardProps) {
  const savings = income - expenses;
  const balanceLabel =
    savings < 0
      ? planned
        ? 'Projected shortfall'
        : 'Overspent'
      : planned
        ? 'Projected savings'
        : 'Savings';
  const max = Math.max(income, expenses, 1);
  return (
    <Card className="mt-5 grid gap-5 p-5 sm:grid-cols-[2fr_3fr] sm:items-center sm:gap-10 sm:p-7">
      <div>
        <h2 className="text-sm font-medium text-muted-foreground">{balanceLabel}</h2>
        <p
          className={`mt-1 text-4xl font-bold tracking-tight tabular-nums ${savings < 0 ? 'text-destructive' : 'text-[var(--positive)]'}`}
        >
          {formatCurrency(Math.abs(savings))}
        </p>
        {planned && (
          <p className="mt-2 text-xs text-muted-foreground">
            Includes planned fixed bills.
          </p>
        )}
      </div>
      <div className="space-y-4">
        {[
          {
            label: 'Income',
            amount: income,
            color: 'bg-[#47a184]',
            display: incomeAmountSlot,
          },
          {
            label: 'Expenses',
            amount: expenses,
            color: 'bg-[#ec9571]',
            display: formatCurrency(expenses),
          },
        ].map(({ label, amount, color, display }) => (
          <div key={label}>
            <div className="mb-2 flex items-center justify-between text-sm font-semibold tabular-nums">
              <span>{label}</span>
              {display}
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${color}`}
                style={{ width: `${(100 * amount) / max}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
