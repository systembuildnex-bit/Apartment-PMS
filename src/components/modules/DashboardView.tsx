import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowRight, Download, FileSpreadsheet, Plus } from 'lucide-react';
import { ErpDatabase, Language, NavSection, UserRole } from '../../types/erp';
import { currentMonthKey, formatBDT, formatDate, formatMonthLabel } from '../../utils/format';
import { tr } from '../../i18n/translations';
import { OccupancyByBuildingChart } from '../OccupancyByBuildingChart';

interface DashboardViewProps {
  db: ErpDatabase;
  lang: Language;
  role: UserRole;
  selectedBuildingId: string;
  onNavigate: (section: NavSection) => void;
  onExportExcel: () => void;
}

const OCCUPANCY_COLORS = ['#0F766E', '#0F2342', '#D97706', '#94A3B8', '#CBD5E1'];

interface OccupancyDonutTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: { name: string; value: number; color: string; pct: number };
  }>;
  totalUnits: number;
}

function OccupancyDonutTooltip({ active, payload, totalUnits }: OccupancyDonutTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="occupancy-tooltip-in rounded-xl border border-slate-200/90 bg-white/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur-sm">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
        <span>{item.name}</span>
      </div>
      <div className="mt-1.5 flex items-baseline justify-between gap-5 font-mono tabular-nums">
        <span className="font-semibold text-slate-900">{item.value} units</span>
        <span className="text-[11px] font-semibold text-[#0F2342]">
          {totalUnits > 0 ? `${item.pct}%` : '0%'}
        </span>
      </div>
    </div>
  );
}

export function DashboardView({
  db,
  lang,
  role,
  selectedBuildingId,
  onNavigate,
  onExportExcel,
}: DashboardViewProps) {
  const [activeSliceIdx, setActiveSliceIdx] = useState<number | null>(null);
  const sym = db.settings.currencySymbol;
  const activeMonth = currentMonthKey();

  const bFilter = (id: string) => selectedBuildingId === 'ALL' || id === selectedBuildingId;

  const buildings = db.buildings.filter((b) => !b.archived && bFilter(b.id));
  const units = db.units.filter((u) => bFilter(u.buildingId));
  const tenants = db.tenants.filter((t) => t.active && bFilter(t.buildingId));
  const monthInvoices = db.invoices.filter((i) => bFilter(i.buildingId) && i.month === activeMonth);
  const allInvoices = db.invoices.filter((i) => bFilter(i.buildingId));
  const monthExpenses = db.expenses.filter(
    (e) => bFilter(e.buildingId) && e.date.startsWith(activeMonth) && e.approvalStatus === 'Approved'
  );
  const monthSalaries = db.salaries.filter((s) => bFilter(s.buildingId) && s.month === activeMonth);
  const monthUtilities = db.utilities.filter((u) => bFilter(u.buildingId) && u.month === activeMonth);

  const occupiedCount = units.filter((u) => u.status === 'Occupied').length;
  const vacantCount = units.filter((u) => u.status === 'Available').length;
  const totalFloors = buildings.reduce((acc, b) => acc + b.floors, 0);

  const expectedRent = monthInvoices.reduce((acc, i) => acc + i.totalAmount, 0);
  const collectedRent = monthInvoices.reduce((acc, i) => acc + i.paidAmount, 0);
  const totalDues = allInvoices.reduce((acc, i) => acc + Math.max(0, i.totalAmount - i.paidAmount), 0);
  const collectionRate = expectedRent > 0 ? Math.round((collectedRent / expectedRent) * 100) : 0;

  const salaryTotal = monthSalaries.reduce((acc, s) => acc + s.netPayable, 0);
  const utilityTotal = monthUtilities.reduce((acc, u) => acc + u.amount, 0);
  const otherExpenseTotal = monthExpenses.reduce((acc, e) => acc + e.amount, 0);
  const totalOperatingExpenses = salaryTotal + utilityTotal + otherExpenseTotal;
  const netOperatingIncome = collectedRent - totalOperatingExpenses;

  // Build monthly trend from invoices
  const monthKeys = Array.from(new Set(allInvoices.map((i) => i.month))).sort();
  if (!monthKeys.length) monthKeys.push(activeMonth);
  const monthlySeries = monthKeys.map((m) => {
    const invs = allInvoices.filter((i) => i.month === m);
    const exp =
      db.expenses.filter((e) => bFilter(e.buildingId) && e.date.startsWith(m) && e.approvalStatus === 'Approved').reduce((a, b) => a + b.amount, 0) +
      db.salaries.filter((s) => bFilter(s.buildingId) && s.month === m).reduce((a, b) => a + b.netPayable, 0) +
      db.utilities.filter((u) => bFilter(u.buildingId) && u.month === m).reduce((a, b) => a + b.amount, 0);
    const billed = invs.reduce((a, b) => a + b.totalAmount, 0);
    const paid = invs.reduce((a, b) => a + b.paidAmount, 0);
    return {
      month: formatMonthLabel(m),
      Collected: paid,
      Billed: billed,
      Expenses: exp,
      Dues: Math.max(0, billed - paid),
    };
  });

  const buildingSeries = buildings.map((b) => {
    const invs = allInvoices.filter((i) => i.buildingId === b.id && i.month === activeMonth);
    const exp =
      db.expenses.filter((e) => e.buildingId === b.id && e.date.startsWith(activeMonth) && e.approvalStatus === 'Approved').reduce((a, x) => a + x.amount, 0) +
      db.salaries.filter((s) => s.buildingId === b.id && s.month === activeMonth).reduce((a, x) => a + x.netPayable, 0) +
      db.utilities.filter((u) => u.buildingId === b.id && u.month === activeMonth).reduce((a, x) => a + x.amount, 0);
    return {
      name: b.code,
      fullName: b.name,
      Income: invs.reduce((a, x) => a + x.paidAmount, 0),
      Expenses: exp,
    };
  });

  const occupancySeries = [
    { name: 'Occupied', value: units.filter((u) => u.status === 'Occupied').length },
    { name: 'Available', value: units.filter((u) => u.status === 'Available').length },
    { name: 'Reserved', value: units.filter((u) => u.status === 'Reserved').length },
    { name: 'Maintenance', value: units.filter((u) => u.status === 'Under Maintenance').length },
    { name: 'Inactive', value: units.filter((u) => u.status === 'Inactive').length },
  ]
    .filter((d) => d.value > 0)
    .map((d, idx) => ({
      ...d,
      color: OCCUPANCY_COLORS[idx % OCCUPANCY_COLORS.length],
      pct: units.length > 0 ? Math.round((d.value / units.length) * 100) : 0,
    }));

  const pendingApprovals = db.expenses.filter((e) => bFilter(e.buildingId) && e.approvalStatus === 'Pending').length;
  const openTickets = db.maintenance.filter((m) => bFilter(m.buildingId) && m.status !== 'Closed' && m.status !== 'Resolved').length;

  return (
    <div className="space-y-6">
      {/* Action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          {formatMonthLabel(activeMonth)} · {buildings.length} {tr(lang, 'totalBuildings')} · {totalFloors} Floors · {tenants.length} {tr(lang, 'registeredTenants')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role !== 'caretaker' && (
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" /> Record Payment
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('sheets_backup')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" /> {tr(lang, 'syncNow')}
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> {tr(lang, 'exportExcel')}
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">{tr(lang, 'rentCollected')} ({formatMonthLabel(activeMonth)})</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatBDT(collectedRent, sym)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            of {formatBDT(expectedRent, sym)} billed · <span className="font-medium text-teal-700">{collectionRate}% collected</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">{tr(lang, 'outstandingDues')}</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-red-700 tabular-nums">
            {formatBDT(totalDues, sym)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {allInvoices.filter((i) => i.totalAmount > i.paidAmount).length} open invoices across portfolio
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">{tr(lang, 'netOperatingIncome')}</div>
          <div className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${netOperatingIncome >= 0 ? 'text-[#0F2342]' : 'text-red-700'}`}>
            {formatBDT(netOperatingIncome, sym)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Expenses {formatBDT(totalOperatingExpenses, sym)} (Salary {formatBDT(salaryTotal, sym)} · Utility {formatBDT(utilityTotal, sym)})
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">{tr(lang, 'totalUnits')} &amp; Occupancy</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {occupiedCount} / {units.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {vacantCount} available · {openTickets} open tickets · {pendingApprovals} pending approvals
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{tr(lang, 'monthlyIncomeExpense')}</h2>
            <span className="text-xs text-slate-500">BDT ({sym})</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(value) => formatBDT(Number(value ?? 0), sym)} />
                <Bar dataKey="Billed" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Collected" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#0F2342" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="occupancy-card-enter xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{tr(lang, 'occupancyBreakdown')}</h2>
            <span className="text-xs text-slate-500 tabular-nums">{units.length} units</span>
          </div>
          <div className="relative h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={occupancySeries}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={82}
                  paddingAngle={2.5}
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={true}
                  animationBegin={80}
                  animationDuration={720}
                  animationEasing="ease-out"
                  onMouseEnter={(_, idx) => setActiveSliceIdx(idx)}
                  onMouseLeave={() => setActiveSliceIdx(null)}
                >
                  {occupancySeries.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      fillOpacity={activeSliceIdx === null || activeSliceIdx === idx ? 1 : 0.35}
                      stroke={activeSliceIdx === idx ? '#FFFFFF' : 'transparent'}
                      strokeWidth={activeSliceIdx === idx ? 2 : 0}
                      style={{ transition: 'fill-opacity 180ms ease, transform 180ms ease', cursor: 'pointer' }}
                    />
                  ))}
                </Pie>
                <Tooltip
                  content={<OccupancyDonutTooltip totalUnits={units.length} />}
                  wrapperStyle={{
                    outline: 'none',
                    pointerEvents: 'none',
                    zIndex: 30,
                    transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-semibold tracking-tight text-slate-900 tabular-nums transition-all duration-150">
                {activeSliceIdx !== null && occupancySeries[activeSliceIdx]
                  ? `${occupancySeries[activeSliceIdx].pct}%`
                  : units.length}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {activeSliceIdx !== null && occupancySeries[activeSliceIdx]
                  ? occupancySeries[activeSliceIdx].name
                  : 'Total units'}
              </span>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
            {occupancySeries.map((item, idx) => {
              const isHighlighted = activeSliceIdx === idx;
              const isDimmed = activeSliceIdx !== null && activeSliceIdx !== idx;
              return (
                <div
                  key={item.name}
                  onMouseEnter={() => setActiveSliceIdx(idx)}
                  onMouseLeave={() => setActiveSliceIdx(null)}
                  className={`flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 transition-all duration-150 ${
                    isHighlighted
                      ? 'bg-slate-50 ring-1 ring-slate-200'
                      : isDimmed
                        ? 'opacity-50'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {item.value}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Building-by-Building Occupancy Comparison */}
      <OccupancyByBuildingChart buildings={buildings} units={units} lang={lang} />

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">{tr(lang, 'buildingPerformance')}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={buildingSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(value) => formatBDT(Number(value ?? 0), sym)} />
                <Bar dataKey="Income" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">{tr(lang, 'duesTrend')}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(value) => formatBDT(Number(value ?? 0), sym)} />
                <Area type="monotone" dataKey="Dues" stroke="#D97706" fill="#FEF3C7" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Payments & Quick Links */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Recent Rent Payments</h2>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 text-left font-medium">Receipt</th>
                  <th className="px-5 py-2.5 text-left font-medium">Tenant</th>
                  <th className="px-5 py-2.5 text-left font-medium">Method</th>
                  <th className="px-5 py-2.5 text-left font-medium">Date</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.payments
                  .filter((p) => bFilter(p.buildingId))
                  .slice(0, 6)
                  .map((p) => {
                    const t = db.tenants.find((x) => x.id === p.tenantId);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900">{p.receiptNumber}</td>
                        <td className="px-5 py-3 text-slate-700">{t?.fullNameEn || '—'}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{p.method}</td>
                        <td className="px-5 py-3 text-xs text-slate-500 tabular-nums">
                          {formatDate(p.paymentDate, db.settings.dateFormat)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium text-teal-700 tabular-nums">
                          {formatBDT(p.amount, sym)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Action Queue</h2>
          <div className="divide-y divide-slate-100 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('dues')}
              className="flex w-full items-center justify-between py-3 text-left hover:text-teal-700"
            >
              <span className="text-slate-700">Overdue &amp; Unpaid Invoices</span>
              <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">
                {allInvoices.filter((i) => i.status === 'Overdue' || i.status === 'Unpaid' || i.status === 'Partial').length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="flex w-full items-center justify-between py-3 text-left hover:text-teal-700"
            >
              <span className="text-slate-700">Expenses Pending Approval</span>
              <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">{pendingApprovals}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('maintenance')}
              className="flex w-full items-center justify-between py-3 text-left hover:text-teal-700"
            >
              <span className="text-slate-700">Open Maintenance Tickets</span>
              <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">{openTickets}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tenants')}
              className="flex w-full items-center justify-between py-3 text-left hover:text-teal-700"
            >
              <span className="text-slate-700">Pending BD Police Verification</span>
              <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
                {tenants.filter((t) => !t.policeFormVerified).length}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
