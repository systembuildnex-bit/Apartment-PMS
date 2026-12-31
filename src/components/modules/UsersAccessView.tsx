import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import { ErpDatabase, Tenant, UserRole } from '../../types/erp';
import {
  AuthAccount,
  approveTenantRegistration,
  changeOwnPassword,
  createManagedUser,
  deleteManagedUser,
  listManagedUsers,
  rejectTenantRegistration,
  updateManagedUser,
} from '../../services/userAccounts';
import { generateId, todayISO } from '../../utils/format';

interface UsersAccessViewProps {
  db: ErpDatabase;
  currentUser: AuthAccount | null;
  activeRole: UserRole;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onSaveTenant?: (tenant: Tenant, isNew: boolean) => void;
  onPendingCountChange?: (count: number) => void;
  onRecordApprovalAudit?: (action: string, details: string) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin (System)',
  function_admin: 'Function Admin (Property)',
  manager: 'Building Manager',
  caretaker: 'Caretaker',
  accountant: 'Accountant',
  tenant: 'Tenant',
};

export function UsersAccessView({
  db,
  currentUser,
  activeRole,
  onNotify,
  onSaveTenant,
  onPendingCountChange,
  onRecordApprovalAudit,
}: UsersAccessViewProps) {
  const [accounts, setAccounts] = useState<AuthAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filterRole, setFilterRole] = useState<string>('ALL');

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>(
    activeRole === 'super_admin' ? 'function_admin' : 'manager'
  );
  const [newPassword, setNewPassword] = useState('');
  const [newPropertyLabel, setNewPropertyLabel] = useState('');
  const [newBuildingId, setNewBuildingId] = useState(db.buildings[0]?.id || '');
  const [newTenantId, setNewTenantId] = useState(db.tenants[0]?.id || '');
  const [formBusy, setFormBusy] = useState(false);

  const [editing, setEditing] = useState<AuthAccount | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('manager');
  const [editBuildingId, setEditBuildingId] = useState('');
  const [editTenantId, setEditTenantId] = useState('');
  const [editPropertyLabel, setEditPropertyLabel] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editNewPassword, setEditNewPassword] = useState('');

  // Approval / rejection modals (Super Admin only)
  const [approving, setApproving] = useState<AuthAccount | null>(null);
  const [approveMode, setApproveMode] = useState<'create' | 'link' | 'login_only'>('create');
  const [approveBuildingId, setApproveBuildingId] = useState(db.buildings[0]?.id || '');
  const [approveUnitId, setApproveUnitId] = useState('');
  const [approveTenantId, setApproveTenantId] = useState(db.tenants[0]?.id || '');

  const [rejecting, setRejecting] = useState<AuthAccount | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [ownCurrentPw, setOwnCurrentPw] = useState('');
  const [ownNewPw, setOwnNewPw] = useState('');
  const [ownConfirmPw, setOwnConfirmPw] = useState('');
  const [ownPwBusy, setOwnPwBusy] = useState(false);

  const isSuperAdmin = currentUser?.role === 'super_admin';
  const assignableRoles: UserRole[] = isSuperAdmin
    ? ['function_admin', 'manager', 'caretaker', 'accountant', 'tenant', 'super_admin']
    : ['manager', 'caretaker', 'accountant', 'tenant'];

  const refreshUsers = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listManagedUsers();
      setAccounts(list);
      const pendingCount = list.filter((a) => a.approvalStatus === 'pending').length;
      onPendingCountChange?.(pendingCount);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load managed accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUsers();
  }, [currentUser?.id]);

  const openCreateModal = () => {
    setNewName('');
    setNewEmail('');
    setNewRole(isSuperAdmin ? 'function_admin' : 'manager');
    setNewPassword('');
    setNewPropertyLabel('');
    setNewBuildingId(db.buildings[0]?.id || '');
    setNewTenantId(db.tenants[0]?.id || '');
    setShowCreate(true);
  };

  const openEditModal = (acc: AuthAccount) => {
    setEditing(acc);
    setEditName(acc.name);
    setEditEmail(acc.email);
    setEditRole(acc.role);
    setEditBuildingId(acc.buildingId || db.buildings[0]?.id || '');
    setEditTenantId(acc.tenantId || db.tenants[0]?.id || '');
    setEditPropertyLabel(acc.propertyLabel || '');
    setEditActive(acc.active);
    setEditNewPassword('');
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormBusy(true);
    try {
      await createManagedUser({
        name: newName.trim(),
        email: newEmail.trim(),
        role: newRole,
        password: newPassword,
        propertyLabel: newPropertyLabel.trim() || undefined,
        buildingId: newRole === 'manager' || newRole === 'caretaker' ? newBuildingId : undefined,
        tenantId: newRole === 'tenant' ? newTenantId : undefined,
        active: true,
      });
      setShowCreate(false);
      onNotify(`Created ${ROLE_LABELS[newRole]} account for ${newEmail.trim()}.`);
      await refreshUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create user.', 'error');
    } finally {
      setFormBusy(false);
    }
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormBusy(true);
    try {
      await updateManagedUser(editing.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        role: editRole,
        propertyLabel: editPropertyLabel.trim() || undefined,
        buildingId: editRole === 'manager' || editRole === 'caretaker' ? editBuildingId : undefined,
        tenantId: editRole === 'tenant' ? editTenantId : undefined,
        active: editActive,
        newPassword: editNewPassword || undefined,
      });
      setEditing(null);
      onNotify(
        editNewPassword
          ? `Updated ${editEmail.trim()} and reset login password.`
          : `Updated account for ${editEmail.trim()}.`
      );
      await refreshUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update account.', 'error');
    } finally {
      setFormBusy(false);
    }
  };

  const handleToggleActive = async (acc: AuthAccount) => {
    try {
      await updateManagedUser(acc.id, { active: !acc.active });
      onNotify(acc.active ? `Disabled ${acc.email}.` : `Reactivated ${acc.email}.`);
      await refreshUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to change account status.', 'error');
    }
  };

  const handleDelete = async (acc: AuthAccount) => {
    try {
      await deleteManagedUser(acc.id);
      onNotify(`Deleted account ${acc.email}.`);
      await refreshUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete account.', 'error');
    }
  };

  const handleOwnPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (ownNewPw.length < 8) {
      onNotify('New password must be at least 8 characters long.', 'error');
      return;
    }
    if (ownNewPw !== ownConfirmPw) {
      onNotify('New passwords do not match.', 'error');
      return;
    }
    setOwnPwBusy(true);
    try {
      await changeOwnPassword(ownCurrentPw, ownNewPw);
      setOwnCurrentPw('');
      setOwnNewPw('');
      setOwnConfirmPw('');
      onNotify('Your login password has been updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Password change failed.', 'error');
    } finally {
      setOwnPwBusy(false);
    }
  };

  const openApproveModal = (acc: AuthAccount) => {
    const defaultBld = acc.buildingId || db.buildings[0]?.id || '';
    const vacantUnit =
      db.units.find((u) => u.buildingId === defaultBld && u.status !== 'Occupied') ||
      db.units.find((u) => u.buildingId === defaultBld);
    const matchingTenant = db.tenants.find(
      (t) =>
        (acc.tenantId && t.id === acc.tenantId) ||
        t.email.trim().toLowerCase() === acc.email.trim().toLowerCase()
    );
    setApproving(acc);
    setApproveBuildingId(defaultBld);
    setApproveUnitId(vacantUnit?.id || '');
    setApproveTenantId(matchingTenant?.id || db.tenants[0]?.id || '');
    setApproveMode(matchingTenant ? 'link' : onSaveTenant && db.buildings.length > 0 ? 'create' : 'login_only');
  };

  const handleConfirmApprove = async (e: FormEvent) => {
    e.preventDefault();
    if (!approving) return;
    setFormBusy(true);
    try {
      let linkedTenantId = approving.tenantId;
      let linkedBuildingId = approveBuildingId || undefined;
      let propertyLabel = approving.propertyLabel;

      if (approveMode === 'create' && onSaveTenant && approveBuildingId) {
        const selectedUnit = db.units.find((u) => u.id === approveUnitId);
        const selectedBuilding = db.buildings.find((b) => b.id === approveBuildingId);
        const newTenantRecord: Tenant = {
          id: generateId('TEN'),
          buildingId: approveBuildingId,
          unitId: selectedUnit?.id || '',
          fullNameEn: approving.name,
          fullNameBn: '',
          fatherName: '',
          motherName: '',
          spouseName: '',
          nidNumber: approving.nidNumber || '',
          dob: '',
          presentAddress: '',
          permanentAddress: '',
          previousAddress: '',
          phone: approving.phone || '',
          email: approving.email,
          occupation: '',
          officeAddress: '',
          emergencyContactName: '',
          emergencyContactRelation: '',
          emergencyContactPhone: '',
          occupantsCount: 1,
          vehicleInfo: '',
          moveInDate: approving.requestedMoveInDate || todayISO(),
          agreementStart: approving.requestedMoveInDate || todayISO(),
          agreementEnd: '',
          monthlyRent: selectedUnit?.monthlyRent || 0,
          serviceCharge: selectedUnit?.serviceCharge || 0,
          securityDeposit: selectedUnit?.securityDeposit || 0,
          advanceRent: 0,
          policeFormVerified: false,
          policeStation: '',
          division: 'Dhaka Metropolitan (DMP)',
          familyMembers: [],
          active: true,
        };
        onSaveTenant(newTenantRecord, true);
        linkedTenantId = newTenantRecord.id;
        propertyLabel = selectedBuilding
          ? `${selectedBuilding.name}${selectedUnit ? ` · ${selectedUnit.unitNumber}` : ''}`
          : propertyLabel;
      } else if (approveMode === 'link' && approveTenantId) {
        const existingTenant = db.tenants.find((t) => t.id === approveTenantId);
        linkedTenantId = approveTenantId;
        linkedBuildingId = existingTenant?.buildingId || linkedBuildingId;
        const bld = db.buildings.find((b) => b.id === linkedBuildingId);
        propertyLabel = bld ? bld.name : propertyLabel;
      }

      await approveTenantRegistration(approving.id, {
        buildingId: linkedBuildingId,
        tenantId: linkedTenantId,
        propertyLabel,
      });

      onRecordApprovalAudit?.(
        'Tenant Registration Approved',
        `Approved ${approving.name} (${approving.email})${linkedTenantId ? ` · Tenant ID ${linkedTenantId}` : ''}`
      );
      onNotify(`Approved tenant registration for ${approving.name}. They can now sign in.`);
      setApproving(null);
      await refreshUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed.', 'error');
    } finally {
      setFormBusy(false);
    }
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejecting) return;
    setFormBusy(true);
    try {
      await rejectTenantRegistration(rejecting.id, rejectReason.trim() || undefined);
      onRecordApprovalAudit?.(
        'Tenant Registration Rejected',
        `Rejected ${rejecting.name} (${rejecting.email})${rejectReason.trim() ? ` · Reason: ${rejectReason.trim()}` : ''}`
      );
      onNotify(`Rejected tenant registration for ${rejecting.name}.`);
      setRejecting(null);
      setRejectReason('');
      await refreshUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Rejection failed.', 'error');
    } finally {
      setFormBusy(false);
    }
  };

  const pendingRegistrations = accounts.filter((a) => a.approvalStatus === 'pending');
  const visibleAccounts = accounts.filter((a) => {
    if (filterRole === 'ALL') return true;
    if (filterRole === 'PENDING') return a.approvalStatus === 'pending';
    if (filterRole === 'REJECTED') return a.approvalStatus === 'rejected';
    return a.role === filterRole;
  });
  const superAdminCount = accounts.filter((a) => a.role === 'super_admin').length;
  const functionAdminCount = accounts.filter((a) => a.role === 'function_admin').length;
  const staffAndTenantCount = accounts.filter(
    (a) => a.role !== 'super_admin' && a.role !== 'function_admin' && a.approvalStatus !== 'pending'
  ).length;

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div className={`grid grid-cols-1 gap-4 ${isSuperAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Your Access Level</div>
          <div className="mt-1.5 flex items-center gap-2 text-lg font-semibold text-[#0F2342]">
            <ShieldCheck className="h-5 w-5 text-teal-700" />
            {ROLE_LABELS[currentUser?.role || activeRole]}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {isSuperAdmin
              ? 'Approve new tenant registrations and manage all accounts across the system.'
              : 'Create your own property roles (Manager, Caretaker, Accountant, Tenant) and set login passwords.'}
          </div>
        </div>
        {isSuperAdmin && (
          <div
            className={`rounded-xl border p-5 ${
              pendingRegistrations.length > 0
                ? 'border-amber-200 bg-amber-50/70'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="text-xs font-medium text-slate-600">Pending Tenant Approvals</div>
            <div className="mt-1.5 flex items-center gap-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              <Clock className={`h-5 w-5 ${pendingRegistrations.length > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
              {pendingRegistrations.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {pendingRegistrations.length > 0
                ? 'Awaiting System Admin review below'
                : 'All tenant registrations reviewed'}
            </div>
          </div>
        )}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Admin Accounts</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {superAdminCount + functionAdminCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {superAdminCount} Super Admin · {functionAdminCount} Function Admin
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Property Users &amp; Tenants</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {staffAndTenantCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Managers, caretakers, accountants &amp; approved tenants
          </div>
        </div>
      </div>

      {/* System Admin Pending Tenant Registration Approval Queue */}
      {isSuperAdmin && pendingRegistrations.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/70 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-amber-600" />
                Pending Tenant Registrations ({pendingRegistrations.length})
              </h2>
              <p className="text-xs text-slate-600">
                Verify applicant details before granting tenant portal access and linking a building unit.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Applicant</th>
                  <th className="px-4 py-3 text-left font-medium">Mobile &amp; NID</th>
                  <th className="px-4 py-3 text-left font-medium">Requested Unit / Move-in</th>
                  <th className="px-4 py-3 text-left font-medium">Submitted</th>
                  <th className="px-4 py-3 text-right font-medium">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingRegistrations.map((reg) => (
                  <tr key={reg.id} className="hover:bg-amber-50/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{reg.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{reg.email}</div>
                      {reg.registrationNotes && (
                        <div className="mt-1 max-w-xs truncate text-[11px] text-slate-600" title={reg.registrationNotes}>
                          Note: {reg.registrationNotes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-mono text-[11px]">{reg.phone || '—'}</div>
                      <div className="font-mono text-[11px] text-slate-500">NID: {reg.nidNumber || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{reg.requestedUnit || 'Not specified'}</div>
                      {reg.requestedMoveInDate && (
                        <div className="text-[11px] text-slate-500">Move-in: {reg.requestedMoveInDate}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500 tabular-nums">
                      {new Date(reg.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openApproveModal(reg)}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejecting(reg);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Managed Accounts Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {isSuperAdmin
                ? 'All System Users & Function Admins'
                : 'My Property Users & Login Credentials'}
            </h2>
            <p className="text-xs text-slate-500">
              Passwords are stored only as salted cryptographic hashes on the server and are never shown in plain text.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Roles &amp; Statuses</option>
              {isSuperAdmin && <option value="PENDING">Pending Approval ({pendingRegistrations.length})</option>}
              {isSuperAdmin && <option value="REJECTED">Rejected Registrations</option>}
              {isSuperAdmin && <option value="super_admin">Super Admin</option>}
              <option value="function_admin">Function Admin</option>
              <option value="manager">Building Manager</option>
              <option value="caretaker">Caretaker</option>
              <option value="accountant">Accountant</option>
              <option value="tenant">Tenant</option>
            </select>
            <button
              type="button"
              onClick={refreshUsers}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Plus className="h-3.5 w-3.5" />
              {isSuperAdmin ? 'Create Admin / User' : 'Create Property User'}
            </button>
          </div>
        </div>

        {loadError && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            {loadError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">User / Email</th>
                <th className="px-4 py-3 text-left font-medium">Role</th>
                <th className="px-4 py-3 text-left font-medium">Property / Scope Lock</th>
                <th className="px-4 py-3 text-left font-medium">Auth Method</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading user accounts...
                  </td>
                </tr>
              ) : visibleAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No matching accounts found. Click the Create button above to add one.
                  </td>
                </tr>
              ) : (
                visibleAccounts.map((acc) => {
                  const b = db.buildings.find((x) => x.id === acc.buildingId);
                  const t = db.tenants.find((x) => x.id === acc.tenantId);
                  const isSelf = acc.id === currentUser?.id;
                  const scopeLabel =
                    acc.role === 'super_admin'
                      ? 'System Wide (All Properties)'
                      : acc.role === 'function_admin'
                      ? acc.propertyLabel || 'Property Workspace Admin'
                      : acc.role === 'accountant'
                      ? 'All Property Finances'
                      : acc.role === 'tenant'
                      ? `Tenant: ${t?.fullNameEn || acc.tenantId || 'Unlinked'}`
                      : `Building: ${b?.name || acc.buildingId || 'Unassigned'}`;

                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {acc.name} {isSelf && <span className="font-normal text-teal-700">(You)</span>}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">{acc.email}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{ROLE_LABELS[acc.role]}</td>
                      <td className="px-4 py-3 text-slate-600">{scopeLabel}</td>
                      <td className="px-4 py-3 capitalize text-slate-600">{acc.authProvider}</td>
                      <td className="px-4 py-3">
                        {acc.approvalStatus === 'pending' ? (
                          <span className="font-medium text-amber-700">Pending Approval</span>
                        ) : acc.approvalStatus === 'rejected' ? (
                          <div>
                            <span className="font-medium text-red-700">Rejected</span>
                            {acc.rejectionReason && (
                              <div className="text-[10px] text-slate-500 max-w-[160px] truncate" title={acc.rejectionReason}>
                                {acc.rejectionReason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className={acc.active ? 'font-medium text-teal-700' : 'font-medium text-slate-400'}>
                            {acc.active ? 'Active' : 'Disabled'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isSuperAdmin && (acc.approvalStatus === 'pending' || acc.approvalStatus === 'rejected') && (
                            <button
                              type="button"
                              onClick={() => openApproveModal(acc)}
                              title="Approve registration"
                              className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2 py-1 font-medium text-white hover:bg-teal-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(acc)}
                            title="Edit role & reset password"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit / PW
                          </button>
                          {!isSelf && (
                            <>
                              {acc.approvalStatus !== 'pending' && acc.approvalStatus !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(acc)}
                                  title={acc.active ? 'Disable login' : 'Enable login'}
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                >
                                  {acc.active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDelete(acc)}
                                title="Delete account"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Self Password Management */}
      {currentUser && currentUser.id !== 'ENV-SUPER-ADMIN' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-teal-700" />
            Change My Login Password
          </div>
          <form onSubmit={handleOwnPasswordSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-4 text-sm">
            {currentUser.authProvider === 'password' && (
              <input
                required
                type="password"
                value={ownCurrentPw}
                onChange={(e) => setOwnCurrentPw(e.target.value)}
                placeholder="Current password"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            )}
            <input
              required
              type="password"
              minLength={8}
              value={ownNewPw}
              onChange={(e) => setOwnNewPw(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              type="password"
              minLength={8}
              value={ownConfirmPw}
              onChange={(e) => setOwnConfirmPw(e.target.value)}
              placeholder="Confirm new password"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={ownPwBusy}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {ownPwBusy ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      )}

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {isSuperAdmin ? 'Create Admin or Property User' : 'Create Property User & Login PW'}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-4 p-6 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Full Name *</span>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Login Email *</span>
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Role *</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>

              {newRole === 'function_admin' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Property / Portfolio Name</span>
                  <input
                    value={newPropertyLabel}
                    onChange={(e) => setNewPropertyLabel(e.target.value)}
                    placeholder="e.g., Greenview Holdings"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              )}

              {(newRole === 'manager' || newRole === 'caretaker') && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Assigned Building *</span>
                  <select
                    required
                    value={newBuildingId}
                    onChange={(e) => setNewBuildingId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {newRole === 'tenant' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Linked Tenant Profile *</span>
                  <select
                    required
                    value={newTenantId}
                    onChange={(e) => setNewTenantId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullNameEn}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Login Password (min 8 chars) *</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059] disabled:opacity-60"
                >
                  {formBusy ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Reset Password Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Edit User &amp; Reset Password</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-4 p-6 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Full Name *</span>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Email *</span>
                <input
                  required
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Role *</span>
                <select
                  value={editRole}
                  disabled={!isSuperAdmin && editing.id === currentUser?.id}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                >
                  {(isSuperAdmin
                    ? assignableRoles
                    : editing.id === currentUser?.id
                    ? ['function_admin' as UserRole]
                    : assignableRoles
                  ).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>

              {editRole === 'function_admin' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Property / Portfolio Name</span>
                  <input
                    value={editPropertyLabel}
                    onChange={(e) => setEditPropertyLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              )}

              {(editRole === 'manager' || editRole === 'caretaker') && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Assigned Building *</span>
                  <select
                    required
                    value={editBuildingId}
                    onChange={(e) => setEditBuildingId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {editRole === 'tenant' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Linked Tenant Profile *</span>
                  <select
                    required
                    value={editTenantId}
                    onChange={(e) => setEditTenantId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullNameEn}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Reset Login Password (optional, min 8 chars)</span>
                <input
                  type="password"
                  minLength={8}
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="Leave blank to keep existing password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              {editing.id !== currentUser?.id && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Account Active (unchecked immediately revokes active sessions)
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059] disabled:opacity-60"
                >
                  {formBusy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* System Admin Approve Tenant Registration Modal */}
      {approving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Approve Tenant Registration</h3>
              <button type="button" onClick={() => setApproving(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmApprove} className="space-y-4 p-6 text-sm">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <div className="font-semibold text-slate-900">{approving.name}</div>
                <div className="font-mono text-slate-600">{approving.email}</div>
                <div className="text-slate-600">
                  Mobile: {approving.phone || '—'} · NID: {approving.nidNumber || '—'}
                </div>
                {approving.requestedUnit && (
                  <div className="text-slate-600">Requested: {approving.requestedUnit}</div>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-slate-700">Tenant Profile Action</span>
                <div className="space-y-1.5 text-xs">
                  {onSaveTenant && db.buildings.length > 0 && (
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={approveMode === 'create'}
                        onChange={() => setApproveMode('create')}
                      />
                      Create new tenant profile &amp; assign building/unit
                    </label>
                  )}
                  {db.tenants.length > 0 && (
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={approveMode === 'link'}
                        onChange={() => setApproveMode('link')}
                      />
                      Link to an existing tenant profile
                    </label>
                  )}
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={approveMode === 'login_only'}
                      onChange={() => setApproveMode('login_only')}
                    />
                    Approve login access only (link unit later)
                  </label>
                </div>
              </div>

              {approveMode === 'create' && (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Assign Building *</span>
                    <select
                      required
                      value={approveBuildingId}
                      onChange={(e) => {
                        const nextBld = e.target.value;
                        setApproveBuildingId(nextBld);
                        const vacant =
                          db.units.find((u) => u.buildingId === nextBld && u.status !== 'Occupied') ||
                          db.units.find((u) => u.buildingId === nextBld);
                        setApproveUnitId(vacant?.id || '');
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      {db.buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Assign Unit (optional)</span>
                    <select
                      value={approveUnitId}
                      onChange={(e) => setApproveUnitId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      <option value="">— No unit assigned yet —</option>
                      {db.units
                        .filter((u) => u.buildingId === approveBuildingId)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.unitNumber} ({u.status})
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              )}

              {approveMode === 'link' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Select Existing Tenant *</span>
                  <select
                    required
                    value={approveTenantId}
                    onChange={(e) => setApproveTenantId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {db.tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullNameEn} ({t.email || t.phone})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApproving(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {formBusy ? 'Approving...' : 'Approve & Activate Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* System Admin Reject Tenant Registration Modal */}
      {rejecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Reject Tenant Registration</h3>
              <button type="button" onClick={() => setRejecting(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="space-y-4 p-6 text-sm">
              <p className="text-xs text-slate-600">
                Reject registration request for <span className="font-semibold text-slate-900">{rejecting.name}</span> ({rejecting.email}).
                They will remain unable to sign in.
              </p>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Reason (optional)</span>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g., NID verification incomplete, unit unavailable..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejecting(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {formBusy ? 'Rejecting...' : 'Reject Registration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

