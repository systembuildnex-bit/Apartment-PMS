import { useState } from 'react';
import { CheckCircle2, Download, Mail, MessageCircle, Plus, Printer, X } from 'lucide-react';
import { ErpDatabase, isAdminRole, Payment, PaymentMethod, RentInvoice, UserRole } from '../../types/erp';
import { exportCsvTable } from '../../services/exporters';
import {
  buildWhatsAppLink,
  currentMonthKey,
  formatBDT,
  formatDate,
  formatMonthLabel,
  todayISO,
} from '../../utils/format';

interface BillingPaymentsViewProps {
  db: ErpDatabase;
  role: UserRole;
  selectedBuildingId: string;
  waConfigured: boolean;
  onGenerateMonthlyInvoices: (month: string) => void;
  onRecordPayment: (data: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    reference: string;
    paymentDate: string;
    purpose: string;
  }) => void;
  onVerifyPayment: (paymentId: string) => void;
  onOpenReceipt: (payment: Payment) => void;
  onOpenInvoice: (invoice: RentInvoice) => void;
  onSendInvoiceEmail: (invoice: RentInvoice) => void;
  onSendReceiptEmail: (payment: Payment) => void;
  onSendInvoiceWhatsApp: (invoice: RentInvoice) => void;
  onSendReceiptWhatsApp: (payment: Payment) => void;
  onBulkEmailInvoices: (invoices: RentInvoice[]) => void;
  onBulkEmailReceipts: (payments: Payment[]) => void;
}

const INV_COLOR: Record<RentInvoice['status'], string> = {
  Paid: 'text-teal-700',
  Partial: 'text-amber-700',
  Unpaid: 'text-slate-600',
  Overdue: 'text-red-700',
};

export function BillingPaymentsView({
  db,
  role,
  selectedBuildingId,
  waConfigured,
  onGenerateMonthlyInvoices,
  onRecordPayment,
  onVerifyPayment,
  onOpenReceipt,
  onOpenInvoice,
  onSendInvoiceEmail,
  onSendReceiptEmail,
  onSendInvoiceWhatsApp,
  onSendReceiptWhatsApp,
  onBulkEmailInvoices,
  onBulkEmailReceipts,
}: BillingPaymentsViewProps) {
  const [tab, setTab] = useState<'invoices' | 'payments'>('invoices');
  const [genMonth, setGenMonth] = useState(currentMonthKey());
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([]);
  const [payInvoice, setPayInvoice] = useState<RentInvoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bKash');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payPurpose, setPayPurpose] = useState('Monthly Rent & Service Charge');

  const sym = db.settings.currencySymbol;
  const bFilter = (id: string) => selectedBuildingId === 'ALL' || id === selectedBuildingId;

  const invoices = db.invoices.filter((i) => bFilter(i.buildingId)).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  const payments = db.payments.filter((p) => bFilter(p.buildingId)).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  const toggleInv = (id: string) =>
    setSelectedInvoiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAllInv = () =>
    setSelectedInvoiceIds((prev) => (prev.length === invoices.length ? [] : invoices.map((i) => i.id)));
  const togglePay = (id: string) =>
    setSelectedPaymentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAllPay = () =>
    setSelectedPaymentIds((prev) => (prev.length === payments.length ? [] : payments.map((p) => p.id)));

  const openPayModal = (inv: RentInvoice) => {
    const due = Math.max(0, inv.totalAmount - inv.paidAmount);
    setPayInvoice(inv);
    setPayAmount(String(due));
    setPayRef('');
    setPayDate(todayISO());
    setPayPurpose(`Rent & Charges — ${formatMonthLabel(inv.month)}`);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('invoices')}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              tab === 'invoices' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rent Invoices ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              tab === 'payments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Money Receipts ({payments.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'invoices' && selectedInvoiceIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onBulkEmailInvoices(invoices.filter((i) => selectedInvoiceIds.includes(i.id)));
                setSelectedInvoiceIds([]);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" /> Email {selectedInvoiceIds.length} Invoice(s)
            </button>
          )}
          {tab === 'payments' && selectedPaymentIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onBulkEmailReceipts(payments.filter((p) => selectedPaymentIds.includes(p.id)));
                setSelectedPaymentIds([]);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" /> Email {selectedPaymentIds.length} Receipt(s)
            </button>
          )}
          <input
            type="month"
            value={genMonth}
            onChange={(e) => setGenMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
          />
          <button
            type="button"
            onClick={() => onGenerateMonthlyInvoices(genMonth)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 text-xs font-medium text-white hover:bg-[#163059] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" /> Generate Rent Bills
          </button>
          <button
            type="button"
            onClick={() =>
              tab === 'invoices'
                ? exportCsvTable(invoices, 'invoices')
                : exportCsvTable(payments, 'payments')
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>

      {tab === 'invoices' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="w-9 px-3 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={invoices.length > 0 && selectedInvoiceIds.length === invoices.length}
                      onChange={toggleAllInv}
                      aria-label="Select all invoices"
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="px-4 py-3 text-left font-medium">Invoice #</th>
                  <th className="px-4 py-3 text-left font-medium">Tenant / Unit</th>
                  <th className="px-4 py-3 text-left font-medium">Month / Due</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 text-right font-medium">Paid</th>
                  <th className="px-4 py-3 text-right font-medium">Balance</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const t = db.tenants.find((x) => x.id === inv.tenantId);
                  const u = db.units.find((x) => x.id === inv.unitId);
                  const b = db.buildings.find((x) => x.id === inv.buildingId);
                  const due = Math.max(0, inv.totalAmount - inv.paidAmount);
                  const waText = `Rent Invoice ${inv.invoiceNumber}\n${db.settings.companyName}\nMonth: ${formatMonthLabel(inv.month)}\nTotal: ${formatBDT(inv.totalAmount, sym)}\nDue Balance: ${formatBDT(due, sym)}\nDue Date: ${formatDate(inv.dueDate, db.settings.dateFormat)}`;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedInvoiceIds.includes(inv.id)}
                          onChange={() => toggleInv(inv.id)}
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
                        <div>{formatMonthLabel(inv.month)}</div>
                        <div className="text-slate-400">Due {formatDate(inv.dueDate, db.settings.dateFormat)}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatBDT(inv.totalAmount, sym)}</td>
                      <td className="px-4 py-3 text-right font-mono text-teal-700 tabular-nums">{formatBDT(inv.paidAmount, sym)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">{formatBDT(due, sym)}</td>
                      <td className={`px-4 py-3 text-xs font-semibold ${INV_COLOR[inv.status]}`}>{inv.status}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {due > 0 && (
                            <button
                              type="button"
                              onClick={() => openPayModal(inv)}
                              className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                            >
                              Collect
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenInvoice(inv)}
                            title="Print / Save Invoice PDF"
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendInvoiceEmail(inv)}
                            title="Email invoice via Gmail"
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          >
                            <Mail className="h-3.5 w-3.5" />
                          </button>
                          {t?.phone &&
                            (waConfigured ? (
                              <button
                                type="button"
                                onClick={() => onSendInvoiceWhatsApp(inv)}
                                title="Send instant WhatsApp invoice reminder"
                                className="rounded-md border border-teal-200 bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <a
                                href={buildWhatsAppLink(t.phone, waText)}
                                target="_blank"
                                rel="noreferrer"
                                title="Share via WhatsApp"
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
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="w-9 px-3 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={payments.length > 0 && selectedPaymentIds.length === payments.length}
                      onChange={toggleAllPay}
                      aria-label="Select all receipts"
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="px-4 py-3 text-left font-medium">Receipt / TXN</th>
                  <th className="px-4 py-3 text-left font-medium">Tenant / Unit</th>
                  <th className="px-4 py-3 text-left font-medium">Date</th>
                  <th className="px-4 py-3 text-left font-medium">Method / Ref</th>
                  <th className="px-4 py-3 text-right font-medium">Received</th>
                  <th className="px-4 py-3 text-right font-medium">Remaining</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => {
                  const t = db.tenants.find((x) => x.id === p.tenantId);
                  const u = db.units.find((x) => x.id === p.unitId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedPaymentIds.includes(p.id)}
                          onChange={() => togglePay(p.id)}
                          aria-label={`Select receipt ${p.receiptNumber}`}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">{p.receiptNumber}</div>
                        <div className="font-mono text-[11px] text-slate-400">{p.transactionId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{t?.fullNameEn || '—'}</div>
                        <div className="text-[11px] text-slate-500">Unit {u?.unitNumber} · {formatMonthLabel(p.month)}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {formatDate(p.paymentDate, db.settings.dateFormat)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{p.method}</div>
                        <div className="font-mono text-[11px] text-slate-400">{p.reference || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-teal-700 tabular-nums">
                        {formatBDT(p.amount, sym)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {formatBDT(p.remainingBalance, sym)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className={p.status === 'Verified' ? 'font-medium text-teal-700' : 'font-medium text-amber-700'}>
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(isAdminRole(role) || role === 'accountant') && p.status !== 'Verified' && (
                            <button
                              type="button"
                              onClick={() => onVerifyPayment(p.id)}
                              title="Verify payment"
                              className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" /> Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendReceiptEmail(p)}
                            title="Email receipt via Gmail"
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          >
                            <Mail className="h-3.5 w-3.5" />
                          </button>
                          {t?.phone &&
                            (waConfigured ? (
                              <button
                                type="button"
                                onClick={() => onSendReceiptWhatsApp(p)}
                                title="Send instant WhatsApp rent receipt"
                                className="rounded-md border border-teal-200 bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <a
                                href={buildWhatsAppLink(
                                  t.phone,
                                  `Money Receipt ${p.receiptNumber}\n${db.settings.companyName}\nUnit: ${u?.unitNumber || ''}\nMonth: ${formatMonthLabel(p.month)}\nAmount Received: ${formatBDT(p.amount, sym)}\nRemaining Balance: ${formatBDT(p.remainingBalance, sym)}\nMethod: ${p.method}`
                                )}
                                target="_blank"
                                rel="noreferrer"
                                title="Share receipt via WhatsApp"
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
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Record Rent Payment</h3>
              <button type="button" onClick={() => setPayInvoice(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onRecordPayment({
                  invoiceId: payInvoice.id,
                  amount: Number(payAmount),
                  method: payMethod,
                  reference: payRef,
                  paymentDate: payDate,
                  purpose: payPurpose,
                });
                setPayInvoice(null);
              }}
            >
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
                <div className="font-semibold text-slate-900">{payInvoice.invoiceNumber} · {formatMonthLabel(payInvoice.month)}</div>
                <div>Outstanding Balance: <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatBDT(payInvoice.totalAmount - payInvoice.paidAmount, sym)}</span></div>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Amount Received (৳) *</span>
                <input
                  type="number"
                  required
                  min={1}
                  max={payInvoice.totalAmount - payInvoice.paidAmount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Payment Method</span>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Rocket">Rocket</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cash">Cash</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Payment Date</span>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Transaction Reference / Cheque #</span>
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. bKash TrxID or Cheque number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Payment Purpose</span>
                <input
                  value={payPurpose}
                  onChange={(e) => setPayPurpose(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setPayInvoice(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
                >
                  Save &amp; Generate Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
