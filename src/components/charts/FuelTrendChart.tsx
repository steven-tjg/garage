import { useState } from 'react';
import type { FullToFullPoint } from '../../utils/calculations';
import {
  formatDisplayDate,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
} from '../../utils/format';

type TrendMetric = 'kmL' | 'Lkm' | 'price';

interface FuelTrendChartProps {
  points: FullToFullPoint[];
  maxPoints?: number;
}

export function FuelTrendChart({ points: rawPoints, maxPoints = 18 }: FuelTrendChartProps) {
  const [metric, setMetric] = useState<TrendMetric>('kmL');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const points = rawPoints.slice(-maxPoints);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Fuel Consumption & Price Trend
        </p>
        <p className="text-xs text-slate-400 mt-3 pb-2">
          Log at least one refuel with distance driven to view fuel trends.
        </p>
      </div>
    );
  }

  const values = points.map((p) =>
    metric === 'kmL' ? p.kmPerLiter : metric === 'Lkm' ? p.litersPerKm : p.pricePerLiter
  );

  const avgVal = values.reduce((s, v) => s + v, 0) / values.length;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const minPad = metric === 'kmL' ? 1 : metric === 'Lkm' ? 0.005 : 500;
  const pad = Math.max((maxVal - minVal) * 0.25, minPad);
  const yMin = Math.max(0, minVal - pad);
  const yMax = maxVal + pad;

  const width = 340;
  const height = 166;
  const padL = metric === 'price' ? 44 : 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toY = (val: number) => {
    const ratio = (val - yMin) / (yMax - yMin || 1);
    return padT + plotH - ratio * plotH;
  };

  const coords = points.map((_, i) => {
    const x =
      points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    return { x, y: toY(values[i]) };
  });

  const avgY = toY(avgVal);
  const strokeColor = metric === 'price' ? '#0ea5e9' : '#10b981';

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x},${padT + plotH} L ${coords
          .map((c) => `${c.x},${c.y}`)
          .join(' L ')} L ${coords[coords.length - 1].x},${padT + plotH} Z`
      : '';

  const activeIdx =
    selectedIdx !== null && selectedIdx < points.length ? selectedIdx : points.length - 1;
  const activePoint = points[activeIdx];

  const formatAxisTick = (val: number) => {
    if (metric === 'kmL') return val.toFixed(1);
    if (metric === 'Lkm') return val.toFixed(3);
    return `${(val / 1000).toFixed(1)}k`;
  };

  const formatAvgLabel = () => {
    if (metric === 'kmL') return `Avg ${avgVal.toFixed(1)}`;
    if (metric === 'Lkm') return `Avg ${avgVal.toFixed(3)}`;
    return `Avg ${Math.round(avgVal / 100) / 10}k`;
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {metric === 'price' ? 'Fuel Price Trend' : 'Fuel Efficiency Trend'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Last {points.length} full-tank {points.length === 1 ? 'cycle' : 'cycles'} • Tap point
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
          {(
            [
              { id: 'kmL', label: 'km/L' },
              { id: 'Lkm', label: 'L/km' },
              { id: 'price', label: 'Rp/L' },
            ] as { id: TrendMetric; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetric(m.id)}
              className={`px-2 py-1 rounded-lg transition-colors ${
                metric === m.id
                  ? 'bg-white dark:bg-slate-950 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="fuelAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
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
                {formatAxisTick(val)}
              </text>
            </g>
          );
        })}

        {/* Average reference line */}
        {points.length > 1 && (
          <g>
            <line
              x1={padL}
              y1={avgY}
              x2={width - padR}
              y2={avgY}
              stroke={strokeColor}
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <text
              x={width - padR}
              y={avgY - 4}
              textAnchor="end"
              fill={strokeColor}
              className="text-[8.5px] font-semibold"
            >
              {formatAvgLabel()}
            </text>
          </g>
        )}

        {areaPath && <path d={areaPath} fill="url(#fuelAreaGrad)" />}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke={strokeColor}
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
                fill={isActive ? strokeColor : undefined}
                stroke={isActive ? undefined : strokeColor}
                className={
                  isActive
                    ? 'stroke-white dark:stroke-slate-900'
                    : 'fill-white dark:fill-slate-900'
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
      <div className="rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400 truncate">
            {formatDisplayDate(activePoint.date)} • {activePoint.fuelType}
          </span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
            {metric === 'price'
              ? `${formatIDR(activePoint.pricePerLiter)}/L`
              : `${formatKmPerLiter(activePoint.kmPerLiter)} • ${formatLitersPerKm(activePoint.litersPerKm)}`}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>
            {activePoint.distanceDriven.toLocaleString('id-ID')} km • {activePoint.liters} L •{' '}
            {formatIDR(activePoint.pricePerLiter)}/L
          </span>
          {activePoint.aggregatedCount > 1 && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              {activePoint.aggregatedCount} fills combined
            </span>
          )}
          {activePoint.isEstimate && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              Partial estimate
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
