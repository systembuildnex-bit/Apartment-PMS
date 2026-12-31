import { useMemo, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { ErpDatabase, Tenant } from '../types/erp';
import { downloadBlob, formatBDT, formatDate, formatMonthLabel, todayISO } from '../utils/format';

function csvSafeCell(value: string | number | boolean | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`;
  }
  return neutralized;
}

function buildCsv(rows: (string | number | boolean | undefined | null)[][]): string {
  return `\uFEFF${rows.map((r) => r.map(csvSafeCell).join(',')).join('\n')}\n`;
}

export interface LedgerEntryRow {
  id: string;
  date: string;
  type: 'Invoice' | 'Payment';
  reference: string;
  tenantId: string;
  tenantName: string;
  buildingName: string;
  unitNumber: string;
  month: string;
  description: string;
  method: string;
  debit: number;
  credit: number;
  balance: number;
  status: string;
}

export function buildTenantFinancialSummary(tenant: Tenant, db: ErpDatabase) {
  const tenantInvoices = db.invoices.filter((i) => i.tenantId === tenant.id);
  const tenantPayments = db.payments.filter((p) => p.tenantId === tenant.id && p.status !== 'Rejected');
  const totalBilled = tenantInvoices.reduce((acc, i) => acc + i.totalAmount, 0);
  const totalPaid = tenantInvoices.reduce((acc, i) => acc + i.paidAmount, 0);
  const outstanding = tenantInvoices.reduce((acc, i) => acc + Math.max(0, i.totalAmount - i.paidAmount), 0);
  const verifiedPayments = tenantPayments
    .filter((p) => p.status === 'Verified')
    .reduce((acc, p) => acc + p.amount, 0);
  return {
    totalBilled,
    totalPaid,
    outstanding,
    verifiedPayments,
    invoiceCount: tenantInvoices.length,
    paymentCount: tenantPayments.length,
  };
}

export function buildPaymentLedgerEntries(tenants: Tenant[], db: ErpDatabase): LedgerEntryRow[] {
  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const raw: Omit<LedgerEntryRow, 'balance'>[] = [];

  for (const inv of db.invoices) {
    const t = tenantMap.get(inv.tenantId);
    if (!t) continue;
    const b = db.buildings.find((x) => x.id === inv.buildingId);
    const u = db.units.find((x) => x.id === inv.unitId);
    raw.push({
      id: `INV-${inv.id}`,
      date: inv.issueDate,
      type: 'Invoice',
      reference: inv.invoiceNumber,
      tenantId: t.id,
      tenantName: t.fullNameEn,
      buildingName: b?.name || '—',
      unitNumber: u?.unitNumber || '—',
      month: inv.month,
      description: `Monthly Rent Bill (${formatMonthLabel(inv.month)})`,
      method: '—',
      debit: inv.totalAmount,
      credit: 0,
      status: inv.status,
    });
  }

  for (const pay of db.payments) {
    const t = tenantMap.get(pay.tenantId);
    if (!t) continue;
    const b = db.buildings.find((x) => x.id === pay.buildingId);
    const u = db.units.find((x) => x.id === pay.unitId);
    raw.push({
      id: `PAY-${pay.id}`,
      date: pay.paymentDate,
      type: 'Payment',
      reference: pay.receiptNumber,
      tenantId: t.id,
      tenantName: t.fullNameEn,
      buildingName: b?.name || '—',
      unitNumber: u?.unitNumber || '—',
      month: pay.month,
      description: pay.purpose || 'Rent Payment',
      method: pay.reference ? `${pay.method} (${pay.reference})` : pay.method,
      debit: 0,
      credit: pay.status === 'Rejected' ? 0 : pay.amount,
      status: pay.status,
    });
  }

  raw.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    if (a.type !== b.type) return a.type === 'Invoice' ? -1 : 1;
    return a.reference.localeCompare(b.reference);
  });

  let running = 0;
  return raw.map((row) => {
    running += row.debit - row.credit;
    return { ...row, balance: running };
  });
}

export function exportTenantDirectoryCsv(tenants: Tenant[], db: ErpDatabase, fileTag = 'all'): void {
  const sym = db.settings.currencySymbol;
  const header = [
    'Tenant ID',
    'Full Name (EN)',
    'Full Name (BN)',
    'Building',
    'Unit',
    'Phone',
    'Email',
    'NID Number',
    'Occupation',
    'Occupants',
    'Agreement Start',
    'Agreement End',
    `Monthly Rent (${sym})`,
    `Service Charge (${sym})`,
    `Security Deposit (${sym})`,
    `Advance Rent (${sym})`,
    `Total Billed (${sym})`,
    `Total Paid (${sym})`,
    `Outstanding Due (${sym})`,
    'Police Verification',
    'Police Station',
    'Status',
  ];

  const rows: (string | number | boolean)[][] = [header];
  for (const t of tenants) {
    const b = db.buildings.find((x) => x.id === t.buildingId);
    const u = db.units.find((x) => x.id === t.unitId);
    const fin = buildTenantFinancialSummary(t, db);
    rows.push([
      t.id,
      t.fullNameEn,
      t.fullNameBn,
      b?.name || '—',
      u?.unitNumber || '—',
      t.phone,
      t.email,
      t.nidNumber,
      t.occupation,
      t.occupantsCount,
      t.agreementStart,
      t.agreementEnd,
      t.monthlyRent,
      t.serviceCharge,
      t.securityDeposit,
      t.advanceRent,
      fin.totalBilled,
      fin.totalPaid,
      fin.outstanding,
      t.policeFormVerified ? 'Verified' : 'Pending',
      t.policeStation || '—',
      t.active ? 'Active' : 'Inactive',
    ]);
  }

  const safeTag = fileTag.replace(/[^A-Za-z0-9_-]/g, '_');
  downloadBlob(
    buildCsv(rows),
    `Tenant_Directory_${safeTag}_${todayISO()}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function exportPaymentLedgerCsv(tenants: Tenant[], db: ErpDatabase, fileTag = 'all'): void {
  const sym = db.settings.currencySymbol;
  const entries = buildPaymentLedgerEntries(tenants, db);
  const totalDebit = entries.reduce((acc, e) => acc + e.debit, 0);
  const totalCredit = entries.reduce((acc, e) => acc + e.credit, 0);
  const netBalance = totalDebit - totalCredit;

  const rows: (string | number)[][] = [
    [
      'Date',
      'Type',
      'Reference',
      'Tenant',
      'Building',
      'Unit',
      'Billing Month',
      'Description',
      'Method / Txn Ref',
      `Debit / Billed (${sym})`,
      `Credit / Paid (${sym})`,
      `Running Balance (${sym})`,
      'Status',
    ],
  ];

  for (const e of entries) {
    rows.push([
      e.date,
      e.type,
      e.reference,
      e.tenantName,
      e.buildingName,
      e.unitNumber,
      e.month,
      e.description,
      e.method,
      e.debit,
      e.credit,
      e.balance,
      e.status,
    ]);
  }

  rows.push([
    todayISO(),
    'TOTAL',
    '',
    `${tenants.length} tenant(s)`,
    '',
    '',
    '',
    'Ledger Totals',
    '',
    totalDebit,
    totalCredit,
    netBalance,
    netBalance > 0 ? 'Balance Due' : 'Settled',
  ]);

  const safeTag = fileTag.replace(/[^A-Za-z0-9_-]/g, '_');
  downloadBlob(
    buildCsv(rows),
    `Tenant_Payment_Ledger_${safeTag}_${todayISO()}.csv`,
    'text/csv;charset=utf-8'
  );
}

interface TenantDirectoryPdfModalProps {
  open: boolean;
  tenants: Tenant[];
  db: ErpDatabase;
  scopeLabel: string;
  onClose: () => void;
}

export function TenantDirectoryPdfModal({
  open,
  tenants,
  db,
  scopeLabel,
  onClose,
}: TenantDirectoryPdfModalProps) {
  if (!open) return null;

  const sym = db.settings.currencySymbol;
  const totalRentRoll = tenants.reduce((acc, t) => acc + t.monthlyRent + t.serviceCharge, 0);
  const totalDeposits = tenants.reduce((acc, t) => acc + t.securityDeposit, 0);
  const verifiedCount = tenants.filter((t) => t.policeFormVerified).length;
  const totalOutstanding = tenants.reduce(
    (acc, t) => acc + buildTenantFinancialSummary(t, db).outstanding,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-5xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">
            Tenant Directory Export · {scopeLabel} ({tenants.length} tenant{tenants.length === 1 ? '' : 's'})
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportTenantDirectoryCsv(tenants, db, scopeLabel)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Download CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-7 text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F2342] pb-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">
                {db.settings.companyName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">{db.settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">
                {db.settings.ownerPhone} · {db.settings.ownerEmail}
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold uppercase tracking-wide text-teal-700">
                Tenant Directory Report
              </div>
              <div className="mt-1 text-xs text-slate-600">Scope: {scopeLabel}</div>
              <div className="text-xs text-slate-500">
                Generated: {formatDate(todayISO(), db.settings.dateFormat)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Tenants Listed</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {tenants.length}
              </div>
              <div className="text-[11px] text-teal-700">{verifiedCount} police-verified</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Monthly Rent Roll</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatBDT(totalRentRoll, sym)}
              </div>
              <div className="text-[11px] text-slate-500">Rent + service charge</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Security Deposits</div>
              <div className="mt-1 font-mono text-base font-bold text-[#0F2342] tabular-nums">
                {formatBDT(totalDeposits, sym)}
              </div>
              <div className="text-[11px] text-slate-500">Held in custody</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Outstanding Dues</div>
              <div className={`mt-1 font-mono text-base font-bold tabular-nums ${totalOutstanding > 0 ? 'text-red-700' : 'text-teal-700'}`}>
                {formatBDT(totalOutstanding, sym)}
              </div>
              <div className="text-[11px] text-slate-500">Across listed tenants</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Tenant / NID</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Building / Unit</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Contact</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Lease Term</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Monthly</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Deposit</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Due</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Police</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map((t) => {
                  const b = db.buildings.find((x) => x.id === t.buildingId);
                  const u = db.units.find((x) => x.id === t.unitId);
                  const fin = buildTenantFinancialSummary(t, db);
                  return (
                    <tr key={t.id}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">{t.fullNameEn}</div>
                        <div className="font-mono text-[10px] text-slate-500">NID: {t.nidNumber}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-800">{b?.name || '—'}</div>
                        <div className="text-[10px] text-slate-500">Unit {u?.unitNumber || '—'}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        <div>{t.phone}</div>
                        <div className="text-[10px] text-slate-500">{t.email}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-700 tabular-nums">
                        <div>{formatDate(t.agreementStart, db.settings.dateFormat)}</div>
                        <div className="text-[10px] text-slate-500">
                          to {formatDate(t.agreementEnd, db.settings.dateFormat)}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {formatBDT(t.monthlyRent + t.serviceCharge, sym)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {formatBDT(t.securityDeposit, sym)}
                      </td>
                      <td className={`px-3 py-2 text-right font-mono font-semibold tabular-nums ${fin.outstanding > 0 ? 'text-red-700' : 'text-teal-700'}`}>
                        {formatBDT(fin.outstanding, sym)}
                      </td>
                      <td className="px-3 py-2">
                        <span className={t.policeFormVerified ? 'font-medium text-teal-700' : 'font-medium text-amber-700'}>
                          {t.policeFormVerified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!tenants.length && (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                      No tenants match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TenantPaymentLedgerPdfModalProps {
  open: boolean;
  tenants: Tenant[];
  initialTenantId?: string; // 'ALL' or specific tenant ID
  db: ErpDatabase;
  scopeLabel: string;
  onClose: () => void;
}

export function TenantPaymentLedgerPdfModal({
  open,
  tenants,
  initialTenantId = 'ALL',
  db,
  scopeLabel,
  onClose,
}: TenantPaymentLedgerPdfModalProps) {
  const [selectedId, setSelectedId] = useState<string>(initialTenantId);

  const effectiveId =
    selectedId !== 'ALL' && tenants.some((t) => t.id === selectedId) ? selectedId : 'ALL';

  const scopedTenants = useMemo(() => {
    if (effectiveId === 'ALL') return tenants;
    return tenants.filter((t) => t.id === effectiveId);
  }, [effectiveId, tenants]);

  const entries = useMemo(() => buildPaymentLedgerEntries(scopedTenants, db), [scopedTenants, db]);

  if (!open) return null;

  const sym = db.settings.currencySymbol;
  const activeTenant = effectiveId === 'ALL' ? undefined : scopedTenants[0];
  const fileTag = activeTenant
    ? `${activeTenant.fullNameEn.replace(/\s+/g, '_')}`
    : scopeLabel;

  const totalDebit = entries.reduce((acc, e) => acc + e.debit, 0);
  const totalCredit = entries.reduce((acc, e) => acc + e.credit, 0);
  const netBalance = totalDebit - totalCredit;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-5xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">Payment Ledger Export</span>
            <select
              value={effectiveId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Filter payment ledger by tenant"
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Listed Tenants ({tenants.length})</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullNameEn}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportPaymentLedgerCsv(scopedTenants, db, fileTag)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Download CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-7 text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F2342] pb-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">
                {db.settings.companyName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">{db.settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">
                {db.settings.ownerPhone} · {db.settings.ownerEmail}
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold uppercase tracking-wide text-teal-700">
                {activeTenant ? 'Tenant Payment Ledger' : 'Consolidated Payment Ledger'}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-700">
                {activeTenant ? `${activeTenant.fullNameEn} (${activeTenant.phone})` : `Scope: ${scopeLabel}`}
              </div>
              <div className="text-xs text-slate-500">
                Generated: {formatDate(todayISO(), db.settings.dateFormat)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Total Billed (Debit)</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatBDT(totalDebit, sym)}
              </div>
              <div className="text-[11px] text-slate-500">
                {entries.filter((e) => e.type === 'Invoice').length} invoice(s)
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Total Collected (Credit)</div>
              <div className="mt-1 font-mono text-base font-bold text-teal-700 tabular-nums">
                {formatBDT(totalCredit, sym)}
              </div>
              <div className="text-[11px] text-slate-500">
                {entries.filter((e) => e.type === 'Payment').length} payment entry(ies)
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Closing Balance</div>
              <div className={`mt-1 font-mono text-base font-bold tabular-nums ${netBalance > 0 ? 'text-red-700' : 'text-teal-700'}`}>
                {formatBDT(netBalance, sym)}
              </div>
              <div className="text-[11px] text-slate-500">
                {netBalance > 0 ? 'Amount outstanding' : 'Fully settled'}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Date</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Ref / Type</th>
                  {!activeTenant && (
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Tenant / Unit</th>
                  )}
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Description / Method</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Debit</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Credit</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Balance</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                      {formatDate(entry.date, db.settings.dateFormat)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-mono font-medium text-slate-900">{entry.reference}</div>
                      <div className="text-[10px] text-slate-500">{entry.type}</div>
                    </td>
                    {!activeTenant && (
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-800">{entry.tenantName}</div>
                        <div className="text-[10px] text-slate-500">Unit {entry.unitNumber}</div>
                      </td>
                    )}
                    <td className="px-3 py-2 text-slate-700">
                      <div>{entry.description}</div>
                      {entry.method !== '—' && (
                        <div className="text-[10px] text-slate-500">{entry.method}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                      {entry.debit > 0 ? formatBDT(entry.debit, sym) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-teal-700">
                      {entry.credit > 0 ? formatBDT(entry.credit, sym) : '—'}
                    </td>
                    <td className={`px-3 py-2 text-right font-mono font-semibold tabular-nums ${entry.balance > 0 ? 'text-slate-900' : 'text-teal-700'}`}>
                      {formatBDT(entry.balance, sym)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={
                          entry.status === 'Paid' || entry.status === 'Verified'
                            ? 'font-medium text-teal-700'
                            : entry.status === 'Rejected' || entry.status === 'Overdue'
                              ? 'font-medium text-red-700'
                              : 'font-medium text-amber-700'
                        }
                      >
                        {entry.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {!entries.length && (
                  <tr>
                    <td colSpan={activeTenant ? 7 : 8} className="px-3 py-8 text-center text-slate-500">
                      No invoices or payments recorded yet for the selected tenant scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
