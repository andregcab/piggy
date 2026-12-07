import { useQuery } from '@tanstack/react-query';
import { getMonthlySummary } from '@/api/analytics';
import {
  getRevenueOverride,
  getExpectedFixedExpenses,
} from '@/api/revenue';
import { getCategories } from '@/api/categories';
import { fixedBillAmounts } from '@/lib/dashboard-insights';

export type ChartCategory = {
  id: string;
  name: string;
  total: number;
  /** Same category's spending last month. */
  previousTotal: number;
  budget: number;
  isFixed: boolean;
  over: boolean;
};

export type FixedCategoryDisplay = {
  id: string;
  name: string;
  total: number;
  budget: number;
  isFixed: boolean;
  over: boolean;
  /** Showing the amount entered for the month because nothing was spent yet. */
  planned: boolean;
};

export function useDashboardData(
  year: number,
  effectiveMonth: number,
) {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'monthly', year, effectiveMonth],
    queryFn: () => getMonthlySummary(year, effectiveMonth),
    placeholderData: (prev) => prev,
  });

  const { data: override } = useQuery({
    queryKey: ['revenue', year, effectiveMonth],
    queryFn: async () =>
      (await getRevenueOverride(year, effectiveMonth)) ?? null,
    placeholderData: (prev) => prev,
  });

  const { data: expectedFixed = [] } = useQuery({
    queryKey: ['expected-fixed-expenses', year, effectiveMonth],
    queryFn: () => getExpectedFixedExpenses(year, effectiveMonth),
    placeholderData: (prev) => prev,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  });

  const chartData: ChartCategory[] =
    data?.byCategory.map((c) => ({
      id: c.id,
      name: c.name,
      total: c.total,
      previousTotal: c.previousTotal ?? 0,
      budget: c.budget,
      isFixed: c.isFixed,
      over: c.budget > 0 && c.total > c.budget,
    })) ?? [];

  const variableCategories = chartData.filter((c) => !c.isFixed);
  const fixedFromChart = chartData.filter((c) => c.isFixed);

  const expectedByCategoryId = Object.fromEntries(
    expectedFixed.map((e) => [e.categoryId, e]),
  );

  const fixedCategories: FixedCategoryDisplay[] = fixedFromChart.map(
    (c) => {
      const expected = expectedByCategoryId[c.id];
      const actual = c.total;
      // For fixed categories with no transaction: use explicit expected amount, or else category budget as "expected" so it shows and counts (e.g. Gym $300 from Categories, no tx).
      const expectedAmount = expected ? expected.amount : c.budget;
      return { ...c, ...fixedBillAmounts(actual, expectedAmount) };
    },
  );
  for (const exp of expectedFixed) {
    if (!fixedCategories.some((c) => c.id === exp.categoryId)) {
      fixedCategories.push({
        id: exp.categoryId,
        name: exp.categoryName,
        ...fixedBillAmounts(0, exp.amount),
        isFixed: true,
      });
    }
  }

  const fixedCategoriesForPicker = categories.filter(
    (c) => c.isFixed,
  );
  const fixedTotal = fixedCategories.reduce(
    (sum, c) => sum + c.total,
    0,
  );
  const variableTotal = variableCategories.reduce(
    (sum, c) => sum + c.total,
    0,
  );

  return {
    data,
    override,
    expectedFixed,
    categories,
    isLoading,
    chartData,
    variableCategories,
    fixedCategories,
    fixedTotal,
    variableTotal,
    expectedByCategoryId,
    fixedCategoriesForPicker,
  };
}
