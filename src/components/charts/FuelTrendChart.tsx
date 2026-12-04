import { useState } from 'react';
import type { LogEntry, RefuelDetails } from '../../types/models';
import { formatDisplayDate, formatKmPerLiter, formatLitersPerKm } from '../../utils/format';

interface FuelTrendChartProps {
  refuelLogs: LogEntry[];
}

export function FuelTrendChart({ refuelLogs }: FuelTrendChartProps) {
  const [unit, setUnit] = useState<'kmL' | 'Lkm'>('kmL');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const points = refuelLogs
    .filter((l) => {
      const d = l.details as RefuelDetails;
      return d.kmPerLiter && d.kmPerLiter > 0 && d.litersPerKm && d.litersPerKm > 0;
    })
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-12);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Fuel Consumption Trend
        </p>
        <p className="text-xs text-slate-400 mt-3 pb-2">
          Log at least one refuel with distance driven to view fuel trends.
        </p>
      </div>
    );
  }

  const values = points.map((p) => {
    const d = p.details as RefuelDetails;
    return unit === 'kmL' ? d.kmPerLiter! : d.litersPerKm!;
  });

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const pad = Math.max((maxVal - minVal) * 0.25, unit === 'kmL' ? 1 : 0.005);
  const yMin = Math.max(0, minVal - pad);
  const yMax = maxVal + pad;

  const width = 340;
  const height = 160;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const coords = points.map((_, i) => {
    const x =
      points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const ratio = (values[i] - yMin) / (yMax - yMin || 1);
    const y = padT + plotH - ratio * plotH;
    return { x, y };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x},${padT + plotH} L ${coords
          .map((c) => `${c.x},${c.y}`)
          .join(' L ')} L ${coords[coords.length - 1].x},${padT + plotH} Z`
      : '';

  const activeIdx = selectedIdx !== null && selectedIdx < points.length ? selectedIdx : points.length - 1;
  const activePoint = points[activeIdx];
  const activeDetails = activePoint.details as RefuelDetails;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Fuel Efficiency Trend
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Last {points.length} refuels • Tap a point to inspect
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setUnit('kmL')}
            className={`px-2.5 py-1 rounded-lg transition-colors ${
              unit === 'kmL'
                ? 'bg-white dark:bg-slate-950 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            km/L
          </button>
          <button
            type="button"
            onClick={() => setUnit('Lkm')}
            className={`px-2.5 py-1 rounded-lg transition-colors ${
              unit === 'Lkm'
                ? 'bg-white dark:bg-slate-950 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            L/km
          </button>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="fuelAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH - t * plotH;
          const val = yMin + t * (yMax - yMin);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[9px]"
              >
                {unit === 'kmL' ? val.toFixed(1) : val.toFixed(3)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#fuelAreaGrad)" />}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}

        {coords.map((c, idx) => {
          const isActive = idx === activeIdx;
          return (
            <g key={points[idx].id}>
              <circle
                cx={c.x}
                cy={c.y}
                r={isActive ? 5.5 : 3.5}
                className={
                  isActive
                    ? 'fill-emerald-500 stroke-white dark:stroke-slate-900'
                    : 'fill-white dark:fill-slate-900 stroke-emerald-500'
                }
                strokeWidth="2"
              />
              {/* Larger invisible tap target */}
              <circle
                cx={c.x}
                cy={c.y}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => setSelectedIdx(idx)}
              />
              {(idx === 0 || idx === points.length - 1 || isActive) && (
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-400 text-[9px]"
                >
                  {points[idx].date.slice(5, 10)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Selected point details bar */}
      <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">
          {formatDisplayDate(activePoint.date)} ({activeDetails.fuelType})
        </span>
        <span className="font-bold text-emerald-600 dark:text-emerald-400">
          {formatKmPerLiter(activeDetails.kmPerLiter)} • {formatLitersPerKm(activeDetails.litersPerKm)}
        </span>
      </div>
    </div>
  );
}
