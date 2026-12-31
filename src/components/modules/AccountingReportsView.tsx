import { useState } from 'react';
import { ArrowLeftRight, Download, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import { BankAccount, ErpDatabase, FundTransfer } from '../../types/erp';
import { exportCsvTable } from '../../services/exporters';
import { formatBDT, formatDate, generateId, todayISO } from '../../utils/format';

interface AccountingReportsViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  onExportExcel: () => void;
  onSaveAccount: (acc: BankAccount, isNew: boolean) => void;
  onDeleteAccount: (id: string) => void;
  onTransferFunds: (transfer: Omit<FundTransfer, 'id' | 'createdBy'>) => void;
}

export function AccountingReportsView({
  db,
  selectedBuildingId,
  onExportExcel,
  onSaveAccount,
  onDeleteAccount,
  onTransferFunds,
}: AccountingReportsViewProps) {
  const [editingAcc, setEditingAcc] = useState<BankAccount | null>(null);
  const [isNewAcc, setIsNewAcc] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [trfFrom, setTrfFrom] = useState(db.accounts[0]?.id || '');
  const [trfTo, setTrfTo] = useState(db.accounts[1]?.id || '');
  const [trfAmount, setTrfAmount] = useState('');
  const [trfDate, setTrfDate] = useState(todayISO());
  const [trfRef, setTrfRef] = useState('');
  const [trfMemo, setTrfMemo] = useState('');
  const [trfError, setTrfError] = useState<string | null>(null);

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
    ...(db.transfers || []).map((t) => {
      const fromAcc = db.accounts.find((a) => a.id === t.fromAccountId);
      const toAcc = db.accounts.find((a) => a.id === t.toAccountId);
      return {
        date: t.date,
        ref: t.reference || t.id,
        debitAccount: toAcc?.accountName || t.toAccountId,
        creditAccount: fromAcc?.accountName || t.fromAccountId,
        amount: t.amount,
        memo: t.memo || 'Internal fund transfer',
      };
    }),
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsNewAcc(true);
              setEditingAcc({
                id: generateId('ACC'),
                accountName: '',
                bankName: '',
                accountNumber: '',
                type: 'Bank',
                balance: 0,
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Account
          </button>
          <button
            type="button"
            disabled={db.accounts.length < 2}
            onClick={() => {
              setTrfFrom(db.accounts[0]?.id || '');
              setTrfTo(db.accounts[1]?.id || '');
              setTrfAmount('');
              setTrfDate(todayISO());
              setTrfRef(`TRF-${String((db.transfers?.length || 0) + 1).padStart(3, '0')}`);
              setTrfMemo('');
              setTrfError(null);
              setShowTransfer(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Transfer Funds
          </button>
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
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-medium text-slate-500">{acc.type} · {acc.bankName}</div>
              <div className="inline-flex items-center gap-1 no-print">
                <button
                  type="button"
                  onClick={() => {
                    setIsNewAcc(false);
                    setEditingAcc(acc);
                  }}
                  title="Edit account"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteAccount(acc.id)}
                  title="Delete account"
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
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
      {/* Fund Transfers History */}
      {(db.transfers || []).length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
            Internal Fund Transfers ({db.transfers.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Date</th>
                  <th className="px-4 py-2.5 text-left font-medium">Reference</th>
                  <th className="px-4 py-2.5 text-left font-medium">From Account</th>
                  <th className="px-4 py-2.5 text-left font-medium">To Account</th>
                  <th className="px-4 py-2.5 text-left font-medium">Memo</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.transfers.map((trf) => {
                  const fromAcc = db.accounts.find((a) => a.id === trf.fromAccountId);
                  const toAcc = db.accounts.find((a) => a.id === trf.toAccountId);
                  return (
                    <tr key={trf.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-slate-600 tabular-nums">{formatDate(trf.date, db.settings.dateFormat)}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-900">{trf.reference || trf.id}</td>
                      <td className="px-4 py-2.5 text-slate-700">{fromAcc?.accountName || trf.fromAccountId}</td>
                      <td className="px-4 py-2.5 font-medium text-teal-800">{toAcc?.accountName || trf.toAccountId}</td>
                      <td className="px-4 py-2.5 text-slate-500">{trf.memo || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatBDT(trf.amount, sym)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Bank Account Modal */}
      {editingAcc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewAcc ? 'Add Bank / Cash / MFS Account' : 'Edit Account'}
              </h3>
              <button type="button" onClick={() => setEditingAcc(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="space-y-4 p-6 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveAccount(editingAcc, isNewAcc);
                setEditingAcc(null);
              }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Account Name *</span>
                <input
                  required
                  value={editingAcc.accountName}
                  onChange={(e) => setEditingAcc({ ...editingAcc, accountName: e.target.value })}
                  placeholder="e.g., Operating Bank Account"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Account Type</span>
                  <select
                    value={editingAcc.type}
                    onChange={(e) => setEditingAcc({ ...editingAcc, type: e.target.value as BankAccount['type'] })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Bank">Bank</option>
                    <option value="Cash">Cash</option>
                    <option value="MFS">MFS (bKash/Nagad/Rocket)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Institution / Label *</span>
                  <input
                    required
                    value={editingAcc.bankName}
                    onChange={(e) => setEditingAcc({ ...editingAcc, bankName: e.target.value })}
                    placeholder="BRAC Bank / Petty Cash"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Account Number</span>
                  <input
                    value={editingAcc.accountNumber}
                    onChange={(e) => setEditingAcc({ ...editingAcc, accountNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Current Balance ({sym}) *</span>
                  <input
                    required
                    type="number"
                    value={editingAcc.balance}
                    onChange={(e) => setEditingAcc({ ...editingAcc, balance: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAcc(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Internal Fund Transfer Modal */}
      {showTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Internal Fund Transfer</h3>
              <button type="button" onClick={() => setShowTransfer(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="space-y-4 p-6 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                const amount = Number(trfAmount);
                const source = db.accounts.find((a) => a.id === trfFrom);
                if (!trfFrom || !trfTo || trfFrom === trfTo) {
                  setTrfError('Source and destination accounts must be different.');
                  return;
                }
                if (!Number.isFinite(amount) || amount <= 0) {
                  setTrfError('Enter a transfer amount greater than 0.');
                  return;
                }
                if (source && amount > source.balance) {
                  setTrfError(`Insufficient balance in ${source.accountName} (${formatBDT(source.balance, sym)} available).`);
                  return;
                }
                onTransferFunds({
                  date: trfDate,
                  fromAccountId: trfFrom,
                  toAccountId: trfTo,
                  amount,
                  reference: trfRef.trim(),
                  memo: trfMemo.trim() || 'Internal fund transfer',
                });
                setShowTransfer(false);
              }}
            >
              {trfError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">{trfError}</div>
              )}
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">From Account *</span>
                <select
                  value={trfFrom}
                  onChange={(e) => {
                    setTrfFrom(e.target.value);
                    setTrfError(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {db.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountName} ({formatBDT(a.balance, sym)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">To Account *</span>
                <select
                  value={trfTo}
                  onChange={(e) => {
                    setTrfTo(e.target.value);
                    setTrfError(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {db.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountName} ({formatBDT(a.balance, sym)})
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Amount ({sym}) *</span>
                  <input
                    required
                    type="number"
                    min={1}
                    value={trfAmount}
                    onChange={(e) => {
                      setTrfAmount(e.target.value);
                      setTrfError(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Transfer Date *</span>
                  <input
                    required
                    type="date"
                    value={trfDate}
                    onChange={(e) => setTrfDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Reference #</span>
                <input
                  value={trfRef}
                  onChange={(e) => setTrfRef(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Memo / Purpose</span>
                <input
                  value={trfMemo}
                  onChange={(e) => setTrfMemo(e.target.value)}
                  placeholder="e.g., Sweep bKash rent collections to BRAC Bank"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransfer(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
