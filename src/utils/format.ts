export function formatIDR(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatIDRCompact(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} rb`;
  }
  return formatIDR(amount);
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatOdometer(km: number): string {
  return `${formatNumber(Math.round(km), 0)} km`;
}

export function formatKmPerLiter(val?: number): string {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  return `${val.toFixed(1)} km/L`;
}

export function formatLitersPerKm(val?: number): string {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  return `${val.toFixed(3)} L/km`;
}

export function formatCostPerKm(val?: number): string {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  return `${formatIDR(val)}/km`;
}

export function toLocalDateTimeInputValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function toDateInputValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const base = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(base.getTime())) return toDateInputValue();
  base.setDate(base.getDate() + days);
  return toDateInputValue(base);
}

export function addMonthsToDateStr(dateStr: string, months: number): string {
  const base = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(base.getTime())) return toDateInputValue();
  base.setMonth(base.getMonth() + months);
  return toDateInputValue(base);
}

export function addYearsToDateStr(dateStr: string, years: number): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return toDateInputValue();
  const targetYear = y + years;
  const maxDay = new Date(targetYear, m, 0).getDate();
  const clampedDay = Math.min(d, maxDay);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${targetYear}-${pad(m)}-${pad(clampedDay)}`;
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function formatMonthHeading(monthKey: string): string {
  const d = new Date(`${monthKey}-01T00:00:00`);
  if (Number.isNaN(d.getTime())) return monthKey;
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatRelativeDaysAgo(isoStr?: string, now: Date = new Date()): string {
  if (!isoStr) return 'Never backed up';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Never backed up';
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dMid = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((todayMid.getTime() - dMid.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays} days ago`;
}

export function formatDisplayDate(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDisplayDateTime(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function parseDigitString(input: string): number {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}
