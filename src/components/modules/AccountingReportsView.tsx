import { Download, Printer } from 'lucide-react';
import { ErpDatabase } from '../../types/erp';
import { exportCsvTable } from '../../services/exporters';
import { formatBDT, formatDate } from '../../utils/format';

interface AccountingReportsViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  onExportExcel: () => void;
}

export function AccountingReportsView({ db, selectedBuildingId, onExportExcel }: AccountingReportsViewProps) {
  const sym = db.settings.currencySymbol;
  const bFilter = (id: string) => selectedBuildingId === 'ALL' || id === selectedBuildingId;

  const buildings = db.buildings.filter((b) => !b.archived && bFilter(b.id));
  const payments = db.payments.filter((p) => bFilter(p.buildingId));
  const expenses = db.expenses.filter((e) => bFilter(e.buildingId) && e.approvalStatus === 'Approved');
  const salaries = db.salaries.filter((s) => bFilter(s.buildingId) && s.status === 'Paid');
  const utilities = db.utilities.filter((u) => bFilter(u.buildingId) && u.paid);
  const tenants = db.tenants.filter((t) => bFilter(t.buildingId));

  const totalIncome = payments.reduce((a, p) => a + p.amount, 0);
  const totalExpenses = expenses.reduce((a, e) => a + e.amount, 0);
  const totalSalaries = salaries.reduce((a, s) => a + s.netPayable, 0);
  const totalUtilities = utilities.reduce((a, u) => a + u.amount, 0);
  const netProfit = totalIncome - (totalExpenses + totalSalaries + totalUtilities);

  const totalDeposits = tenants.reduce((a, t) => a + t.securityDeposit, 0);
  const totalAdvances = tenants.reduce((a, t) => a + t.advanceRent, 0);

  // Double-entry ledger derived from verified payments, approved expenses & paid salaries
  const journalLines = [
    ...payments.map((p) => ({
      date: p.paymentDate,
      ref: p.receiptNumber,
      debitAccount: p.method === 'Cash' ? 'Cash in Hand' : p.method === 'Bank Transfer' || p.method === 'Cheque' ? 'Bank Account' : `${p.method} Wallet`,
      creditAccount: 'Rental & Service Income',
      amount: p.amount,
      memo: p.purpose,
    })),
    ...expenses.map((e) => ({
      date: e.date,
      ref: e.voucherNumber,
      debitAccount: `Expense: ${e.category}`,
      creditAccount: e.method === 'Cash' ? 'Cash in Hand' : 'Bank / MFS Account',
      amount: e.amount,
      memo: e.title,
    })),
    ...salaries.map((s) => ({
      date: s.paidDate || `${s.month}-01`,
      ref: s.receiptNumber || s.id,
      debitAccount: 'Staff Salary Expense',
      creditAccount: 'Bank / MFS Account',
      amount: s.netPayable,
      memo: `Salary payment (${s.month})`,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const buildingPL = buildings.map((b) => {
    const inc = payments.filter((p) => p.buildingId === b.id).reduce((a, x) => a + x.amount, 0);
    const exp = expenses.filter((e) => e.buildingId === b.id).reduce((a, x) => a + x.amount, 0);
    const sal = salaries.filter((s) => s.buildingId === b.id).reduce((a, x) => a + x.netPayable, 0);
    const utl = utilities.filter((u) => u.buildingId === b.id).reduce((a, x) => a + x.amount, 0);
    const dues = db.invoices.filter((i) => i.buildingId === b.id).reduce((a, x) => a + Math.max(0, x.totalAmount - x.paidAmount), 0);
    return {
      Building: b.name,
      Income: inc,
      Expenses: exp,
      Salaries: sal,
      Utilities: utl,
      NetProfit: inc - (exp + sal + utl),
      OutstandingDues: dues,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="text-sm text-slate-600">
          Financial Year: <strong className="text-slate-900">{db.settings.financialYear}</strong>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print Report
          </button>
          <button
            type="button"
            onClick={() => exportCsvTable(journalLines, 'journal_entries')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Journal CSV
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Download className="h-3.5 w-3.5" /> Full Excel Workbook
          </button>
        </div>
      </div>

      {/* Bank / Cash / MFS Accounts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {db.accounts.map((acc) => (
          <div key={acc.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{acc.type} · {acc.bankName}</div>
            <div className="mt-1 font-semibold text-slate-900">{acc.accountName}</div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-400">{acc.accountNumber}</div>
            <div className="mt-3 font-mono text-2xl font-semibold text-[#0F2342] tabular-nums">
              {formatBDT(acc.balance, sym)}
            </div>
          </div>
        ))}
      </div>

      {/* Consolidated P&L Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Consolidated Profit &amp; Loss</h2>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Rental &amp; Service Income Collected</span>
              <span className="font-mono font-semibold text-teal-700 tabular-nums">{formatBDT(totalIncome, sym)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Approved Maintenance &amp; Expenses</span>
              <span className="font-mono text-slate-900 tabular-nums">-{formatBDT(totalExpenses, sym)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Paid Staff Salaries</span>
              <span className="font-mono text-slate-900 tabular-nums">-{formatBDT(totalSalaries, sym)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Paid Building Utilities</span>
              <span className="font-mono text-slate-900 tabular-nums">-{formatBDT(totalUtilities, sym)}</span>
            </div>
            <div className="flex justify-between pt-3 font-semibold text-base">
              <span>Net Profit / Cash Flow</span>
              <span className={`font-mono tabular-nums ${netProfit >= 0 ? 'text-teal-700' : 'text-red-700'}`}>
                {formatBDT(netProfit, sym)}
              </span>
            </div>
          </div>
          <div className="border-t border-slate-200 pt-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-slate-500">Security Deposits Held</div>
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{formatBDT(totalDeposits, sym)}</div>
            </div>
            <div>
              <div className="text-slate-500">Advance Rents Held</div>
              <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{formatBDT(totalAdvances, sym)}</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
            Building-Wise Income &amp; Expense Statement
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Building</th>
                  <th className="px-4 py-2.5 text-right font-medium">Income</th>
                  <th className="px-4 py-2.5 text-right font-medium">Expenses</th>
                  <th className="px-4 py-2.5 text-right font-medium">Salaries</th>
                  <th className="px-4 py-2.5 text-right font-medium">Utilities</th>
                  <th className="px-4 py-2.5 text-right font-medium">Net</th>
                  <th className="px-4 py-2.5 text-right font-medium">Dues</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {buildingPL.map((row) => (
                  <tr key={row.Building}>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.Building}</td>
                    <td className="px-4 py-3 text-right font-mono text-teal-700 tabular-nums">{formatBDT(row.Income, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatBDT(row.Expenses, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatBDT(row.Salaries, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatBDT(row.Utilities, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatBDT(row.NetProfit, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono text-red-700 tabular-nums">{formatBDT(row.OutstandingDues, sym)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Double-Entry Journal */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
          Double-Entry General Journal ({journalLines.length} entries)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Date</th>
                <th className="px-4 py-2.5 text-left font-medium">Ref #</th>
                <th className="px-4 py-2.5 text-left font-medium">Debit Account</th>
                <th className="px-4 py-2.5 text-left font-medium">Credit Account</th>
                <th className="px-4 py-2.5 text-left font-medium">Memo</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {journalLines.map((jl, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-600 tabular-nums">{formatDate(jl.date, db.settings.dateFormat)}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-900">{jl.ref}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{jl.debitAccount}</td>
                  <td className="px-4 py-2.5 text-slate-600">{jl.creditAccount}</td>
                  <td className="px-4 py-2.5 text-slate-500">{jl.memo}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatBDT(jl.amount, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
