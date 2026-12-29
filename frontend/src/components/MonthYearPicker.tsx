import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';

interface MonthYearPickerProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
  currentYear: number;
  currentMonth: number;
  onJumpToCurrent?: () => void;
}

export function MonthYearPicker({
  year,
  month,
  onChange,
  currentYear,
  currentMonth,
  onJumpToCurrent,
}: MonthYearPickerProps) {
  const isViewingCurrent = year === currentYear && month === currentMonth;
  const availableYears = [currentYear, currentYear - 1, currentYear - 2];
  const availableMonths =
    year === currentYear
      ? Array.from({ length: currentMonth }, (_, i) => i + 1)
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const handleYearChange = (v: string) => {
    const newYear = parseInt(v, 10);
    const maxMonth = newYear === currentYear ? currentMonth : 12;
    onChange(newYear, Math.min(month, maxMonth));
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={String(month)}
        onValueChange={(v) => onChange(year, parseInt(v, 10))}
      >
        <SelectTrigger
          aria-label="Month"
          className="h-10 w-[135px] rounded-xl bg-card shadow-none"
        >
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent>
          {availableMonths.map((m) => (
            <SelectItem key={m} value={String(m)}>
              {new Date(2000, m - 1).toLocaleString('default', {
                month: 'long',
              })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={String(year)} onValueChange={handleYearChange}>
        <SelectTrigger
          aria-label="Year"
          className="h-10 w-[94px] rounded-xl bg-card shadow-none"
        >
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent>
          {availableYears.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {onJumpToCurrent && !isViewingCurrent && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onJumpToCurrent}
          className="border border-border text-card-foreground hover:text-accent-foreground"
        >
          This month
        </Button>
      )}
    </div>
  );
}
