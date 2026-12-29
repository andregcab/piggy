import type { ChartCategory } from '@/hooks/useDashboardData';
import { useTheme } from '@/hooks/useTheme';
import { Bar } from 'react-chartjs-2';
import {
  buildBarSpendingData,
  useChartJsAnimationOptions,
  getChartJsThemeColors,
  getBarDataLabelsOptions,
} from '@/lib/chartjs-helpers';

type SpendingBarChartProps = {
  categories: ChartCategory[];
  className?: string;
};

export function SpendingBarChart({
  categories,
  className,
}: SpendingBarChartProps) {
  const { theme } = useTheme();
  const data = buildBarSpendingData(categories);
  const baseOptions =
    useChartJsAnimationOptions() as import('chart.js').ChartOptions<'bar'>;
  const colors = getChartJsThemeColors(theme);

  const options = {
    ...baseOptions,
    indexAxis: 'x' as const,
    layout: {
      padding: { top: 24 },
    },
    plugins: {
      ...baseOptions.plugins,
      datalabels: getBarDataLabelsOptions(
        colors.text,
        colors.surface,
      ),
      tooltip: { enabled: false },
      legend: {
        ...(baseOptions.plugins?.legend ?? {}),
        display: false,
      },
    },
    scales: {
      x: {
        ticks: {
          maxRotation: 40,
          minRotation: 0,
          autoSkip: true,
          color: colors.text,
          callback: (_value: unknown, index: number) => {
            const label = data.labels?.[index];
            if (typeof label !== 'string') return String(label ?? '');
            return (data.labels?.length ?? 0) > 6 && label.length > 10
              ? `${label.slice(0, 9)}…`
              : label;
          },
        },
        grid: {
          display: false,
        },
        border: { display: false },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: colors.grid,
        },
        border: { display: false },
        ticks: {
          precision: 0,
          color: colors.text,
        },
      },
    },
  };

  if (categories.length === 0) {
    return null;
  }

  return (
    <div className={className}>
      <Bar
        key={theme}
        data={data}
        options={options as import('chart.js').ChartOptions<'bar'>}
      />
    </div>
  );
}
