import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Building, Language, Unit } from '../types/erp';
import { tr } from '../i18n/translations';

interface OccupancyByBuildingChartProps {
  buildings: Building[];
  units: Unit[];
  lang: Language;
}

interface BuildingOccupancyDatum {
  id: string;
  code: string;
  name: string;
  occupied: number;
  vacant: number;
  other: number;
  total: number;
  rate: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: BuildingOccupancyDatum }>;
  lang: Language;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function OccupancyTooltip({ active, payload, lang }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const occPct = row.total > 0 ? Math.round((row.occupied / row.total) * 100) : 0;
  const vacPct = row.total > 0 ? Math.round((row.vacant / row.total) * 100) : 0;
  const othPct = row.total > 0 ? Math.max(0, 100 - occPct - vacPct) : 0;

  return (
    <div className="occupancy-tooltip-in min-w-[210px] rounded-xl border border-slate-200/90 bg-white/95 px-3.5 py-3 text-xs shadow-xl backdrop-blur-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-900">{row.name}</div>
          <div className="text-[11px] text-slate-500">{row.code}</div>
        </div>
        <span className="shrink-0 rounded-md bg-[#0F2342]/5 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F2342] tabular-nums">
          {row.rate}%
        </span>
      </div>

      <div className="my-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        {row.occupied > 0 && (
          <div
            className="h-full bg-[#0F766E]"
            style={{ width: `${(row.occupied / row.total) * 100}%` }}
          />
        )}
        {row.vacant > 0 && (
          <div
            className="h-full bg-[#D97706]"
            style={{ width: `${(row.vacant / row.total) * 100}%` }}
          />
        )}
        {row.other > 0 && (
          <div
            className="h-full bg-[#94A3B8]"
            style={{ width: `${(row.other / row.total) * 100}%` }}
          />
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0F766E]" />
            {tr(lang, 'occupiedUnits')}
          </span>
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {row.occupied} <span className="font-normal text-slate-400">({occPct}%)</span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#D97706]" />
            {tr(lang, 'vacantUnits')}
          </span>
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {row.vacant} <span className="font-normal text-slate-400">({vacPct}%)</span>
          </span>
        </div>
        {row.other > 0 && (
          <div className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#94A3B8]" />
              {tr(lang, 'otherUnits')}
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {row.other} <span className="font-normal text-slate-400">({othPct}%)</span>
            </span>
          </div>
        )}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-6 border-t border-slate-100 pt-2">
        <span className="text-slate-500">{tr(lang, 'occupancyRate')}</span>
        <span className="font-mono font-semibold text-[#0F2342] tabular-nums">
          {row.occupied}/{row.total} units
        </span>
      </div>
    </div>
  );
}

export function OccupancyByBuildingChart({
  buildings,
  units,
  lang,
}: OccupancyByBuildingChartProps) {
  const [mode, setMode] = useState<'grouped' | 'stacked'>('grouped');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [barsReady, setBarsReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) {
      setBarsReady(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => setBarsReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, [reducedMotion]);

  const data: BuildingOccupancyDatum[] = buildings.map((b) => {
    const bUnits = units.filter((u) => u.buildingId === b.id);
    const occupied = bUnits.filter((u) => u.status === 'Occupied').length;
    const vacant = bUnits.filter((u) => u.status === 'Available').length;
    const other = Math.max(0, bUnits.length - occupied - vacant);
    const total = bUnits.length;
    const rate = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return {
      id: b.id,
      code: b.code,
      name: b.name,
      occupied,
      vacant,
      other,
      total,
      rate,
    };
  });

  const hasOther = data.some((d) => d.other > 0);
  const totalUnits = data.reduce((acc, d) => acc + d.total, 0);
  const totalOccupied = data.reduce((acc, d) => acc + d.occupied, 0);
  const totalVacant = data.reduce((acc, d) => acc + d.vacant, 0);
  const totalOther = data.reduce((acc, d) => acc + d.other, 0);
  const overallRate = totalUnits > 0 ? Math.round((totalOccupied / totalUnits) * 100) : 0;

  return (
    <section className="occupancy-card-enter rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {tr(lang, 'occupancyByBuilding')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {tr(lang, 'occupancyRate')}: <span className="font-semibold text-slate-800">{overallRate}%</span> · {totalOccupied} {tr(lang, 'occupiedUnits').toLowerCase()} · {totalVacant} {tr(lang, 'vacantUnits').toLowerCase()}
            {totalOther > 0 ? ` · ${totalOther} ${tr(lang, 'otherUnits').toLowerCase()}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0F766E]" />
              {tr(lang, 'occupiedUnits')}
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#D97706]" />
              {tr(lang, 'vacantUnits')}
            </span>
            {hasOther && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#94A3B8]" />
                {tr(lang, 'otherUnits')}
              </span>
            )}
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('grouped')}
              className={`rounded-md px-2.5 py-1 transition-all duration-200 whitespace-nowrap ${
                mode === 'grouped'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tr(lang, 'groupedView')}
            </button>
            <button
              type="button"
              onClick={() => setMode('stacked')}
              className={`rounded-md px-2.5 py-1 transition-all duration-200 whitespace-nowrap ${
                mode === 'stacked'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tr(lang, 'stackedView')}
            </button>
          </div>
        </div>
      </div>

      {data.length === 0 || totalUnits === 0 ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
          {tr(lang, 'noOccupancyData')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-64 w-full min-w-0 lg:col-span-8">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                key={mode}
                data={data}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                barCategoryGap={mode === 'grouped' ? '26%' : '36%'}
                onMouseMove={(state) => {
                  const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  if (idx >= 0 && data[idx]) {
                    setHoveredId(data[idx].id);
                  }
                }}
                onMouseLeave={() => setHoveredId(null)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  tickFormatter={(val: string) =>
                    val.length > 20 ? `${val.slice(0, 18)}…` : val
                  }
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 35, 66, 0.045)', radius: 6 }}
                  content={<OccupancyTooltip lang={lang} />}
                  wrapperStyle={{
                    outline: 'none',
                    pointerEvents: 'none',
                    zIndex: 30,
                    transition: reducedMotion
                      ? 'none'
                      : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
                <Bar
                  dataKey="occupied"
                  name={tr(lang, 'occupiedUnits')}
                  stackId={mode === 'stacked' ? 'units' : undefined}
                  fill="#0F766E"
                  radius={mode === 'stacked' ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={!reducedMotion}
                  animationBegin={40}
                  animationDuration={650}
                  animationEasing="ease-out"
                >
                  {data.map((entry) => (
                    <Cell
                      key={`occ-${entry.id}`}
                      fill="#0F766E"
                      fillOpacity={!hoveredId || hoveredId === entry.id ? 1 : 0.38}
                      style={{ transition: 'fill-opacity 180ms ease' }}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="vacant"
                  name={tr(lang, 'vacantUnits')}
                  stackId={mode === 'stacked' ? 'units' : undefined}
                  fill="#D97706"
                  radius={
                    mode === 'stacked'
                      ? hasOther
                        ? [0, 0, 0, 0]
                        : [4, 4, 0, 0]
                      : [4, 4, 0, 0]
                  }
                  maxBarSize={44}
                  isAnimationActive={!reducedMotion}
                  animationBegin={140}
                  animationDuration={650}
                  animationEasing="ease-out"
                >
                  {data.map((entry) => (
                    <Cell
                      key={`vac-${entry.id}`}
                      fill="#D97706"
                      fillOpacity={!hoveredId || hoveredId === entry.id ? 1 : 0.38}
                      style={{ transition: 'fill-opacity 180ms ease' }}
                    />
                  ))}
                </Bar>
                {hasOther && (
                  <Bar
                    dataKey="other"
                    name={tr(lang, 'otherUnits')}
                    stackId={mode === 'stacked' ? 'units' : undefined}
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                    isAnimationActive={!reducedMotion}
                    animationBegin={240}
                    animationDuration={650}
                    animationEasing="ease-out"
                  >
                    {data.map((entry) => (
                      <Cell
                        key={`oth-${entry.id}`}
                        fill="#94A3B8"
                        fillOpacity={!hoveredId || hoveredId === entry.id ? 1 : 0.38}
                        style={{ transition: 'fill-opacity 180ms ease' }}
                      />
                    ))}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-col justify-center gap-2 border-t border-slate-100 pt-4 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            {data.map((row, idx) => {
              const occPct = row.total > 0 ? (row.occupied / row.total) * 100 : 0;
              const vacPct = row.total > 0 ? (row.vacant / row.total) * 100 : 0;
              const othPct = row.total > 0 ? (row.other / row.total) * 100 : 0;
              const isHighlighted = hoveredId === row.id;
              const isDimmed = hoveredId !== null && hoveredId !== row.id;
              const barTransition = reducedMotion
                ? 'none'
                : `width 700ms cubic-bezier(0.16, 1, 0.3, 1) ${100 + idx * 70}ms`;

              return (
                <div
                  key={row.id}
                  onMouseEnter={() => setHoveredId(row.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  style={reducedMotion ? undefined : { animationDelay: `${80 + idx * 60}ms` }}
                  className={`occupancy-row-enter space-y-1.5 rounded-lg px-2.5 py-2 transition-all duration-200 ${
                    isHighlighted
                      ? 'bg-slate-50 ring-1 ring-slate-200'
                      : isDimmed
                        ? 'opacity-55'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-900" title={row.name}>
                      {row.name}
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-[#0F2342] tabular-nums">
                      {row.rate}%
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    {occPct > 0 && (
                      <div
                        className="h-full bg-[#0F766E]"
                        style={{
                          width: barsReady ? `${occPct}%` : '0%',
                          transition: barTransition,
                        }}
                      />
                    )}
                    {vacPct > 0 && (
                      <div
                        className="h-full bg-[#D97706]"
                        style={{
                          width: barsReady ? `${vacPct}%` : '0%',
                          transition: barTransition,
                        }}
                      />
                    )}
                    {othPct > 0 && (
                      <div
                        className="h-full bg-[#94A3B8]"
                        style={{
                          width: barsReady ? `${othPct}%` : '0%',
                          transition: barTransition,
                        }}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {row.occupied} {tr(lang, 'occupiedUnits').toLowerCase()} · {row.vacant} {tr(lang, 'vacantUnits').toLowerCase()}
                      {row.other > 0 ? ` · ${row.other} ${tr(lang, 'otherUnits').toLowerCase()}` : ''}
                    </span>
                    <span className="font-mono">{row.total} total</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
