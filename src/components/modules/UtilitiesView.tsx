import { useState } from 'react';
import { Check, Download, Plus, X } from 'lucide-react';
import { ErpDatabase, UtilityBill, UtilityCategory } from '../../types/erp';
import { exportCsvTable } from '../../services/exporters';
import { currentMonthKey, formatBDT, formatMonthLabel, generateId, todayISO } from '../../utils/format';

interface UtilitiesViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  onSaveUtility: (bill: UtilityBill) => void;
  onToggleUtilityPaid: (id: string) => void;
}

const CATEGORIES: UtilityCategory[] = [
  'Electricity',
  'Gas',
  'Water',
  'Internet',
  'Generator',
  'Lift',
  'Common Electricity',
  'Security',
  'Cleaning',
  'Other',
];

export function UtilitiesView({ db, selectedBuildingId, onSaveUtility, onToggleUtilityPaid }: UtilitiesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<UtilityBill>({
    id: '',
    buildingId: db.buildings[0]?.id || '',
    category: 'Electricity',
    month: currentMonthKey(),
    meterNumber: '',
    previousReading: 0,
    currentReading: 0,
    ratePerUnit: 11.5,
    amount: 0,
    allocatedToTenants: true,
    billDate: todayISO(),
    paid: false,
    vendor: 'DESCO',
  });

  const sym = db.settings.currencySymbol;
  const rows = db.utilities.filter((u) => selectedBuildingId === 'ALL' || u.buildingId === selectedBuildingId);
  const totalAmount = rows.reduce((a, r) => a + r.amount, 0);
  const unpaidAmount = rows.filter((r) => !r.paid).reduce((a, r) => a + r.amount, 0);

  const openAdd = () => {
    setForm({
      id: generateId('UTL'),
      buildingId: selectedBuildingId !== 'ALL' ? selectedBuildingId : db.buildings[0]?.id || '',
      category: 'Electricity',
      month: currentMonthKey(),
      meterNumber: '',
      previousReading: 0,
      currentReading: 0,
      ratePerUnit: 11.5,
      amount: 0,
      allocatedToTenants: true,
      billDate: todayISO(),
      paid: false,
      vendor: 'DESCO',
    });
    setModalOpen(true);
  };

  const recalc = (next: UtilityBill): UtilityBill => {
    const used = Math.max(0, next.currentReading - next.previousReading);
    return { ...next, amount: used > 0 ? Math.round(used * next.ratePerUnit) : next.amount };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600 tabular-nums">
          Total Utility Bills: <strong className="font-mono text-slate-900">{formatBDT(totalAmount, sym)}</strong> · Unpaid:{' '}
          <strong className="font-mono text-red-700">{formatBDT(unpaidAmount, sym)}</strong>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportCsvTable(rows, 'utilities')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Plus className="h-3.5 w-3.5" /> Record Utility Bill / Reading
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Category / Vendor</th>
                <th className="px-4 py-3 text-left font-medium">Building / Meter</th>
                <th className="px-4 py-3 text-left font-medium">Month</th>
                <th className="px-4 py-3 text-right font-medium">Readings (Prev → Curr)</th>
                <th className="px-4 py-3 text-right font-medium">Consumption</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((u) => {
                const b = db.buildings.find((x) => x.id === u.buildingId);
                const used = Math.max(0, u.currentReading - u.previousReading);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{u.category}</div>
                      <div className="text-[11px] text-slate-500">{u.vendor}{u.allocatedToTenants ? ' · Allocated to tenants' : ''}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{b?.name || '—'}</div>
                      <div className="font-mono text-[11px] text-slate-400">{u.meterNumber || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatMonthLabel(u.month)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {u.previousReading} → {u.currentReading}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {used} units
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatBDT(u.amount, sym)}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${u.paid ? 'text-teal-700' : 'text-amber-700'}`}>
                      {u.paid ? 'Paid' : 'Unpaid'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleUtilityPaid(u.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Check className="h-3.5 w-3.5" /> {u.paid ? 'Mark Unpaid' : 'Mark Paid'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Record Utility Bill &amp; Meter Reading</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveUtility(form);
                setModalOpen(false);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building</span>
                  <select
                    value={form.buildingId}
                    onChange={(e) => setForm({ ...form, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as UtilityCategory })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Billing Month</span>
                  <input
                    type="month"
                    value={form.month}
                    onChange={(e) => setForm({ ...form, month: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Vendor</span>
                  <input
                    value={form.vendor}
                    onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 col-span-2">
                  <span className="text-xs font-medium text-slate-700">Meter Number</span>
                  <input
                    value={form.meterNumber}
                    onChange={(e) => setForm({ ...form, meterNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Previous Reading</span>
                  <input
                    type="number"
                    value={form.previousReading}
                    onChange={(e) => setForm(recalc({ ...form, previousReading: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Current Reading</span>
                  <input
                    type="number"
                    value={form.currentReading}
                    onChange={(e) => setForm(recalc({ ...form, currentReading: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Rate / Unit (৳)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={form.ratePerUnit}
                    onChange={(e) => setForm(recalc({ ...form, ratePerUnit: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Total Amount (৳)</span>
                  <input
                    type="number"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-semibold"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={form.allocatedToTenants}
                  onChange={(e) => setForm({ ...form, allocatedToTenants: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Allocate cost across building tenants
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]">
                  Save Utility Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
