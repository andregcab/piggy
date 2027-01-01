import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAccounts } from '@/hooks/useAccounts';
import { useAuth } from '@/hooks/useAuth';
import { useLocalCalendarMonth } from '@/hooks/useLocalCalendarMonth';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useDashboardData } from '@/hooks/useDashboardData';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { CalendarPlus, FileDown, List } from 'lucide-react';
import { MonthYearPicker } from '@/components/MonthYearPicker';
import { SummaryCard } from '@/components/dashboard/SummaryCard';
import { IncomeEditDialog } from '@/components/dashboard/IncomeEditDialog';
import { ExpectedFixedCard } from '@/components/dashboard/ExpectedFixedCard';
import { SpendingChartCard } from '@/components/dashboard/SpendingChartCard';
import { SubscriptionsCard } from '@/components/dashboard/SubscriptionsCard';
import { getInitialMonth } from '@/lib/dashboard-month';
import { freshnessLine } from '@/lib/dashboard-insights';

const INVALIDATE_KEYS = ['analytics', 'revenue', 'expected-fixed-expenses'];

export function Dashboard() {
  const { user } = useAuth();
  const { data: accounts = [] } = useAccounts();
  const { dashboardMonth, setDashboardMonth, dashboardSelectionIsFromPreviousMonth } =
    useUserPreferences();
  const { year: currentYear, month: currentMonth } = useLocalCalendarMonth();

  const { year, month } = getInitialMonth(
    { dashboardMonth, dashboardSelectionIsFromPreviousMonth },
    currentYear,
    currentMonth,
  );
  useEffect(() => {
    if (dashboardMonth && dashboardSelectionIsFromPreviousMonth()) {
      setDashboardMonth(currentYear, currentMonth);
    }
  }, [
    dashboardMonth,
    dashboardSelectionIsFromPreviousMonth,
    currentYear,
    currentMonth,
    setDashboardMonth,
  ]);
  const maxMonthForYear = year === currentYear ? currentMonth : 12;
  const effectiveMonth = Math.min(month, maxMonthForYear);

  const {
    data,
    override,
    isLoading,
    isError,
    retry,
    chartData,
    variableCategories,
    fixedCategories,
    fixedTotal,
    variableTotal,
    expectedFixed,
    expectedByCategoryId,
    fixedCategoriesForPicker,
  } = useDashboardData(year, effectiveMonth);

  const hasOverride = override != null;
  const defaultIncome = user?.monthlyIncome ?? 0;
  const isViewingCurrentMonth = year === currentYear && effectiveMonth === currentMonth;
  const hasNoTransactions = (data?.totalSpend ?? 0) === 0;
  const monthName = new Date(year, effectiveMonth - 1).toLocaleString('default', {
    month: 'long',
  });

  const freshness = data && freshnessLine(data.dataThrough, data.uncategorizedCount);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          {freshness && (
            <p className="mt-1 text-sm text-muted-foreground">
              {freshness}
              {data.uncategorizedCount > 0 && (
                <Link
                  to={`/transactions?review=${year}-${String(effectiveMonth).padStart(2, '0')}`}
                  className="ml-2 font-semibold text-primary underline underline-offset-4"
                >
                  Review
                </Link>
              )}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {accounts.some((account) => /^credit[ _]card$/i.test(account.type ?? '')) && (
            <Button variant="outline" className="h-10" asChild>
              <Link to={`/reconcile?month=${year}-${String(effectiveMonth).padStart(2, '0')}`}>
                Reconcile card
              </Link>
            </Button>
          )}
          <MonthYearPicker
            year={year}
            month={effectiveMonth}
            onChange={setDashboardMonth}
            onJumpToCurrent={() => setDashboardMonth(currentYear, currentMonth)}
            currentYear={currentYear}
            currentMonth={currentMonth}
          />
        </div>
      </div>
      {isLoading ? (
        <LoadingSpinner className="mt-6" />
      ) : isError ? (
        <p role="alert" className="mt-6">
          Couldn’t load this month.{' '}
          <Button variant="link" onClick={retry}>
            Retry
          </Button>
        </p>
      ) : (
        <>
          {data && (
            <SummaryCard
              key={`${year}-${effectiveMonth}`}
              income={data.totalRevenue ?? 0}
              expenses={fixedTotal + variableTotal}
              planned={fixedCategories.some((c) => c.planned)}
              incomeAmountSlot={
                <IncomeEditDialog
                  year={year}
                  month={effectiveMonth}
                  monthName={monthName}
                  totalIncome={data.totalRevenue ?? 0}
                  defaultIncome={defaultIncome}
                  hasOverride={hasOverride}
                  overrideAmount={override?.amount ?? null}
                  invalidateKeys={INVALIDATE_KEYS}
                />
              }
            />
          )}

          <div
            className={
              fixedCategories.length && variableCategories.length
                ? 'grid gap-x-5 md:grid-cols-2'
                : ''
            }
          >
            <ExpectedFixedCard
              year={year}
              month={effectiveMonth}
              fixedCategories={fixedCategories}
              expectedFixed={expectedFixed}
              expectedByCategoryId={expectedByCategoryId}
              fixedCategoriesForPicker={fixedCategoriesForPicker}
              fixedTotal={fixedTotal}
              invalidateKeys={INVALIDATE_KEYS}
            />

            <SpendingChartCard
              year={year}
              month={effectiveMonth}
              variableCategories={variableCategories}
              variableTotal={variableTotal}
            />
          </div>
          <SubscriptionsCard year={year} month={effectiveMonth} />

          {data && isViewingCurrentMonth && hasNoTransactions && (
            <Card className="mt-6 border-primary/20 bg-primary/5">
              <CardContent className="py-8">
                <div className="flex flex-col items-center text-center">
                  <CalendarPlus
                    className="h-14 w-14 text-primary/70"
                    strokeWidth={1.25}
                  />
                  <h2 className="mt-4 text-lg font-semibold text-foreground">
                    Welcome to {monthName}
                  </h2>
                  <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                    It’s {monthName}! When you’re ready, add transactions and your
                    spending view will fill in. You can import from your bank’s CSV or
                    add entries manually.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <Button asChild variant="default" size="sm">
                      <Link to="/import" className="inline-flex items-center gap-2">
                        <FileDown className="h-4 w-4" />
                        Import from CSV
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link
                        to="/transactions"
                        className="inline-flex items-center gap-2"
                      >
                        <List className="h-4 w-4" />
                        Transactions
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          {data && !isViewingCurrentMonth && chartData.length === 0 && (
            <Card className="mt-6 nudge-attention">
              <CardContent className="py-8">
                <p className="text-muted-foreground text-center">
                  No spending data for this month. Import a CSV from the{' '}
                  <Link to="/import" className="underline">
                    Import
                  </Link>{' '}
                  page to get started.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
