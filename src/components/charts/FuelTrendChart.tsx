import { useState } from 'react';
import type { FuelPricePoint, FullToFullPoint } from '../../utils/calculations';
import {
  formatDisplayDate,
  formatIDR,
  formatKmPerLiter,
  formatLitersPerKm,
} from '../../utils/format';

type TrendMetric = 'kmL' | 'Lkm' | 'price';

interface FuelTrendChartProps {
  points: FullToFullPoint[];
  pricePoints?: FuelPricePoint[];
  maxPoints?: number;
}

export function FuelTrendChart({
  points: rawPoints,
  pricePoints: rawPricePoints,
  maxPoints = 18,
}: FuelTrendChartProps) {
  const [metric, setMetric] = useState<TrendMetric>('kmL');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const effPoints = rawPoints.slice(-maxPoints);
  const priceSeries: FuelPricePoint[] = (
    rawPricePoints ??
    rawPoints.map((p) => ({
      id: p.id,
      date: p.date,
      fuelType: p.fuelType,
      pricePerLiter: p.pricePerLiter,
      liters: p.liters,
      totalCost: p.totalCost,
    }))
  ).slice(-maxPoints);

  const isPriceMode = metric === 'price';
  const count = isPriceMode ? priceSeries.length : effPoints.length;

  const metricSwitcher = (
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
          onClick={() => {
            setMetric(m.id);
            setSelectedIdx(null);
          }}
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
  );

  if (count === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Fuel Consumption & Price Trend
          </p>
          {priceSeries.length > 0 && metricSwitcher}
        </div>
        <p className="text-xs text-slate-400 text-center py-3">
          {isPriceMode
            ? 'Log a refuel to view fuel price history.'
            : 'Log at least one refuel with distance driven to view fuel efficiency trends.'}
        </p>
      </div>
    );
  }

  const values = isPriceMode
    ? priceSeries.map((p) => p.pricePerLiter)
    : effPoints.map((p) => (metric === 'kmL' ? p.kmPerLiter : p.litersPerKm));
  const ids = isPriceMode ? priceSeries.map((p) => p.id) : effPoints.map((p) => p.id);
  const dates = isPriceMode ? priceSeries.map((p) => p.date) : effPoints.map((p) => p.date);

  const avgVal = values.reduce((s, v) => s + v, 0) / values.length;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const minPad = metric === 'kmL' ? 1 : metric === 'Lkm' ? 0.005 : 500;
  const pad = Math.max((maxVal - minVal) * 0.25, minPad);
  const yMin = Math.max(0, minVal - pad);
  const yMax = maxVal + pad;

  const width = 340;
  const height = 166;
  const padL = isPriceMode ? 44 : 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toY = (val: number) => {
    const ratio = (val - yMin) / (yMax - yMin || 1);
    return padT + plotH - ratio * plotH;
  };

  const coords = values.map((v, i) => {
    const x = count === 1 ? padL + plotW / 2 : padL + (i / (count - 1)) * plotW;
    return { x, y: toY(v) };
  });

  const avgY = toY(avgVal);
  const strokeColor = isPriceMode ? '#0ea5e9' : '#10b981';

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x},${padT + plotH} L ${coords
          .map((c) => `${c.x},${c.y}`)
          .join(' L ')} L ${coords[coords.length - 1].x},${padT + plotH} Z`
      : '';

  const activeIdx = selectedIdx !== null && selectedIdx < count ? selectedIdx : count - 1;
  const activeEffPoint = !isPriceMode ? effPoints[activeIdx] : null;
  const activePricePoint = isPriceMode ? priceSeries[activeIdx] : null;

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
            {isPriceMode ? 'Fuel Price Trend' : 'Fuel Efficiency Trend'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isPriceMode
              ? `Last ${count} ${count === 1 ? 'refuel' : 'refuels'} (all fills) • Tap point`
              : `Last ${count} full-tank ${count === 1 ? 'cycle' : 'cycles'} • Tap point`}
          </p>
        </div>
        {metricSwitcher}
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
        {count > 1 && (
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
            <g key={ids[idx]}>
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
              <circle
                cx={c.x}
                cy={c.y}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => setSelectedIdx(idx)}
              />
              {(idx === 0 || idx === count - 1 || isActive) && (
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-400 text-[9px]"
                >
                  {dates[idx].slice(5, 10)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Selected point details bar */}
      {activePricePoint ? (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 truncate">
              {formatDisplayDate(activePricePoint.date)} • {activePricePoint.fuelType}
            </span>
            <span className="font-bold text-sky-600 dark:text-sky-400 shrink-0">
              {formatIDR(activePricePoint.pricePerLiter)}/L
            </span>
          </div>
          <div className="text-[11px] text-slate-400">
            {activePricePoint.liters} L • {formatIDR(activePricePoint.totalCost)} paid
          </div>
        </div>
      ) : activeEffPoint ? (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 truncate">
              {formatDisplayDate(activeEffPoint.date)} • {activeEffPoint.fuelType}
            </span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              {formatKmPerLiter(activeEffPoint.kmPerLiter)} •{' '}
              {formatLitersPerKm(activeEffPoint.litersPerKm)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              {activeEffPoint.distanceDriven.toLocaleString('id-ID')} km • {activeEffPoint.liters}{' '}
              L • {formatIDR(activeEffPoint.pricePerLiter)}/L
            </span>
            {activeEffPoint.aggregatedCount > 1 && (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                {activeEffPoint.aggregatedCount} fills combined
              </span>
            )}
            {activeEffPoint.isEstimate && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                Partial estimate
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
