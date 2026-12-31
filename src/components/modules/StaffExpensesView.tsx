import { useState } from 'react';
import { CheckCircle2, Download, Plus, Printer, X, XCircle } from 'lucide-react';
import {
  Employee,
  EmployeeRole,
  ErpDatabase,
  Expense,
  ExpenseCategory,
  isAdminRole,
  PaymentMethod,
  SalaryRecord,
  UserRole,
} from '../../types/erp';
import { exportCsvTable } from '../../services/exporters';
import {
  currentMonthKey,
  formatBDT,
  formatDate,
  formatMonthLabel,
  generateId,
  generateSeqNumber,
  todayISO,
} from '../../utils/format';

interface StaffViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  onSaveEmployee: (emp: Employee) => void;
  onGenerateSalaries: (month: string) => void;
  onPaySalary: (salaryId: string, method: PaymentMethod) => void;
  onOpenPayslip: (salary: SalaryRecord) => void;
}

const EMP_ROLES: EmployeeRole[] = [
  'Building Manager',
  'Caretaker',
  'Security Guard',
  'Cleaner',
  'Electrician',
  'Plumber',
  'Other Staff',
];

export function StaffView({ db, selectedBuildingId, onSaveEmployee, onGenerateSalaries, onPaySalary, onOpenPayslip }: StaffViewProps) {
  const [tab, setTab] = useState<'employees' | 'salaries'>('employees');
  const [salMonth, setSalMonth] = useState(currentMonthKey());
  const [adding, setAdding] = useState<Employee | null>(null);
  const sym = db.settings.currencySymbol;
  const bFilter = (id: string) => selectedBuildingId === 'ALL' || id === selectedBuildingId;

  const employees = db.employees.filter((e) => bFilter(e.buildingId));
  const salaries = db.salaries.filter((s) => bFilter(s.buildingId));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('employees')}
            className={`rounded-md px-3 py-1.5 ${tab === 'employees' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Staff Directory ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('salaries')}
            className={`rounded-md px-3 py-1.5 ${tab === 'salaries' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Salary Sheet ({salaries.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={salMonth}
            onChange={(e) => setSalMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          />
          <button
            type="button"
            onClick={() => onGenerateSalaries(salMonth)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Generate Payroll
          </button>
          <button
            type="button"
            onClick={() =>
              tab === 'employees'
                ? exportCsvTable(employees, 'employees')
                : exportCsvTable(salaries, 'salaries')
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() =>
              setAdding({
                id: generateId('EMP'),
                employeeCode: `STF-${101 + db.employees.length}`,
                buildingId: selectedBuildingId !== 'ALL' ? selectedBuildingId : db.buildings[0]?.id || '',
                name: '',
                role: 'Security Guard',
                phone: '',
                email: '',
                nidNumber: '',
                joiningDate: todayISO(),
                baseSalary: 15000,
                presentDays: 30,
                leaveDays: 0,
                active: true,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Staff
          </button>
        </div>
      </div>

      {tab === 'employees' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Employee</th>
                  <th className="px-4 py-3 text-left font-medium">Designation / Building</th>
                  <th className="px-4 py-3 text-left font-medium">Contact &amp; NID</th>
                  <th className="px-4 py-3 text-left font-medium">Attendance</th>
                  <th className="px-4 py-3 text-right font-medium">Base Salary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((e) => {
                  const b = db.buildings.find((x) => x.id === e.buildingId);
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{e.name}</div>
                        <div className="font-mono text-[11px] text-slate-400">{e.employeeCode}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>{e.role}</div>
                        <div className="text-slate-500">{b?.name || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{e.phone} · {e.email}</div>
                        <div className="font-mono text-[11px] text-slate-400">NID: {e.nidNumber}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {e.presentDays} present · {e.leaveDays} leave
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatBDT(e.baseSalary, sym)}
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
                  <th className="px-4 py-3 text-left font-medium">Employee</th>
                  <th className="px-4 py-3 text-left font-medium">Month</th>
                  <th className="px-4 py-3 text-right font-medium">Base</th>
                  <th className="px-4 py-3 text-right font-medium">Bonus</th>
                  <th className="px-4 py-3 text-right font-medium">Deductions</th>
                  <th className="px-4 py-3 text-right font-medium">Net Payable</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salaries.map((s) => {
                  const emp = db.employees.find((x) => x.id === s.employeeId);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{emp?.name || '—'}</div>
                        <div className="text-[11px] text-slate-500">{emp?.role}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatMonthLabel(s.month)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatBDT(s.baseSalary, sym)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-teal-700 tabular-nums">{formatBDT(s.bonus, sym)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-red-700 tabular-nums">
                        {formatBDT(s.advanceDeduction + s.otherDeduction, sym)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatBDT(s.netPayable, sym)}</td>
                      <td className={`px-4 py-3 text-xs font-semibold ${s.status === 'Paid' ? 'text-teal-700' : 'text-amber-700'}`}>
                        {s.status}
                        {s.receiptNumber ? <div className="font-mono text-[10px] font-normal text-slate-400">{s.receiptNumber}</div> : null}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenPayslip(s)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" /> Payslip
                          </button>
                          {s.status !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() => onPaySalary(s.id, 'Bank Transfer')}
                              className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                            >
                              Pay Salary
                            </button>
                          )}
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

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Register Staff Member</h3>
              <button type="button" onClick={() => setAdding(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveEmployee(adding);
                setAdding(null);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 col-span-2">
                  <span className="text-xs font-medium text-slate-700">Full Name *</span>
                  <input
                    required
                    value={adding.name}
                    onChange={(e) => setAdding({ ...adding, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building</span>
                  <select
                    value={adding.buildingId}
                    onChange={(e) => setAdding({ ...adding, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Designation</span>
                  <select
                    value={adding.role}
                    onChange={(e) => setAdding({ ...adding, role: e.target.value as EmployeeRole })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {EMP_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Phone *</span>
                  <input
                    required
                    value={adding.phone}
                    onChange={(e) => setAdding({ ...adding, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">NID Number</span>
                  <input
                    value={adding.nidNumber}
                    onChange={(e) => setAdding({ ...adding, nidNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Base Salary (৳)</span>
                  <input
                    type="number"
                    required
                    value={adding.baseSalary}
                    onChange={(e) => setAdding({ ...adding, baseSalary: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Joining Date</span>
                  <input
                    type="date"
                    value={adding.joiningDate}
                    onChange={(e) => setAdding({ ...adding, joiningDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setAdding(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]">
                  Save Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface ExpensesViewProps {
  db: ErpDatabase;
  role: UserRole;
  selectedBuildingId: string;
  onSaveExpense: (exp: Expense) => void;
  onUpdateApproval: (id: string, status: 'Approved' | 'Rejected') => void;
}

const EXP_CATEGORIES: ExpenseCategory[] = [
  'Maintenance',
  'Repair',
  'Lift Maintenance',
  'Generator Maintenance',
  'Painting',
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Security',
  'Staff Salary',
  'Utility',
  'Property Tax',
  'Other',
];

export function ExpensesView({ db, role, selectedBuildingId, onSaveExpense, onUpdateApproval }: ExpensesViewProps) {
  const [adding, setAdding] = useState<Expense | null>(null);
  const sym = db.settings.currencySymbol;
  const rows = db.expenses.filter((e) => selectedBuildingId === 'ALL' || e.buildingId === selectedBuildingId);
  const approvedTotal = rows.filter((e) => e.approvalStatus === 'Approved').reduce((a, b) => a + b.amount, 0);
  const pendingTotal = rows.filter((e) => e.approvalStatus === 'Pending').reduce((a, b) => a + b.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600 tabular-nums">
          Approved: <strong className="font-mono text-slate-900">{formatBDT(approvedTotal, sym)}</strong> · Pending Approval:{' '}
          <strong className="font-mono text-amber-700">{formatBDT(pendingTotal, sym)}</strong>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportCsvTable(rows, 'expenses')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() =>
              setAdding({
                id: generateId('EXP'),
                voucherNumber: generateSeqNumber('EXP', db.expenses.length),
                buildingId: selectedBuildingId !== 'ALL' ? selectedBuildingId : db.buildings[0]?.id || '',
                category: 'Maintenance',
                title: '',
                vendor: '',
                date: todayISO(),
                amount: 0,
                method: 'Bank Transfer',
                approvalStatus: isAdminRole(role) ? 'Approved' : 'Pending',
                submittedBy: isAdminRole(role) ? db.settings.ownerName : 'Building Manager',
                approvedBy: isAdminRole(role) ? db.settings.ownerName : undefined,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Expense Voucher
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Voucher</th>
                <th className="px-4 py-3 text-left font-medium">Description / Vendor</th>
                <th className="px-4 py-3 text-left font-medium">Building / Category</th>
                <th className="px-4 py-3 text-left font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 text-left font-medium">Approval</th>
                {isAdminRole(role) && <th className="px-4 py-3 text-right font-medium">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((e) => {
                const b = db.buildings.find((x) => x.id === e.buildingId);
                return (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900">{e.voucherNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{e.title}</div>
                      <div className="text-[11px] text-slate-500">{e.vendor} · {e.method}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{b?.name || '—'}</div>
                      <div className="text-slate-500">{e.category}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      {formatDate(e.date, db.settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatBDT(e.amount, sym)}</td>
                    <td className={`px-4 py-3 text-xs font-semibold ${
                      e.approvalStatus === 'Approved'
                        ? 'text-teal-700'
                        : e.approvalStatus === 'Rejected'
                        ? 'text-red-700'
                        : 'text-amber-700'
                    }`}>
                      {e.approvalStatus}
                    </td>
                    {isAdminRole(role) && (
                      <td className="px-4 py-3 text-right">
                        {e.approvalStatus === 'Pending' && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onUpdateApproval(e.id, 'Approved')}
                              className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2 py-1 text-xs font-medium text-white hover:bg-teal-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateApproval(e.id, 'Rejected')}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Record Building Expense</h3>
              <button type="button" onClick={() => setAdding(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveExpense(adding);
                setAdding(null);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 col-span-2">
                  <span className="text-xs font-medium text-slate-700">Expense Title *</span>
                  <input
                    required
                    value={adding.title}
                    onChange={(e) => setAdding({ ...adding, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building</span>
                  <select
                    value={adding.buildingId}
                    onChange={(e) => setAdding({ ...adding, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <select
                    value={adding.category}
                    onChange={(e) => setAdding({ ...adding, category: e.target.value as ExpenseCategory })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {EXP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Vendor</span>
                  <input
                    value={adding.vendor}
                    onChange={(e) => setAdding({ ...adding, vendor: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Date</span>
                  <input
                    type="date"
                    value={adding.date}
                    onChange={(e) => setAdding({ ...adding, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Amount (৳) *</span>
                  <input
                    type="number"
                    required
                    min={1}
                    value={adding.amount}
                    onChange={(e) => setAdding({ ...adding, amount: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Payment Method</span>
                  <select
                    value={adding.method}
                    onChange={(e) => setAdding({ ...adding, method: e.target.value as PaymentMethod })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setAdding(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]">
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
