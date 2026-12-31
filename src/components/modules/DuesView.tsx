import { useState } from 'react';
import { Calculator, Download, Mail, MessageCircle } from 'lucide-react';
import { ErpDatabase, RentInvoice } from '../../types/erp';
import { exportCsvTable } from '../../services/exporters';
import { buildWhatsAppLink, currentMonthKey, formatBDT, formatDate, formatMonthLabel } from '../../utils/format';

interface DuesViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  waConfigured: boolean;
  onApplyLateFee: (invoiceId: string) => void;
  onSendReminderEmail: (invoice: RentInvoice) => void;
  onBulkSendReminders: (invoices: RentInvoice[]) => void;
  onSendReminderWhatsApp: (invoice: RentInvoice) => void;
  onBulkSendWhatsAppReminders: (invoices: RentInvoice[]) => void;
}

export function DuesView({
  db,
  selectedBuildingId,
  waConfigured,
  onApplyLateFee,
  onSendReminderEmail,
  onBulkSendReminders,
  onSendReminderWhatsApp,
  onBulkSendWhatsAppReminders,
}: DuesViewProps) {
  const [filterMode, setFilterMode] = useState<'ALL' | 'CURRENT' | 'PREVIOUS' | 'OVERDUE'>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const sym = db.settings.currencySymbol;
  const activeMonth = currentMonthKey();

  const bFilter = (id: string) => selectedBuildingId === 'ALL' || id === selectedBuildingId;

  const openInvoices = db.invoices
    .filter((i) => bFilter(i.buildingId) && i.totalAmount > i.paidAmount)
    .filter((i) => {
      if (filterMode === 'CURRENT') return i.month === activeMonth;
      if (filterMode === 'PREVIOUS') return i.month < activeMonth;
      if (filterMode === 'OVERDUE') return i.status === 'Overdue';
      return true;
    });

  const allOpen = db.invoices.filter((i) => bFilter(i.buildingId) && i.totalAmount > i.paidAmount);
  const currentDue = allOpen
    .filter((i) => i.month === activeMonth)
    .reduce((a, i) => a + (i.totalAmount - i.paidAmount), 0);
  const previousDue = allOpen
    .filter((i) => i.month < activeMonth)
    .reduce((a, i) => a + (i.totalAmount - i.paidAmount), 0);
  const totalDue = currentDue + previousDue;

  const monthBilled = db.invoices
    .filter((i) => bFilter(i.buildingId) && i.month === activeMonth)
    .reduce((a, i) => a + i.totalAmount, 0);
  const monthPaid = db.invoices
    .filter((i) => bFilter(i.buildingId) && i.month === activeMonth)
    .reduce((a, i) => a + i.paidAmount, 0);
  const efficiency = monthBilled > 0 ? Math.round((monthPaid / monthBilled) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Outstanding Dues</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-red-700 tabular-nums">{formatBDT(totalDue, sym)}</div>
          <div className="mt-1 text-xs text-slate-500">{allOpen.length} open invoices</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Current Month Unpaid</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{formatBDT(currentDue, sym)}</div>
          <div className="mt-1 text-xs text-slate-500">{formatMonthLabel(activeMonth)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Previous Months Due</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">{formatBDT(previousDue, sym)}</div>
          <div className="mt-1 text-xs text-slate-500">Carried forward balance</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Collection Efficiency</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-teal-700 tabular-nums">{efficiency}%</div>
          <div className="mt-1 text-xs text-slate-500">Late fee rule: {db.settings.lateFeePercent}%</div>
        </div>
      </div>

      {/* Building-wise summary */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900">
          Building-Wise Outstanding Summary
        </div>
        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {db.buildings
            .filter((b) => !b.archived && bFilter(b.id))
            .map((b) => {
              const due = db.invoices
                .filter((i) => i.buildingId === b.id)
                .reduce((a, i) => a + Math.max(0, i.totalAmount - i.paidAmount), 0);
              const count = db.invoices.filter((i) => i.buildingId === b.id && i.totalAmount > i.paidAmount).length;
              return (
                <div key={b.id} className="p-5">
                  <div className="text-xs font-medium text-slate-500">{b.code}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{b.name}</div>
                  <div className="mt-2 font-mono text-lg font-semibold text-red-700 tabular-nums">
                    {formatBDT(due, sym)}
                  </div>
                  <div className="text-xs text-slate-500">{count} open invoices</div>
                </div>
              );
            })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
          {[
            ['ALL', 'All Open'],
            ['CURRENT', 'Current Month'],
            ['PREVIOUS', 'Previous Months'],
            ['OVERDUE', 'Overdue'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterMode(k as typeof filterMode)}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                filterMode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  onBulkSendReminders(openInvoices.filter((i) => selectedIds.includes(i.id)));
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
              >
                <Mail className="h-3.5 w-3.5" /> Email {selectedIds.length} Reminder(s)
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkSendWhatsAppReminders(openInvoices.filter((i) => selectedIds.includes(i.id)));
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp {selectedIds.length} Reminder(s)
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => exportCsvTable(openInvoices, 'outstanding_dues')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export Dues CSV
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="w-9 px-3 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={openInvoices.length > 0 && selectedIds.length === openInvoices.length}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.length === openInvoices.length ? [] : openInvoices.map((i) => i.id)
                      )
                    }
                    aria-label="Select all open invoices"
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="px-4 py-3 text-left font-medium">Invoice</th>
                <th className="px-4 py-3 text-left font-medium">Tenant / Flat</th>
                <th className="px-4 py-3 text-left font-medium">Due Date</th>
                <th className="px-4 py-3 text-right font-medium">Late Fee</th>
                <th className="px-4 py-3 text-right font-medium">Balance Due</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Follow-up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {openInvoices.map((inv) => {
                const t = db.tenants.find((x) => x.id === inv.tenantId);
                const u = db.units.find((x) => x.id === inv.unitId);
                const b = db.buildings.find((x) => x.id === inv.buildingId);
                const bal = Math.max(0, inv.totalAmount - inv.paidAmount);
                const waText = `Payment Reminder — ${db.settings.companyName}\nInvoice: ${inv.invoiceNumber} (${formatMonthLabel(inv.month)})\nOutstanding Balance: ${formatBDT(bal, sym)}\nDue Date: ${formatDate(inv.dueDate, db.settings.dateFormat)}\nPlease clear at your earliest convenience.`;
                return (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(inv.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(inv.id) ? prev.filter((x) => x !== inv.id) : [...prev, inv.id]
                          )
                        }
                        aria-label={`Select invoice ${inv.invoiceNumber}`}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{t?.fullNameEn || '—'}</div>
                      <div className="text-[11px] text-slate-500">{b?.name} · Unit {u?.unitNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      {formatDate(inv.dueDate, db.settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-amber-700 tabular-nums">
                      {formatBDT(inv.lateFee, sym)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-red-700 tabular-nums">
                      {formatBDT(bal, sym)}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${inv.status === 'Overdue' ? 'text-red-700' : 'text-amber-700'}`}>
                      {inv.status}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onApplyLateFee(inv.id)}
                          title={`Apply ${db.settings.lateFeePercent}% late fee`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Calculator className="h-3.5 w-3.5" /> Fee
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendReminderEmail(inv)}
                          title="Send due reminder via Gmail"
                          className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </button>
                        {t?.phone &&
                          (waConfigured ? (
                            <button
                              type="button"
                              onClick={() => onSendReminderWhatsApp(inv)}
                              title="Send instant WhatsApp Cloud API reminder"
                              className="rounded-md border border-teal-200 bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <a
                              href={buildWhatsAppLink(t.phone, waText)}
                              target="_blank"
                              rel="noreferrer"
                              title="Send WhatsApp reminder (configure Cloud API in Settings for instant send)"
                              className="rounded-md border border-teal-200 bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!openInvoices.length && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    No outstanding dues match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
