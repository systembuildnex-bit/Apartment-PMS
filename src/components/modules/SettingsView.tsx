import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { ErpDatabase, SystemSettings } from '../../types/erp';

interface SettingsViewProps {
  db: ErpDatabase;
  onSaveSettings: (settings: SystemSettings) => void;
  onResetDemoData: () => void;
}

export function SettingsView({ db, onSaveSettings, onResetDemoData }: SettingsViewProps) {
  const [form, setForm] = useState<SystemSettings>(db.settings);

  return (
    <div className="space-y-6">
      <form
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          onSaveSettings(form);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Property Management &amp; System Configuration</h2>
            <p className="text-xs text-slate-500">Applies to money receipts, BD police forms, invoices, and email templates.</p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Company / Property Name</span>
            <input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Owner Full Name</span>
            <input
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Owner Email</span>
            <input
              type="email"
              value={form.ownerEmail}
              onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Owner Phone</span>
            <input
              value={form.ownerPhone}
              onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-700">Registered Office Address</span>
            <input
              value={form.ownerAddress}
              onChange={(e) => setForm({ ...form, ownerAddress: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Currency Symbol</span>
            <input
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Date Format</span>
            <select
              value={form.dateFormat}
              onChange={(e) => setForm({ ...form, dateFormat: e.target.value as SystemSettings['dateFormat'] })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="DD-MM-YYYY">DD-MM-YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Financial Year</span>
            <input
              value={form.financialYear}
              onChange={(e) => setForm({ ...form, financialYear: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Invoice Prefix</span>
            <input
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Receipt Prefix</span>
            <input
              value={form.receiptPrefix}
              onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Rent Due Day of Month</span>
            <input
              type="number"
              min={1}
              max={28}
              value={form.rentDueDay}
              onChange={(e) => setForm({ ...form, rentDueDay: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Late Fee (%)</span>
            <input
              type="number"
              step="0.5"
              min={0}
              value={form.lateFeePercent}
              onChange={(e) => setForm({ ...form, lateFeePercent: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-700">WhatsApp Business Phone Number ID (Optional Cloud API)</span>
            <input
              value={form.whatsappPhoneId}
              onChange={(e) => setForm({ ...form, whatsappPhoneId: e.target.value })}
              placeholder="Leave blank to use direct WhatsApp click-to-chat links"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700">
            <input
              type="checkbox"
              checked={form.twoFactorEnabled}
              onChange={(e) => setForm({ ...form, twoFactorEnabled: e.target.checked })}
              className="rounded border-slate-300"
            />
            Require Google 2-Step Verification policy reminder
          </label>
          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-medium text-red-700 hover:bg-red-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Sample Data
          </button>
        </div>
      </form>

      {/* Audit Log */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
          Security &amp; Activity Audit Log ({db.auditLogs.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Timestamp</th>
                <th className="px-4 py-2.5 text-left font-medium">User / Role</th>
                <th className="px-4 py-2.5 text-left font-medium">Module</th>
                <th className="px-4 py-2.5 text-left font-medium">Action</th>
                <th className="px-4 py-2.5 text-left font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.auditLogs.slice(0, 25).map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800">
                    {log.actor} <span className="text-slate-400">({log.role})</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{log.module}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{log.action}</td>
                  <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
