import { useState } from 'react';
import { Printer, FileText, Send, Download, ShieldCheck, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import {
  ErpDatabase,
  MaintenanceCategory,
  MaintenanceRequest,
  Payment,
  PaymentMethod,
  RentInvoice,
  Tenant,
} from '../../types/erp';
import { formatBDT, formatDate, formatMonthLabel, generateId, generateSeqNumber, todayISO } from '../../utils/format';
import {
  downloadSecurityDepositCsv,
  downloadSignedAgreementHtml,
  getAgreementRef,
  getAgreementStatus,
} from '../PrintDocuments';

interface TenantPortalViewProps {
  db: ErpDatabase;
  lockedTenantId?: string;
  onOpenReceipt: (payment: Payment) => void;
  onOpenPoliceForm: (tenant: Tenant) => void;
  onOpenAgreement: (tenant: Tenant) => void;
  onOpenDepositStatement: (tenant: Tenant) => void;
  onSubmitProof: (invoiceId: string, amount: number, method: PaymentMethod, reference: string) => void;
  onSubmitComplaint: (ticket: MaintenanceRequest) => void;
}

export function TenantPortalView({
  db,
  lockedTenantId,
  onOpenReceipt,
  onOpenPoliceForm,
  onOpenAgreement,
  onOpenDepositStatement,
  onSubmitProof,
  onSubmitComplaint,
}: TenantPortalViewProps) {
  const [selectedTenantId, setSelectedTenantId] = useState(lockedTenantId || db.tenants[0]?.id || '');
  const [proofInvoice, setProofInvoice] = useState<RentInvoice | null>(null);
  const [proofRef, setProofRef] = useState('');
  const [proofMethod, setProofMethod] = useState<PaymentMethod>('bKash');
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketCategory, setTicketCategory] = useState<MaintenanceCategory>('Plumbing');
  const [ticketDesc, setTicketDesc] = useState('');

  const effectiveTenantId = lockedTenantId || selectedTenantId;
  const tenant = db.tenants.find((t) => t.id === effectiveTenantId) || db.tenants[0];
  if (!tenant) {
    return <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">No tenants registered yet.</div>;
  }

  const building = db.buildings.find((b) => b.id === tenant.buildingId);
  const unit = db.units.find((u) => u.id === tenant.unitId);
  const invoices = db.invoices.filter((i) => i.tenantId === tenant.id);
  const payments = db.payments.filter((p) => p.tenantId === tenant.id);
  const tickets = db.maintenance.filter((m) => m.tenantId === tenant.id);
  const tenantDocs = db.documents.filter(
    (d) => d.tenantId === tenant.id && d.accessLevel === 'Tenant & Management'
  );
  const agreementDoc = tenantDocs.find((d) => d.category === 'Rental Agreement');
  const agreementRef = getAgreementRef(tenant, building, unit, agreementDoc);
  const agreementStatus = getAgreementStatus(tenant.agreementEnd);

  const openInvoices = invoices.filter((i) => i.totalAmount > i.paidAmount);
  const totalDue = invoices.reduce((a, i) => a + Math.max(0, i.totalAmount - i.paidAmount), 0);
  const grossDepositHeld = tenant.securityDeposit + tenant.advanceRent;
  const estimatedNetRefund = Math.max(0, grossDepositHeld - totalDue);
  const verifiedPaidTotal = payments
    .filter((p) => p.status === 'Verified')
    .reduce((a, p) => a + p.amount, 0);
  const sym = db.settings.currencySymbol;

  const statusToneClasses =
    agreementStatus.tone === 'expired'
      ? 'border-red-200 bg-red-50 text-red-700'
      : agreementStatus.tone === 'expiring'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-teal-200 bg-teal-50 text-teal-800';

  const scrollToDepositStatement = () => {
    const el = document.getElementById('tenant-deposit-statement');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <div className="text-xs text-slate-500">{building?.name} · Unit {unit?.unitNumber}</div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tenant.fullNameEn} {tenant.fullNameBn ? `(${tenant.fullNameBn})` : ''}
          </h2>
          <div className="mt-1 text-xs text-slate-500">
            {tenant.phone} · {tenant.email} · Agreement ends {formatDate(tenant.agreementEnd, db.settings.dateFormat)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!lockedTenantId && (
            <select
              value={tenant.id}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              aria-label="Preview tenant account"
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
            >
              {db.tenants.map((t) => (
                <option key={t.id} value={t.id}>{t.fullNameEn}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() =>
              downloadSignedAgreementHtml({
                tenant,
                building,
                unit,
                settings: db.settings,
                agreementDoc,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Download className="h-3.5 w-3.5" /> Signed Agreement
          </button>
          <button
            type="button"
            onClick={() => onOpenPoliceForm(tenant)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 text-teal-700" /> Police Form
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Monthly Rent + Service</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {formatBDT(tenant.monthlyRent + tenant.serviceCharge, sym)}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            Due on day {db.settings.rentDueDay} of each month
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Current Outstanding Dues</div>
          <div className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${totalDue > 0 ? 'text-red-700' : 'text-teal-700'}`}>
            {formatBDT(totalDue, sym)}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {openInvoices.length === 0 ? 'All invoices settled' : `${openInvoices.length} open invoice(s)`}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">Security Deposit Held</span>
            <button
              type="button"
              onClick={scrollToDepositStatement}
              className="text-[11px] font-medium text-teal-700 hover:underline"
            >
              View Statement
            </button>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F2342] tabular-nums">
            {formatBDT(tenant.securityDeposit, sym)}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {tenant.advanceRent > 0
              ? `+ ${formatBDT(tenant.advanceRent, sym)} advance rent held`
              : 'Refundable upon lease exit'}
          </div>
        </div>
      </div>

      {/* Signed Rental Agreement & Security Deposit Statement */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="lg:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Signed Rental Agreement</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Reference <span className="font-mono text-slate-700">{agreementRef}</span>
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusToneClasses}`}
              >
                {agreementStatus.tone === 'expired' ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : agreementStatus.tone === 'expiring' ? (
                  <Clock className="h-3 w-3" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                {agreementStatus.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Lease Start</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {formatDate(tenant.agreementStart, db.settings.dateFormat)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Lease End</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {formatDate(tenant.agreementEnd, db.settings.dateFormat)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Document On File</div>
                <div className="mt-0.5 truncate font-mono text-[11px] font-medium text-slate-800" title={agreementDoc?.fileName || `${agreementRef}.html`}>
                  {agreementDoc?.fileName || `${agreementRef}.html`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Police Verification</div>
                <div className={`mt-0.5 font-medium ${tenant.policeFormVerified ? 'text-teal-700' : 'text-amber-700'}`}>
                  {tenant.policeFormVerified ? 'Verified' : 'Pending'}
                </div>
              </div>
            </div>

            {tenantDocs.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Shared Lease Documents
                </div>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                  {tenantDocs.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-800">{doc.title}</div>
                        <div className="truncate text-[11px] text-slate-500">
                          {doc.category} · Uploaded {formatDate(doc.uploadedAt, db.settings.dateFormat)}
                        </div>
                      </div>
                      {doc.category === 'Rental Agreement' && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadSignedAgreementHtml({
                              tenant,
                              building,
                              unit,
                              settings: db.settings,
                              agreementDoc: doc,
                            })
                          }
                          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-3 w-3" /> Save
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() =>
                downloadSignedAgreementHtml({
                  tenant,
                  building,
                  unit,
                  settings: db.settings,
                  agreementDoc,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
            >
              <Download className="h-3.5 w-3.5" /> Download Agreement
            </button>
            <button
              type="button"
              onClick={() => onOpenAgreement(tenant)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" /> Preview / Print PDF
            </button>
          </div>
        </section>

        <section
          id="tenant-deposit-statement"
          className="lg:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-teal-700" /> Security Deposit Statement
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Unit {unit?.unitNumber || tenant.unitId} · As of {formatDate(todayISO(), db.settings.dateFormat)}
                </p>
              </div>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                Held in Custody
              </span>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      <div className="font-medium text-slate-900">Security Deposit</div>
                      <div className="text-[11px] text-slate-500">
                        Held since {formatDate(tenant.agreementStart, db.settings.dateFormat)}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatBDT(tenant.securityDeposit, sym)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      <div className="font-medium text-slate-900">Advance Rent Held</div>
                      <div className="text-[11px] text-slate-500">
                        Recorded on move-in ({formatDate(tenant.moveInDate, db.settings.dateFormat)})
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-medium text-slate-800 tabular-nums">
                      {formatBDT(tenant.advanceRent, sym)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">Total Refundable Held</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-[#0F2342] tabular-nums">
                      {formatBDT(grossDepositHeld, sym)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      <div>Less: Current Open Dues Offset</div>
                      <div className="text-[11px] text-slate-400">
                        Estimated only if unpaid at move-out
                      </div>
                    </td>
                    <td className={`px-3.5 py-2.5 text-right font-mono tabular-nums ${totalDue > 0 ? 'text-red-700' : 'text-slate-500'}`}>
                      {totalDue > 0 ? `−${formatBDT(totalDue, sym)}` : formatBDT(0, sym)}
                    </td>
                  </tr>
                  <tr className="bg-teal-50/60">
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                      Est. Net Refundable (today)
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-sm font-bold text-teal-800 tabular-nums">
                      {formatBDT(estimatedNetRefund, sym)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="text-[11px] text-slate-500 tabular-nums">
              Verified rent payments to date: <span className="font-mono font-medium text-slate-700">{formatBDT(verifiedPaidTotal, sym)}</span> (tracked separately from deposit). Refund is settled after unit inspection at lease end.
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => onOpenDepositStatement(tenant)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF Statement
            </button>
            <button
              type="button"
              onClick={() =>
                downloadSecurityDepositCsv({
                  tenant,
                  building,
                  unit,
                  invoices,
                  payments,
                  settings: db.settings,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Download CSV
            </button>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
            My Rent Invoices &amp; Payment Proof
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Month / Invoice</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 text-right font-medium">Balance</th>
                  <th className="px-4 py-2.5 text-left font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const bal = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <tr key={inv.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{formatMonthLabel(inv.month)}</div>
                        <div className="font-mono text-[11px] text-slate-400">{inv.invoiceNumber}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatBDT(inv.totalAmount, sym)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatBDT(bal, sym)}</td>
                      <td className={`px-4 py-3 font-semibold ${bal === 0 ? 'text-teal-700' : 'text-amber-700'}`}>{inv.status}</td>
                      <td className="px-4 py-3 text-right">
                        {bal > 0 && (
                          <button
                            type="button"
                            onClick={() => setProofInvoice(inv)}
                            className="rounded-md bg-teal-700 px-2.5 py-1 text-white hover:bg-teal-800"
                          >
                            Submit Proof
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">
            Payment History &amp; Receipts
          </div>
          <div className="divide-y divide-slate-100">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3 text-xs">
                <div>
                  <div className="font-mono font-medium text-slate-900">{p.receiptNumber} · {formatBDT(p.amount, sym)}</div>
                  <div className="text-slate-500">{p.method} · {formatDate(p.paymentDate, db.settings.dateFormat)} · {p.status}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenReceipt(p)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" /> Receipt
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {proofInvoice && (
            <form
              className="rounded-xl border border-teal-200 bg-teal-50/40 p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitProof(proofInvoice.id, proofInvoice.totalAmount - proofInvoice.paidAmount, proofMethod, proofRef);
                setProofInvoice(null);
                setProofRef('');
              }}
            >
              <div className="text-sm font-semibold text-slate-900">Submit Payment Proof · {proofInvoice.invoiceNumber}</div>
              <select
                value={proofMethod}
                onChange={(e) => setProofMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <input
                required
                value={proofRef}
                onChange={(e) => setProofRef(e.target.value)}
                placeholder="Transaction ID / Reference"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setProofInvoice(null)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white">
                  Submit for Verification
                </button>
              </div>
            </form>
          )}

          <form
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitComplaint({
                id: generateId('MNT'),
                ticketNumber: generateSeqNumber('TKT', db.maintenance.length),
                buildingId: tenant.buildingId,
                unitId: tenant.unitId,
                tenantId: tenant.id,
                category: ticketCategory,
                title: ticketTitle,
                description: ticketDesc,
                priority: 'Medium',
                status: 'Pending',
                assignedTo: building?.caretakerName || 'Caretaker',
                createdAt: todayISO(),
                updatedAt: todayISO(),
              });
              setTicketTitle('');
              setTicketDesc('');
            }}
          >
            <h3 className="text-sm font-semibold text-slate-900">Submit Maintenance Complaint</h3>
            <select
              value={ticketCategory}
              onChange={(e) => setTicketCategory(e.target.value as MaintenanceCategory)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="Plumbing">Plumbing</option>
              <option value="Electrical">Electrical</option>
              <option value="Water Supply">Water Supply</option>
              <option value="Lift">Lift</option>
              <option value="Generator">Generator</option>
              <option value="Cleaning">Cleaning</option>
              <option value="Security">Security</option>
              <option value="Other">Other</option>
            </select>
            <input
              required
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder="Brief issue summary"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={ticketDesc}
              onChange={(e) => setTicketDesc(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Send className="h-3.5 w-3.5" /> Submit Complaint
            </button>

            {tickets.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                <div className="font-medium text-slate-600">My Requests</div>
                {tickets.map((m) => (
                  <div key={m.id} className="flex justify-between">
                    <span className="truncate pr-2 text-slate-800">{m.title}</span>
                    <span className="font-medium text-teal-700 shrink-0">{m.status}</span>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
