import { getMonthOptions } from '../lib/formatters';

interface MonthYearSelectorProps {
  month: number;
  year: number;
  onChange: (next: { month: number; year: number }) => void;
  idPrefix?: string;
}

const MONTH_OPTIONS = getMonthOptions();

export function MonthYearSelector({
  month,
  year,
  onChange,
  idPrefix = 'period',
}: MonthYearSelectorProps) {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 8 }, (_, idx) => currentYear - 5 + idx);
  if (!years.includes(year)) {
    years.push(year);
    years.sort((a, b) => a - b);
  }

  return (
    <div className="month-picker-group">
      <div>
        <label className="sr-only" htmlFor={`${idPrefix}-month`}>
          Month
        </label>
        <select
          id={`${idPrefix}-month`}
          className="select"
          value={month}
          onChange={(e) => onChange({ month: Number(e.target.value), year })}
          aria-label="Select month"
        >
          {MONTH_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="sr-only" htmlFor={`${idPrefix}-year`}>
          Year
        </label>
        <select
          id={`${idPrefix}-year`}
          className="select"
          value={year}
          onChange={(e) => onChange({ month, year: Number(e.target.value) })}
          aria-label="Select year"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
