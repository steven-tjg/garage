import { formatNumber, parseDigitString } from '../../utils/format';

interface CurrencyInputProps {
  id?: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  required?: boolean;
  suffix?: string;
  helperText?: string;
}

export function CurrencyInput({
  id,
  label,
  value,
  onChange,
  placeholder = '0',
  required = false,
  suffix,
  helperText,
}: CurrencyInputProps) {
  const displayValue = value > 0 ? formatNumber(value, 0) : '';

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </label>
      <div className="relative flex items-center">
        <span className="absolute left-3 text-sm font-semibold text-slate-400 dark:text-slate-500 select-none">
          Rp
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={displayValue}
          onChange={(e) => onChange(parseDigitString(e.target.value))}
          placeholder={placeholder}
          required={required}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {suffix && (
          <span className="absolute right-3 text-xs font-medium text-slate-400 select-none">
            {suffix}
          </span>
        )}
      </div>
      {helperText && (
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{helperText}</p>
      )}
    </div>
  );
}
