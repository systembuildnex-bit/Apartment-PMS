import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { ErpDatabase, FamilyMember, Tenant } from '../../types/erp';
import {
  exportPaymentLedgerCsv,
  exportTenantDirectoryCsv,
  TenantDirectoryPdfModal,
  TenantPaymentLedgerPdfModal,
} from '../TenantReportsModals';
import { daysUntil, formatBDT, formatDate, generateId, todayISO } from '../../utils/format';

interface TenantsViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  pendingRegistrationsCount?: number;
  onOpenApprovals?: () => void;
  onSaveTenant: (tenant: Tenant, isNew: boolean) => void;
  onDeleteTenant: (id: string) => void;
  onOpenPoliceForm: (tenant: Tenant) => void;
  onRenewTenant: (
    tenantId: string,
    payload: {
      newRent: number;
      newServiceCharge: number;
      percent: number;
      effectiveDate: string;
      newAgreementEnd: string;
      note: string;
    }
  ) => void;
}

function emptyTenant(defaultBuildingId: string, defaultUnitId: string): Tenant {
  return {
    id: generateId('TEN'),
    buildingId: defaultBuildingId,
    unitId: defaultUnitId,
    fullNameEn: '',
    fullNameBn: '',
    fatherName: '',
    motherName: '',
    spouseName: '',
    nidNumber: '',
    passportNumber: '',
    dob: '',
    presentAddress: '',
    permanentAddress: '',
    previousAddress: '',
    phone: '',
    email: '',
    occupation: '',
    officeAddress: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    occupantsCount: 1,
    vehicleInfo: '',
    moveInDate: todayISO(),
    agreementStart: todayISO(),
    agreementEnd: '',
    monthlyRent: 0,
    serviceCharge: 0,
    securityDeposit: 0,
    advanceRent: 0,
    policeFormVerified: false,
    policeStation: '',
    division: 'Dhaka Metropolitan (DMP)',
    familyMembers: [],
    active: true,
  };
}

export function TenantsView({
  db,
  selectedBuildingId,
  pendingRegistrationsCount = 0,
  onOpenApprovals,
  onSaveTenant,
  onDeleteTenant,
  onOpenPoliceForm,
  onRenewTenant,
}: TenantsViewProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [renewTarget, setRenewTarget] = useState<Tenant | null>(null);
  const [renewPercent, setRenewPercent] = useState(5);
  const [renewNewRent, setRenewNewRent] = useState(0);
  const [renewServiceCharge, setRenewServiceCharge] = useState(0);
  const [renewEffectiveDate, setRenewEffectiveDate] = useState(todayISO());
  const [renewEndDate, setRenewEndDate] = useState('');
  const [renewNote, setRenewNote] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [directoryPdfOpen, setDirectoryPdfOpen] = useState(false);
  const [ledgerModalState, setLedgerModalState] = useState<{ open: boolean; tenantId: string }>({
    open: false,
    tenantId: 'ALL',
  });
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportMenuOpen]);

  const openRenew = (t: Tenant) => {
    const pct = t.escalationPercent ?? 5;
    const baseEnd = t.agreementEnd ? new Date(t.agreementEnd) : new Date();
    if (!Number.isNaN(baseEnd.getTime())) {
      baseEnd.setFullYear(baseEnd.getFullYear() + 1);
    }
    const nextEnd = !Number.isNaN(baseEnd.getTime()) ? baseEnd.toISOString().slice(0, 10) : '';
    setRenewTarget(t);
    setRenewPercent(pct);
    setRenewNewRent(Math.round(t.monthlyRent * (1 + pct / 100)));
    setRenewServiceCharge(t.serviceCharge);
    setRenewEffectiveDate(todayISO());
    setRenewEndDate(nextEnd);
    setRenewNote('');
  };

  const sym = db.settings.currencySymbol;
  const filtered = db.tenants.filter((t) => {
    if (selectedBuildingId !== 'ALL' && t.buildingId !== selectedBuildingId) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.fullNameEn.toLowerCase().includes(q) ||
      t.fullNameBn.toLowerCase().includes(q) ||
      t.phone.toLowerCase().includes(q) ||
      t.nidNumber.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q)
    );
  });

  const selectedBuilding = db.buildings.find((b) => b.id === selectedBuildingId);
  const scopeLabel =
    selectedBuildingId !== 'ALL' && selectedBuilding ? selectedBuilding.name : 'All Buildings';

  const openNew = () => {
    const bld = selectedBuildingId !== 'ALL' ? selectedBuildingId : db.buildings[0]?.id || '';
    const available = db.units.find((u) => u.buildingId === bld && u.status !== 'Occupied') || db.units.find((u) => u.buildingId === bld);
    const t = emptyTenant(bld, available?.id || '');
    if (available) {
      t.monthlyRent = available.monthlyRent;
      t.serviceCharge = available.serviceCharge;
      t.securityDeposit = available.securityDeposit;
    }
    setIsNew(true);
    setEditing(t);
  };

  const addFamilyMember = () => {
    if (!editing) return;
    const member: FamilyMember = {
      id: generateId('FM'),
      name: '',
      relation: '',
      age: '',
      occupation: '',
      phone: '',
    };
    setEditing({ ...editing, familyMembers: [...editing.familyMembers, member] });
  };

  return (
    <div className="space-y-5">
      {pendingRegistrationsCount > 0 && onOpenApprovals && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-medium">
            <Clock className="h-4 w-4 text-amber-600" />
            <span>
              {pendingRegistrationsCount} new tenant registration{pendingRegistrationsCount === 1 ? '' : 's'} awaiting System Administrator approval.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenApprovals}
            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Review &amp; Approve
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, NID, phone, email..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-expanded={exportMenuOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export Reports <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-400">
                  Scope: {scopeLabel} ({filtered.length} tenant{filtered.length === 1 ? '' : 's'})
                </div>
                <div className="mt-1 space-y-1">
                  <div className="px-2.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Tenant Directory
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      setDirectoryPdfOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#0F2342]" /> Directory — Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      exportTenantDirectoryCsv(filtered, db, scopeLabel);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-teal-700" /> Directory — Download CSV
                  </button>
                </div>
                <div className="my-1.5 border-t border-slate-100" />
                <div className="space-y-1">
                  <div className="px-2.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Payment Ledger
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      setLedgerModalState({ open: true, tenantId: 'ALL' });
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#0F2342]" /> Payment Ledger — Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      exportPaymentLedgerCsv(filtered, db, scopeLabel);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-teal-700" /> Payment Ledger — Download CSV
                  </button>
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Plus className="h-3.5 w-3.5" /> Register Tenant
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Tenant</th>
                <th className="px-4 py-3 text-left font-medium">Building / Unit</th>
                <th className="px-4 py-3 text-left font-medium">Contact &amp; NID</th>
                <th className="px-4 py-3 text-left font-medium">Agreement</th>
                <th className="px-4 py-3 text-right font-medium">Rent</th>
                <th className="px-4 py-3 text-left font-medium">Police Form</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => {
                const b = db.buildings.find((x) => x.id === t.buildingId);
                const u = db.units.find((x) => x.id === t.unitId);
                return (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{t.fullNameEn}</div>
                      <div className="text-xs text-slate-500">{t.fullNameBn} · {t.occupation}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div className="font-medium">{b?.name || '—'}</div>
                      <div className="text-slate-500">Unit {u?.unitNumber || '—'} · {t.occupantsCount} occupants</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{t.phone} · {t.email}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">NID: {t.nidNumber}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      <div>{formatDate(t.agreementStart, db.settings.dateFormat)}</div>
                      <div className="text-slate-400">to {formatDate(t.agreementEnd, db.settings.dateFormat)}</div>
                      {(() => {
                        const dl = daysUntil(t.agreementEnd);
                        if (dl !== null && dl < 0) {
                          return <div className="mt-0.5 font-medium text-red-700">Expired ({Math.abs(dl)}d ago)</div>;
                        }
                        if (dl !== null && dl <= 60) {
                          return <div className="mt-0.5 font-medium text-amber-700">Renews in {dl}d</div>;
                        }
                        return null;
                      })()}
                      {(t.escalationHistory?.length ?? 0) > 0 && (
                        <div className="mt-0.5 text-[11px] text-teal-700">
                          {t.escalationHistory!.length} escalation(s) · {t.escalationPercent ?? 5}%/yr
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                      {formatBDT(t.monthlyRent, sym)}
                      <div className="text-[11px] text-slate-400 font-normal">+{formatBDT(t.serviceCharge, sym)} svc</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className={t.policeFormVerified ? 'font-medium text-teal-700' : 'font-medium text-amber-700'}>
                        {t.policeFormVerified ? 'Verified' : 'Pending'}
                      </span>
                      <div className="text-[11px] text-slate-400">{t.policeStation || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setLedgerModalState({ open: true, tenantId: t.id })}
                          title="Export Tenant Payment Ledger (PDF / CSV)"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-teal-700" /> Ledger
                        </button>
                        <button
                          type="button"
                          onClick={() => openRenew(t)}
                          title="Renew & Escalate Rent"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <TrendingUp className="h-3.5 w-3.5 text-[#0F2342]" /> Renew
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPoliceForm(t)}
                          title="BD Police Tenant Form"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-3.5 w-3.5 text-teal-700" /> Form
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setEditing(t);
                          }}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit tenant"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTenant(t.id)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title="Delete tenant"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No tenants found. Click &ldquo;Register Tenant&rdquo; to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registration Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {isNew ? 'Register Tenant & BD Police Form Info' : `Edit Tenant — ${editing.fullNameEn}`}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="overflow-y-auto p-6 space-y-5 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveTenant(editing, isNew);
                setEditing(null);
              }}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Full Name (English) *</span>
                  <input
                    required
                    value={editing.fullNameEn}
                    onChange={(e) => setEditing({ ...editing, fullNameEn: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Full Name (বাংলা)</span>
                  <input
                    value={editing.fullNameBn}
                    onChange={(e) => setEditing({ ...editing, fullNameBn: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">NID Number *</span>
                  <input
                    required
                    value={editing.nidNumber}
                    onChange={(e) => setEditing({ ...editing, nidNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building *</span>
                  <select
                    required
                    value={editing.buildingId}
                    onChange={(e) => {
                      const nextBld = e.target.value;
                      const firstUnit = db.units.find((u) => u.buildingId === nextBld);
                      setEditing({
                        ...editing,
                        buildingId: nextBld,
                        unitId: firstUnit?.id || '',
                        monthlyRent: firstUnit?.monthlyRent ?? editing.monthlyRent,
                        serviceCharge: firstUnit?.serviceCharge ?? editing.serviceCharge,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Unit / Flat *</span>
                  <select
                    required
                    value={editing.unitId}
                    onChange={(e) => {
                      const u = db.units.find((x) => x.id === e.target.value);
                      setEditing({
                        ...editing,
                        unitId: e.target.value,
                        monthlyRent: u?.monthlyRent ?? editing.monthlyRent,
                        serviceCharge: u?.serviceCharge ?? editing.serviceCharge,
                        securityDeposit: u?.securityDeposit ?? editing.securityDeposit,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.units
                      .filter((u) => u.buildingId === editing.buildingId)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitNumber} ({u.status})
                        </option>
                      ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Passport Number (Optional)</span>
                  <input
                    value={editing.passportNumber || ''}
                    onChange={(e) => setEditing({ ...editing, passportNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Father&apos;s Name</span>
                  <input
                    value={editing.fatherName}
                    onChange={(e) => setEditing({ ...editing, fatherName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Mother&apos;s Name</span>
                  <input
                    value={editing.motherName}
                    onChange={(e) => setEditing({ ...editing, motherName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Spouse Name</span>
                  <input
                    value={editing.spouseName}
                    onChange={(e) => setEditing({ ...editing, spouseName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Mobile Number *</span>
                  <input
                    required
                    value={editing.phone}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Email Address *</span>
                  <input
                    required
                    type="email"
                    value={editing.email}
                    onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Date of Birth</span>
                  <input
                    type="date"
                    value={editing.dob}
                    onChange={(e) => setEditing({ ...editing, dob: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Occupation</span>
                  <input
                    value={editing.occupation}
                    onChange={(e) => setEditing({ ...editing, occupation: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">Office Address</span>
                  <input
                    value={editing.officeAddress}
                    onChange={(e) => setEditing({ ...editing, officeAddress: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 sm:col-span-3">
                  <span className="text-xs font-medium text-slate-700">Present Address</span>
                  <input
                    value={editing.presentAddress}
                    onChange={(e) => setEditing({ ...editing, presentAddress: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">Permanent Address</span>
                  <input
                    value={editing.permanentAddress}
                    onChange={(e) => setEditing({ ...editing, permanentAddress: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Previous Address</span>
                  <input
                    value={editing.previousAddress}
                    onChange={(e) => setEditing({ ...editing, previousAddress: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Emergency Contact Name</span>
                  <input
                    value={editing.emergencyContactName}
                    onChange={(e) => setEditing({ ...editing, emergencyContactName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Relation</span>
                  <input
                    value={editing.emergencyContactRelation}
                    onChange={(e) => setEditing({ ...editing, emergencyContactRelation: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Emergency Phone</span>
                  <input
                    value={editing.emergencyContactPhone}
                    onChange={(e) => setEditing({ ...editing, emergencyContactPhone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Police Division</span>
                  <input
                    value={editing.division}
                    onChange={(e) => setEditing({ ...editing, division: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Police Station / Thana</span>
                  <input
                    value={editing.policeStation}
                    onChange={(e) => setEditing({ ...editing, policeStation: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Vehicle Information</span>
                  <input
                    value={editing.vehicleInfo}
                    onChange={(e) => setEditing({ ...editing, vehicleInfo: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Monthly Rent (৳)</span>
                  <input
                    type="number"
                    value={editing.monthlyRent}
                    onChange={(e) => setEditing({ ...editing, monthlyRent: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Service Charge (৳)</span>
                  <input
                    type="number"
                    value={editing.serviceCharge}
                    onChange={(e) => setEditing({ ...editing, serviceCharge: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Security Deposit (৳)</span>
                  <input
                    type="number"
                    value={editing.securityDeposit}
                    onChange={(e) => setEditing({ ...editing, securityDeposit: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Agreement Start</span>
                  <input
                    type="date"
                    value={editing.agreementStart}
                    onChange={(e) => setEditing({ ...editing, agreementStart: e.target.value, moveInDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Agreement End</span>
                  <input
                    type="date"
                    value={editing.agreementEnd}
                    onChange={(e) => setEditing({ ...editing, agreementEnd: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Annual Escalation %</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={50}
                    value={editing.escalationPercent ?? 5}
                    onChange={(e) => setEditing({ ...editing, escalationPercent: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={editing.policeFormVerified}
                    onChange={(e) => setEditing({ ...editing, policeFormVerified: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  BD Police Form Verified
                </label>
              </div>

              {/* Family members */}
              <div className="border-t border-slate-200 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">Family Members</span>
                  <button
                    type="button"
                    onClick={addFamilyMember}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800"
                  >
                    + Add family member
                  </button>
                </div>
                <div className="space-y-2">
                  {editing.familyMembers.map((fm, idx) => (
                    <div key={fm.id} className="grid grid-cols-5 gap-2">
                      <input
                        placeholder="Name"
                        value={fm.name}
                        onChange={(e) => {
                          const next = [...editing.familyMembers];
                          next[idx] = { ...fm, name: e.target.value };
                          setEditing({ ...editing, familyMembers: next });
                        }}
                        className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <input
                        placeholder="Relation"
                        value={fm.relation}
                        onChange={(e) => {
                          const next = [...editing.familyMembers];
                          next[idx] = { ...fm, relation: e.target.value };
                          setEditing({ ...editing, familyMembers: next });
                        }}
                        className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <input
                        placeholder="Age"
                        value={fm.age}
                        onChange={(e) => {
                          const next = [...editing.familyMembers];
                          next[idx] = { ...fm, age: e.target.value };
                          setEditing({ ...editing, familyMembers: next });
                        }}
                        className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <input
                        placeholder="Occupation"
                        value={fm.occupation}
                        onChange={(e) => {
                          const next = [...editing.familyMembers];
                          next[idx] = { ...fm, occupation: e.target.value };
                          setEditing({ ...editing, familyMembers: next });
                        }}
                        className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <div className="flex gap-1">
                        <input
                          placeholder="Phone"
                          value={fm.phone}
                          onChange={(e) => {
                            const next = [...editing.familyMembers];
                            next[idx] = { ...fm, phone: e.target.value };
                            setEditing({ ...editing, familyMembers: next });
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              familyMembers: editing.familyMembers.filter((m) => m.id !== fm.id),
                            })
                          }
                          className="px-1.5 text-slate-400 hover:text-red-600"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Save Tenant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rent Escalation & Agreement Renewal Modal */}
      {renewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Renew Agreement &amp; Escalate Rent
                </h3>
                <p className="text-xs text-slate-500">{renewTarget.fullNameEn}</p>
              </div>
              <button type="button" onClick={() => setRenewTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="overflow-y-auto p-6 space-y-5 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onRenewTenant(renewTarget.id, {
                  newRent: renewNewRent,
                  newServiceCharge: renewServiceCharge,
                  percent: renewPercent,
                  effectiveDate: renewEffectiveDate,
                  newAgreementEnd: renewEndDate,
                  note: renewNote.trim(),
                });
                setRenewTarget(null);
              }}
            >
              <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
                <div>
                  <div className="text-slate-500">Current Monthly Rent</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatBDT(renewTarget.monthlyRent, sym)}
                  </div>
                  <div className="text-slate-500">Service: {formatBDT(renewTarget.serviceCharge, sym)}</div>
                </div>
                <div>
                  <div className="text-slate-500">Current Agreement End</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatDate(renewTarget.agreementEnd, db.settings.dateFormat)}
                  </div>
                  <div className="text-slate-500">
                    Delta: <span className="font-semibold text-teal-700">+{formatBDT(renewNewRent - renewTarget.monthlyRent, sym)}</span> / mo
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Escalation Percent (%)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={50}
                    value={renewPercent}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      setRenewPercent(pct);
                      setRenewNewRent(Math.round(renewTarget.monthlyRent * (1 + pct / 100)));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">New Monthly Rent ({sym}) *</span>
                  <input
                    required
                    type="number"
                    min={0}
                    value={renewNewRent}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRenewNewRent(val);
                      if (renewTarget.monthlyRent > 0) {
                        setRenewPercent(Number((((val - renewTarget.monthlyRent) / renewTarget.monthlyRent) * 100).toFixed(2)));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Service Charge ({sym})</span>
                  <input
                    type="number"
                    min={0}
                    value={renewServiceCharge}
                    onChange={(e) => setRenewServiceCharge(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Effective Date *</span>
                  <input
                    required
                    type="date"
                    value={renewEffectiveDate}
                    onChange={(e) => setRenewEffectiveDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">New Agreement End Date *</span>
                  <input
                    required
                    type="date"
                    value={renewEndDate}
                    onChange={(e) => setRenewEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">Renewal Note / Clause</span>
                  <input
                    value={renewNote}
                    onChange={(e) => setRenewNote(e.target.value)}
                    placeholder="e.g., Standard annual lease renewal signed on stamp paper"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              {(renewTarget.escalationHistory?.length ?? 0) > 0 && (
                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <div className="text-xs font-semibold text-slate-800">Escalation History</div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium">Effective</th>
                          <th className="px-3 py-2 text-right font-medium">Previous</th>
                          <th className="px-3 py-2 text-right font-medium">New Rent</th>
                          <th className="px-3 py-2 text-right font-medium">Change</th>
                          <th className="px-3 py-2 text-left font-medium">Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {renewTarget.escalationHistory!.map((h) => (
                          <tr key={h.id}>
                            <td className="px-3 py-2 tabular-nums">{formatDate(h.effectiveDate, db.settings.dateFormat)}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(h.previousRent, sym)}</td>
                            <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{formatBDT(h.newRent, sym)}</td>
                            <td className="px-3 py-2 text-right font-mono text-teal-700 tabular-nums">+{h.percent}%</td>
                            <td className="px-3 py-2 text-slate-500">{h.note || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setRenewTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Apply Renewal &amp; Escalation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TenantDirectoryPdfModal
        open={directoryPdfOpen}
        tenants={filtered}
        db={db}
        scopeLabel={scopeLabel}
        onClose={() => setDirectoryPdfOpen(false)}
      />

      {ledgerModalState.open && (
        <TenantPaymentLedgerPdfModal
          open={ledgerModalState.open}
          tenants={filtered}
          initialTenantId={ledgerModalState.tenantId}
          db={db}
          scopeLabel={scopeLabel}
          onClose={() => setLedgerModalState({ open: false, tenantId: 'ALL' })}
        />
      )}
    </div>
  );
}
