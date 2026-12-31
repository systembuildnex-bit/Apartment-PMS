import { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import {
  AuditLog,
  BankAccount,
  Building,
  DocumentRecord,
  Employee,
  ErpDatabase,
  Expense,
  FundTransfer,
  Language,
  MaintenanceRequest,
  MaintenanceStatus,
  NavSection,
  NotificationLog,
  Payment,
  PaymentMethod,
  RentEscalationRecord,
  RentInvoice,
  RoleAssignment,
  SalaryRecord,
  SystemSettings,
  Tenant,
  Unit,
  UserRole,
  UtilityBill,
  isAdminRole,
} from './types/erp';
import { createSeedDatabase } from './data/seedData';
import { googleSignIn, initAuth, logout } from './services/auth';
import {
  AuthAccount,
  AuthStatus,
  exchangeGoogleAccessToken,
  fetchAuthStatus,
  fetchPendingRegistrationsCount,
  loginWithPassword,
  logoutServerSession,
  registerTenantAccount,
  setupSuperAdmin,
} from './services/userAccounts';
import {
  createErpSpreadsheet,
  ERP_SHEET_TABS,
  restoreDatabaseFromSheet,
  SheetsAuthError,
  syncDatabaseToSheet,
} from './services/googleSheets';
import { GmailAuthError, sendGmailMessage, wrapBrandedEmailHtml } from './services/gmail';
import { fetchWhatsAppStatus, sendWhatsAppCloudMessage } from './services/whatsapp';
import {
  getActiveWhatsAppTemplate,
  renderWhatsAppTemplate,
  resolveWhatsAppTemplates,
} from './utils/whatsappTemplates';
import {
  pullBackupFromAppsScript,
  pushBackupToAppsScript,
  testAppsScriptConnection,
} from './services/appsScriptTemplate';
import { exportFullExcelWorkbook } from './services/exporters';
import {
  formatBDT,
  formatDate,
  formatMonthLabel,
  generateId,
  generateSeqNumber,
  todayISO,
} from './utils/format';
import { SignedOutScreen } from './components/SignedOutScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ConfirmDialogState, ConfirmModal } from './components/ConfirmModal';
import {
  BdPoliceFormModal,
  MoneyReceiptModal,
  RentalAgreementModal,
  RentInvoiceModal,
  SalaryPayslipModal,
  SecurityDepositStatementModal,
} from './components/PrintDocuments';
import { BulkEmailItem, BulkEmailModal, BulkEmailProgress } from './components/BulkEmailModal';
import { DashboardView } from './components/modules/DashboardView';
import { BuildingsView } from './components/modules/BuildingsView';
import { TenantsView } from './components/modules/TenantsView';
import { BillingPaymentsView } from './components/modules/BillingPaymentsView';
import { DuesView } from './components/modules/DuesView';
import { UtilitiesView } from './components/modules/UtilitiesView';
import { ExpensesView, StaffView } from './components/modules/StaffExpensesView';
import { MaintenanceView } from './components/modules/MaintenanceView';
import { AccountingReportsView } from './components/modules/AccountingReportsView';
import { DocumentsNotificationsView } from './components/modules/DocumentsNotificationsView';
import { SheetsBackupView } from './components/modules/SheetsBackupView';
import { SettingsView } from './components/modules/SettingsView';
import { TenantPortalView } from './components/modules/TenantPortalView';
import { UsersAccessView } from './components/modules/UsersAccessView';

const STORAGE_KEY = 'estateledger_erp_db_v1';

function migrateLegacyRole(role: string): UserRole {
  if (role === 'owner') return 'super_admin';
  if (
    role === 'super_admin' ||
    role === 'function_admin' ||
    role === 'manager' ||
    role === 'caretaker' ||
    role === 'accountant' ||
    role === 'tenant'
  ) {
    return role;
  }
  return 'super_admin';
}

function normalizeDatabase(raw: ErpDatabase): ErpDatabase {
  const seed = createSeedDatabase();
  return {
    ...seed,
    ...raw,
    transfers: Array.isArray(raw.transfers) ? raw.transfers : [],
    roleAssignments: (Array.isArray(raw.roleAssignments) ? raw.roleAssignments : seed.roleAssignments).map((ra) => ({
      ...ra,
      role: migrateLegacyRole(ra.role as string),
    })),
    auditLogs: (Array.isArray(raw.auditLogs) ? raw.auditLogs : []).map((log) => ({
      ...log,
      role: migrateLegacyRole(log.role as string),
    })),
    settings: {
      ...seed.settings,
      ...(raw.settings || {}),
      autoSyncEnabled: Boolean(raw.settings?.autoSyncEnabled),
      whatsappTemplates: resolveWhatsAppTemplates(raw.settings?.whatsappTemplates),
    },
  };
}

function loadInitialDatabase(): ErpDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ErpDatabase;
      if (parsed && Array.isArray(parsed.buildings) && Array.isArray(parsed.units)) {
        return normalizeDatabase(parsed);
      }
    }
  } catch {
    // Fallback to fresh demo seed if local cache is invalid
  }
  return createSeedDatabase();
}

function computeSyncPayloadHash(data: ErpDatabase): string {
  const { lastSheetSync: _ignored, ...restSettings } = data.settings;
  return JSON.stringify({
    ...data,
    settings: restSettings,
    auditLogs: data.auditLogs.length,
  });
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [serverAccount, setServerAccount] = useState<AuthAccount | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [db, setDb] = useState<ErpDatabase>(() => loadInitialDatabase());
  const [section, setSection] = useState<NavSection>('dashboard');
  const [role, setRole] = useState<UserRole>('super_admin');
  const [roleLocked, setRoleLocked] = useState(false);
  const [lockedTenantId, setLockedTenantId] = useState<string | undefined>(undefined);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('ALL');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [autoSyncStatus, setAutoSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [invoicePreview, setInvoicePreview] = useState<RentInvoice | null>(null);
  const [payslipSalary, setPayslipSalary] = useState<SalaryRecord | null>(null);
  const [policeTenant, setPoliceTenant] = useState<Tenant | null>(null);
  const [agreementTenant, setAgreementTenant] = useState<Tenant | null>(null);
  const [depositStatementTenant, setDepositStatementTenant] = useState<Tenant | null>(null);
  const [bulkEmail, setBulkEmail] = useState<BulkEmailProgress | null>(null);
  const [waConfigured, setWaConfigured] = useState(false);
  const [pendingRegistrationsCount, setPendingRegistrationsCount] = useState(0);

  const lastSyncedHashRef = useRef<string>('');
  const serverAccountRef = useRef<AuthAccount | null>(null);
  serverAccountRef.current = serverAccount;

  const notify = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist ERP records locally (tokens are never persisted).
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  // Enforce strict server-verified RBAC role & building/tenant locks (falls back to email roleAssignments).
  useEffect(() => {
    if (serverAccount) {
      if (serverAccount.role === 'super_admin') {
        setRoleLocked(false);
        setLockedTenantId(undefined);
        return;
      }
      setRoleLocked(true);
      setRole(serverAccount.role);
      if ((serverAccount.role === 'manager' || serverAccount.role === 'caretaker') && serverAccount.buildingId) {
        setSelectedBuildingId(serverAccount.buildingId);
        if (section === 'tenant_portal' || section === 'settings' || section === 'users') {
          setSection('dashboard');
        }
        setLockedTenantId(undefined);
      } else if (serverAccount.role === 'tenant') {
        setLockedTenantId(serverAccount.tenantId);
        setSection('tenant_portal');
      } else {
        setLockedTenantId(undefined);
        if (serverAccount.role === 'accountant' && (section === 'settings' || section === 'users')) {
          setSection('dashboard');
        }
        setSelectedBuildingId('ALL');
      }
      return;
    }

    const email = user?.email?.trim().toLowerCase();
    if (!email) {
      setRoleLocked(false);
      setLockedTenantId(undefined);
      return;
    }
    const matched = (db.roleAssignments || []).find(
      (ra) => ra.active && ra.email.trim().toLowerCase() === email
    );
    if (!matched || matched.role === 'super_admin') {
      setRoleLocked(false);
      setLockedTenantId(undefined);
      return;
    }
    setRoleLocked(true);
    setRole(matched.role);
    if ((matched.role === 'manager' || matched.role === 'caretaker') && matched.buildingId) {
      setSelectedBuildingId(matched.buildingId);
      if (section === 'tenant_portal' || section === 'settings' || section === 'users') setSection('dashboard');
      setLockedTenantId(undefined);
    } else if (matched.role === 'tenant') {
      setLockedTenantId(matched.tenantId);
      setSection('tenant_portal');
    } else {
      setLockedTenantId(undefined);
      setSelectedBuildingId('ALL');
    }
  }, [serverAccount, user?.email, db.roleAssignments]);

  // Debounced automatic sync to Google Sheets when enabled & connected.
  useEffect(() => {
    if (!db.settings.autoSyncEnabled || !db.settings.googleSheetId || !token || syncBusy) {
      return;
    }
    const currentHash = computeSyncPayloadHash(db);
    if (!lastSyncedHashRef.current) {
      lastSyncedHashRef.current = currentHash;
      return;
    }
    if (currentHash === lastSyncedHashRef.current) return;

    const timer = setTimeout(async () => {
      setAutoSyncStatus('syncing');
      try {
        const result = await syncDatabaseToSheet(token, db.settings.googleSheetId, db);
        lastSyncedHashRef.current = currentHash;
        setAutoSyncStatus('idle');
        setDb((prev) => ({
          ...prev,
          settings: { ...prev.settings, lastSheetSync: result.syncedAt },
        }));
      } catch (err) {
        setAutoSyncStatus('error');
        if (err instanceof SheetsAuthError) {
          setDb((prev) => ({
            ...prev,
            settings: { ...prev.settings, autoSyncEnabled: false },
          }));
          notify('Google Sheets auto-sync paused: please sign in again to refresh access.', 'error');
        } else {
          notify(
            err instanceof Error ? `Auto-sync failed: ${err.message}` : 'Google Sheets auto-sync failed.',
            'error'
          );
        }
      }
    }, 2500);

    return () => clearTimeout(timer);
  }, [db, token, syncBusy]);

  const refreshAuthStatus = async () => {
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({ superAdminConfigured: false, envOverride: false, requiresSetup: false });
    }
  };

  useEffect(() => {
    if (!serverAccount) {
      setWaConfigured(false);
      return;
    }
    let active = true;
    fetchWhatsAppStatus(db.settings.whatsappPhoneId)
      .then((res) => {
        if (active) setWaConfigured(res.configured);
      })
      .catch(() => {
        if (active) setWaConfigured(false);
      });
    return () => {
      active = false;
    };
  }, [serverAccount, db.settings.whatsappPhoneId]);

  useEffect(() => {
    if (!serverAccount || serverAccount.role !== 'super_admin') {
      setPendingRegistrationsCount(0);
      return;
    }
    let active = true;
    const loadCount = () => {
      fetchPendingRegistrationsCount()
        .then((count) => {
          if (active) setPendingRegistrationsCount(count);
        })
        .catch(() => {
          // Silently ignore transient count refresh errors
        });
    };
    loadCount();
    const interval = setInterval(loadCount, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [serverAccount]);

  useEffect(() => {
    refreshAuthStatus();
    const unsub = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth((prev) => (serverAccountRef.current ? false : prev || true));
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  const applyAuthenticatedAccount = (acct: AuthAccount) => {
    serverAccountRef.current = acct;
    setServerAccount(acct);
    setRole(acct.role);
    setRoleLocked(acct.role !== 'super_admin');
    if (acct.role === 'tenant') {
      setLockedTenantId(acct.tenantId);
      setSection('tenant_portal');
    } else if ((acct.role === 'manager' || acct.role === 'caretaker') && acct.buildingId) {
      setSelectedBuildingId(acct.buildingId);
      setLockedTenantId(undefined);
      setSection('dashboard');
    } else {
      setLockedTenantId(undefined);
      setSelectedBuildingId('ALL');
      setSection('dashboard');
    }
    setNeedsAuth(false);
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ownerEmail: prev.settings.ownerEmail || acct.email,
        ownerName: prev.settings.ownerName || acct.name,
      },
    }));
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        try {
          const bridged = await exchangeGoogleAccessToken(result.accessToken);
          applyAuthenticatedAccount(bridged.user);
        } catch (err) {
          setAuthNotice(err instanceof Error ? err.message : 'Unable to establish account session.');
          setNeedsAuth(false);
        }
        await refreshAuthStatus();
      }
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePasswordLogin = async (email: string, password: string) => {
    setAuthNotice(null);
    const res = await loginWithPassword(email, password);
    applyAuthenticatedAccount(res.user);
    notify(`Signed in as ${res.user.name} (${res.user.role.replace('_', ' ')}).`);
  };

  const handleSetupSuperAdmin = async (payload: { name: string; email: string; password: string }) => {
    setAuthNotice(null);
    const res = await setupSuperAdmin(payload);
    applyAuthenticatedAccount(res.user);
    await refreshAuthStatus();
    notify('System Administrator (Super Admin) account created.');
  };

  const handleRegisterTenant = async (payload: {
    name: string;
    email: string;
    phone: string;
    nidNumber: string;
    requestedUnit?: string;
    requestedMoveInDate?: string;
    registrationNotes?: string;
    password: string;
  }) => {
    setAuthNotice(null);
    return registerTenantAccount(payload);
  };

  const handleSignOut = async () => {
    await logoutServerSession();
    try {
      await logout();
    } catch {
      // Ignore Firebase sign-out error for password-only sessions
    }
    setUser(null);
    setToken(null);
    serverAccountRef.current = null;
    setServerAccount(null);
    setRoleLocked(false);
    setLockedTenantId(undefined);
    setNeedsAuth(true);
    await refreshAuthStatus();
  };

  const requireAuthReentry = (msg: string) => {
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(msg);
  };

  const appendAudit = (prev: ErpDatabase, action: string, module: string, details: string): AuditLog[] => {
    const entry: AuditLog = {
      id: generateId('AUD'),
      timestamp: new Date().toISOString(),
      actor: user?.displayName || db.settings.ownerName,
      role,
      action,
      module,
      details,
    };
    return [entry, ...prev.auditLogs].slice(0, 200);
  };

  const handleRoleChange = (nextRole: UserRole) => {
    if (roleLocked) return;
    setRole(nextRole);
    if (nextRole === 'tenant') {
      setSection('tenant_portal');
    } else if (section === 'tenant_portal') {
      setSection('dashboard');
    }
    if ((nextRole === 'manager' || nextRole === 'caretaker') && selectedBuildingId === 'ALL' && db.buildings[0]) {
      setSelectedBuildingId(db.buildings[0].id);
      notify(`Scoped to ${db.buildings[0].name} for ${nextRole} view.`);
    } else if (isAdminRole(nextRole) || nextRole === 'accountant') {
      setSelectedBuildingId('ALL');
    }
  };

  const handleLanguageChange = (lang: Language) => {
    setDb((prev) => ({ ...prev, settings: { ...prev.settings, language: lang } }));
  };

  const updateSettings = (patch: Partial<SystemSettings>) => {
    setDb((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  // Building & Unit CRUD
  const handleSaveBuilding = (b: Building, isNew: boolean) => {
    setDb((prev) => {
      const buildings = isNew
        ? [b, ...prev.buildings]
        : prev.buildings.map((x) => (x.id === b.id ? b : x));
      return {
        ...prev,
        buildings,
        auditLogs: appendAudit(prev, isNew ? 'Building Added' : 'Building Updated', 'Buildings', `${b.name} (${b.code})`),
      };
    });
    notify(isNew ? `Added building ${b.name}.` : `Updated building ${b.name}.`);
  };

  const handleArchiveBuilding = (id: string) => {
    const target = db.buildings.find((b) => b.id === id);
    if (!target) return;
    setDb((prev) => ({
      ...prev,
      buildings: prev.buildings.map((b) => (b.id === id ? { ...b, archived: !b.archived } : b)),
      auditLogs: appendAudit(prev, target.archived ? 'Building Restored' : 'Building Archived', 'Buildings', target.name),
    }));
    notify(target.archived ? `Restored ${target.name}.` : `Archived ${target.name}.`);
  };

  const handleDeleteBuilding = (id: string) => {
    const target = db.buildings.find((b) => b.id === id);
    if (!target) return;
    setConfirmDialog({
      open: true,
      title: `Delete "${target.name}"?`,
      description: 'This removes the building record from your local workspace. Units and historical records linked to it will remain unlinked.',
      confirmLabel: 'Delete Building',
      tone: 'danger',
      onConfirm: () => {
        setDb((prev) => ({
          ...prev,
          buildings: prev.buildings.filter((b) => b.id !== id),
          auditLogs: appendAudit(prev, 'Building Deleted', 'Buildings', target.name),
        }));
        if (selectedBuildingId === id) setSelectedBuildingId('ALL');
        setConfirmDialog(null);
        notify(`Deleted ${target.name}.`);
      },
    });
  };

  const handleSaveUnit = (u: Unit, isNew: boolean) => {
    setDb((prev) => {
      const units = isNew ? [u, ...prev.units] : prev.units.map((x) => (x.id === u.id ? u : x));
      return {
        ...prev,
        units,
        auditLogs: appendAudit(prev, isNew ? 'Unit Added' : 'Unit Updated', 'Buildings', `Unit ${u.unitNumber}`),
      };
    });
    notify(isNew ? `Added unit ${u.unitNumber}.` : `Updated unit ${u.unitNumber}.`);
  };

  const handleDeleteUnit = (id: string) => {
    const target = db.units.find((u) => u.id === id);
    if (!target) return;
    setConfirmDialog({
      open: true,
      title: `Delete Unit ${target.unitNumber}?`,
      description: 'Are you sure you want to remove this flat/unit from the building registry?',
      confirmLabel: 'Delete Unit',
      tone: 'danger',
      onConfirm: () => {
        setDb((prev) => ({
          ...prev,
          units: prev.units.filter((u) => u.id !== id),
          auditLogs: appendAudit(prev, 'Unit Deleted', 'Buildings', `Unit ${target.unitNumber}`),
        }));
        setConfirmDialog(null);
        notify(`Deleted unit ${target.unitNumber}.`);
      },
    });
  };

  // Tenants
  const handleSaveTenant = (tenant: Tenant, isNew: boolean) => {
    setDb((prev) => {
      const tenants = isNew ? [tenant, ...prev.tenants] : prev.tenants.map((t) => (t.id === tenant.id ? tenant : t));
      const units = prev.units.map((u) =>
        u.id === tenant.unitId
          ? { ...u, status: 'Occupied' as const, tenantId: tenant.id, agreementExpiry: tenant.agreementEnd }
          : u
      );
      return {
        ...prev,
        tenants,
        units,
        auditLogs: appendAudit(prev, isNew ? 'Tenant Registered' : 'Tenant Updated', 'Tenants', tenant.fullNameEn),
      };
    });
    notify(isNew ? `Registered tenant ${tenant.fullNameEn}.` : `Updated tenant ${tenant.fullNameEn}.`);
  };

  const handleDeleteTenant = (id: string) => {
    const target = db.tenants.find((t) => t.id === id);
    if (!target) return;
    setConfirmDialog({
      open: true,
      title: `Remove Tenant "${target.fullNameEn}"?`,
      description: 'This removes the tenant profile and marks their assigned unit as Available.',
      confirmLabel: 'Remove Tenant',
      tone: 'danger',
      onConfirm: () => {
        setDb((prev) => ({
          ...prev,
          tenants: prev.tenants.filter((t) => t.id !== id),
          units: prev.units.map((u) => (u.tenantId === id ? { ...u, status: 'Available', tenantId: undefined } : u)),
          auditLogs: appendAudit(prev, 'Tenant Removed', 'Tenants', target.fullNameEn),
        }));
        setConfirmDialog(null);
        notify(`Removed tenant ${target.fullNameEn}.`);
      },
    });
  };

  const handleRenewTenant = (
    tenantId: string,
    payload: {
      newRent: number;
      newServiceCharge: number;
      percent: number;
      effectiveDate: string;
      newAgreementEnd: string;
      note: string;
    }
  ) => {
    const target = db.tenants.find((t) => t.id === tenantId);
    if (!target) return;
    const record: RentEscalationRecord = {
      id: generateId('ESC'),
      effectiveDate: payload.effectiveDate,
      previousRent: target.monthlyRent,
      newRent: payload.newRent,
      percent: payload.percent,
      previousAgreementEnd: target.agreementEnd,
      newAgreementEnd: payload.newAgreementEnd,
      note: payload.note || undefined,
    };
    setDb((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) =>
        t.id === tenantId
          ? {
              ...t,
              monthlyRent: payload.newRent,
              serviceCharge: payload.newServiceCharge,
              agreementEnd: payload.newAgreementEnd,
              escalationPercent: payload.percent,
              escalationHistory: [record, ...(t.escalationHistory || [])],
            }
          : t
      ),
      units: prev.units.map((u) =>
        u.id === target.unitId
          ? {
              ...u,
              monthlyRent: payload.newRent,
              serviceCharge: payload.newServiceCharge,
              agreementExpiry: payload.newAgreementEnd,
            }
          : u
      ),
      auditLogs: appendAudit(
        prev,
        'Rent Escalated & Renewed',
        'Tenants',
        `${target.fullNameEn}: ${formatBDT(target.monthlyRent, prev.settings.currencySymbol)} → ${formatBDT(payload.newRent, prev.settings.currencySymbol)} (+${payload.percent}%)`
      ),
    }));
    notify(`Renewed ${target.fullNameEn} agreement at ${formatBDT(payload.newRent, db.settings.currencySymbol)}/mo.`);
  };

  // Billing & Payments
  const handleGenerateMonthlyInvoices = (month: string) => {
    const existingKeys = new Set(db.invoices.filter((i) => i.month === month).map((i) => `${i.tenantId}_${i.month}`));
    const targetTenants = db.tenants.filter(
      (t) => t.active && (selectedBuildingId === 'ALL' || t.buildingId === selectedBuildingId) && !existingKeys.has(`${t.id}_${month}`)
    );

    if (!targetTenants.length) {
      notify(`Invoices for ${formatMonthLabel(month)} already exist for all active tenants.`, 'error');
      return;
    }

    const dueDay = String(db.settings.rentDueDay || 10).padStart(2, '0');
    setDb((prev) => {
      const created: RentInvoice[] = targetTenants.map((t, idx) => {
        const previousDue = prev.invoices
          .filter((inv) => inv.tenantId === t.id && inv.month < month && inv.totalAmount > inv.paidAmount)
          .reduce((a, inv) => a + (inv.totalAmount - inv.paidAmount), 0);
        const totalAmount = t.monthlyRent + t.serviceCharge + previousDue;
        return {
          id: generateId('INV'),
          invoiceNumber: generateSeqNumber(prev.settings.invoicePrefix, prev.invoices.length + idx),
          buildingId: t.buildingId,
          unitId: t.unitId,
          tenantId: t.id,
          month,
          issueDate: todayISO(),
          dueDate: `${month}-${dueDay}`,
          baseRent: t.monthlyRent,
          serviceCharge: t.serviceCharge,
          utilityCharge: 0,
          parkingCharge: 0,
          previousDue,
          lateFee: 0,
          totalAmount,
          paidAmount: 0,
          status: 'Unpaid',
        };
      });
      return {
        ...prev,
        invoices: [...created, ...prev.invoices],
        auditLogs: appendAudit(prev, 'Invoices Generated', 'Billing', `Generated ${created.length} rent invoices for ${month}`),
      };
    });
    notify(`Generated ${targetTenants.length} rent invoice(s) for ${formatMonthLabel(month)}.`);
  };

  const handleRecordPayment = (data: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    reference: string;
    paymentDate: string;
    purpose: string;
  }) => {
    const inv = db.invoices.find((i) => i.id === data.invoiceId);
    if (!inv) return;
    const prevBalance = Math.max(0, inv.totalAmount - inv.paidAmount);
    const remaining = Math.max(0, prevBalance - data.amount);
    const payment: Payment = {
      id: generateId('PAY'),
      transactionId: `TXN-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
      receiptNumber: generateSeqNumber(db.settings.receiptPrefix, db.payments.length),
      invoiceId: inv.id,
      buildingId: inv.buildingId,
      unitId: inv.unitId,
      tenantId: inv.tenantId,
      month: inv.month,
      paymentDate: data.paymentDate,
      amount: data.amount,
      previousBalance: prevBalance,
      remainingBalance: remaining,
      method: data.method,
      reference: data.reference,
      purpose: data.purpose,
      receivedBy: serverAccount?.name || user?.displayName || db.settings.ownerName,
      verifiedBy: isAdminRole(role) || role === 'accountant' ? serverAccount?.name || user?.displayName || db.settings.ownerName : undefined,
      status: isAdminRole(role) || role === 'accountant' ? 'Verified' : 'Pending Verification',
    };

    setDb((prev) => {
      const invoices = prev.invoices.map((x) => {
        if (x.id !== inv.id) return x;
        const paid = x.paidAmount + data.amount;
        const status: RentInvoice['status'] = paid >= x.totalAmount ? 'Paid' : paid > 0 ? 'Partial' : x.status;
        return { ...x, paidAmount: paid, status };
      });
      return {
        ...prev,
        invoices,
        payments: [payment, ...prev.payments],
        auditLogs: appendAudit(prev, 'Payment Recorded', 'Billing', `${payment.receiptNumber} (${formatBDT(payment.amount, prev.settings.currencySymbol)})`),
      };
    });
    setReceiptPayment(payment);
    notify(`Recorded payment ${payment.receiptNumber}.`);
  };

  const handleVerifyPayment = (paymentId: string) => {
    setDb((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === paymentId
          ? { ...p, status: 'Verified', verifiedBy: user?.displayName || prev.settings.ownerName }
          : p
      ),
      auditLogs: appendAudit(prev, 'Payment Verified', 'Billing', paymentId),
    }));
    notify('Payment marked as Verified.');
  };

  const handleApplyLateFee = (invoiceId: string) => {
    const inv = db.invoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    const balance = Math.max(0, inv.totalAmount - inv.paidAmount);
    const fee = Math.round((balance * db.settings.lateFeePercent) / 100);
    if (fee <= 0) return;

    setDb((prev) => ({
      ...prev,
      invoices: prev.invoices.map((x) =>
        x.id === invoiceId
          ? { ...x, lateFee: x.lateFee + fee, totalAmount: x.totalAmount + fee, status: 'Overdue' }
          : x
      ),
      auditLogs: appendAudit(prev, 'Late Fee Applied', 'Dues', `${inv.invoiceNumber} +${formatBDT(fee, prev.settings.currencySymbol)}`),
    }));
    notify(`Applied ${formatBDT(fee, db.settings.currencySymbol)} late fee to ${inv.invoiceNumber}.`);
  };

  // Real Gmail sending (ALWAYS gated by ConfirmModal per workspace-integration rules)
  const queueEmailWithConfirmation = (opts: {
    to: string;
    recipientName: string;
    subject: string;
    htmlBody: string;
    plainSummary: string;
    buildingId?: string;
    relatedRef?: string;
  }) => {
    if (!token) {
      requireAuthReentry('Please sign in with Google again to send emails via Gmail.');
      return;
    }
    setConfirmDialog({
      open: true,
      title: 'Send email via Gmail?',
      description: `This will send an email from your connected Gmail account (${user?.email || 'your account'}) to ${opts.recipientName}.`,
      details: [`To: ${opts.to}`, `Subject: ${opts.subject}`, opts.plainSummary],
      confirmLabel: 'Send Email',
      onConfirm: async () => {
        setSyncBusy(true);
        try {
          const wrapped = wrapBrandedEmailHtml(
            db.settings.companyName,
            opts.subject,
            opts.htmlBody,
            `${db.settings.ownerName} · ${db.settings.ownerPhone} · ${db.settings.ownerAddress}`
          );
          await sendGmailMessage(token, { to: opts.to, subject: opts.subject, htmlBody: wrapped });
          const log: NotificationLog = {
            id: generateId('NTF'),
            channel: 'Email',
            recipientName: opts.recipientName,
            recipientAddress: opts.to,
            subject: opts.subject,
            body: opts.plainSummary,
            status: 'Sent',
            sentAt: new Date().toISOString(),
            buildingId: opts.buildingId,
            relatedRef: opts.relatedRef,
          };
          setDb((prev) => ({
            ...prev,
            notifications: [log, ...prev.notifications],
            auditLogs: appendAudit(prev, 'Email Sent', 'Notifications', `${opts.subject} → ${opts.to}`),
          }));
          notify(`Email sent to ${opts.to}.`);
        } catch (err) {
          if (err instanceof GmailAuthError) {
            requireAuthReentry(err.message);
          } else {
            notify(err instanceof Error ? err.message : 'Failed to send email.', 'error');
          }
        } finally {
          setSyncBusy(false);
          setConfirmDialog(null);
        }
      },
    });
  };

  const handleSendInvoiceEmail = (inv: RentInvoice) => {
    const t = db.tenants.find((x) => x.id === inv.tenantId);
    const b = db.buildings.find((x) => x.id === inv.buildingId);
    const u = db.units.find((x) => x.id === inv.unitId);
    if (!t?.email) {
      notify('Tenant does not have an email address on file.', 'error');
      return;
    }
    const sym = db.settings.currencySymbol;
    const due = Math.max(0, inv.totalAmount - inv.paidAmount);
    queueEmailWithConfirmation({
      to: t.email,
      recipientName: t.fullNameEn,
      subject: `Rent Invoice ${inv.invoiceNumber} — ${formatMonthLabel(inv.month)}`,
      plainSummary: `Balance due: ${formatBDT(due, sym)} · Due date: ${formatDate(inv.dueDate, db.settings.dateFormat)}`,
      buildingId: inv.buildingId,
      relatedRef: inv.invoiceNumber,
      htmlBody: `
        <p>Dear <strong>${t.fullNameEn}</strong>,</p>
        <p>Your monthly rent invoice for <strong>${b?.name || ''} (Unit ${u?.unitNumber || ''})</strong> is ready:</p>
        <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:13px;">
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Invoice Number</td><td style="text-align:right; font-weight:600; border-bottom:1px solid #e2e8f0;">${inv.invoiceNumber}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Base Rent</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatBDT(inv.baseRent, sym)}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Service Charge</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatBDT(inv.serviceCharge, sym)}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Utilities &amp; Parking</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatBDT(inv.utilityCharge + inv.parkingCharge, sym)}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Previous Due &amp; Late Fee</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatBDT(inv.previousDue + inv.lateFee, sym)}</td></tr>
          <tr><td style="padding:8px 0; font-weight:700;">Balance Due</td><td style="text-align:right; font-weight:700; color:#0f766e;">${formatBDT(due, sym)}</td></tr>
        </table>
        <p>Due date: <strong>${formatDate(inv.dueDate, db.settings.dateFormat)}</strong>. Accepted methods: Bank Transfer, bKash, Nagad, Rocket, Cheque, or Cash.</p>`,
    });
  };

  const handleSendReceiptEmail = (p: Payment) => {
    const t = db.tenants.find((x) => x.id === p.tenantId);
    const b = db.buildings.find((x) => x.id === p.buildingId);
    const u = db.units.find((x) => x.id === p.unitId);
    if (!t?.email) {
      notify('Tenant does not have an email address on file.', 'error');
      return;
    }
    const sym = db.settings.currencySymbol;
    queueEmailWithConfirmation({
      to: t.email,
      recipientName: t.fullNameEn,
      subject: `Money Receipt ${p.receiptNumber} — Payment Confirmed`,
      plainSummary: `Received ${formatBDT(p.amount, sym)} via ${p.method}. Remaining: ${formatBDT(p.remainingBalance, sym)}`,
      buildingId: p.buildingId,
      relatedRef: p.receiptNumber,
      htmlBody: `
        <p>Dear <strong>${t.fullNameEn}</strong>,</p>
        <p>Thank you. We have received your payment for <strong>${b?.name || ''} (Unit ${u?.unitNumber || ''})</strong>.</p>
        <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:13px;">
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Receipt Number</td><td style="text-align:right; font-weight:600; border-bottom:1px solid #e2e8f0;">${p.receiptNumber}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Transaction ID</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${p.transactionId}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Amount Received</td><td style="text-align:right; font-weight:700; color:#0f766e; border-bottom:1px solid #e2e8f0;">${formatBDT(p.amount, sym)}</td></tr>
          <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Payment Method</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${p.method} (${p.reference || '—'})</td></tr>
          <tr><td style="padding:8px 0; font-weight:600;">Remaining Balance</td><td style="text-align:right; font-weight:600;">${formatBDT(p.remainingBalance, sym)}</td></tr>
        </table>`,
    });
  };

  const sendAndLogWhatsApp = async (params: {
    phone: string;
    recipientName: string;
    subject: string;
    body: string;
    buildingId?: string;
    relatedRef?: string;
  }): Promise<boolean> => {
    try {
      const res = await sendWhatsAppCloudMessage({
        to: params.phone,
        message: params.body,
        phoneNumberId: db.settings.whatsappPhoneId || undefined,
      });
      const log: NotificationLog = {
        id: generateId('NOT'),
        channel: 'WhatsApp',
        recipientName: params.recipientName,
        recipientAddress: `+${res.to}`,
        subject: params.subject,
        body: params.body.slice(0, 260),
        status: 'Sent',
        sentAt: res.sentAt,
        buildingId: params.buildingId,
        relatedRef: params.relatedRef || res.messageId,
      };
      setDb((prev) => ({
        ...prev,
        notifications: [log, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          'Send WhatsApp',
          'Notifications',
          `Sent "${params.subject}" to ${params.recipientName} (+${res.to})`
        ),
      }));
      notify(`WhatsApp sent to ${params.recipientName}.`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WhatsApp delivery failed.';
      const log: NotificationLog = {
        id: generateId('NOT'),
        channel: 'WhatsApp',
        recipientName: params.recipientName,
        recipientAddress: params.phone,
        subject: params.subject,
        body: msg.slice(0, 260),
        status: 'Failed',
        sentAt: new Date().toISOString(),
        buildingId: params.buildingId,
        relatedRef: params.relatedRef,
      };
      setDb((prev) => ({
        ...prev,
        notifications: [log, ...prev.notifications],
      }));
      notify(msg, 'error');
      return false;
    }
  };

  const handleSendInvoiceWhatsApp = (inv: RentInvoice) => {
    const t = db.tenants.find((x) => x.id === inv.tenantId);
    const b = db.buildings.find((x) => x.id === inv.buildingId);
    const u = db.units.find((x) => x.id === inv.unitId);
    if (!t?.phone) {
      notify('Tenant does not have a mobile number on file.', 'error');
      return;
    }
    const sym = db.settings.currencySymbol;
    const due = Math.max(0, inv.totalAmount - inv.paidAmount);
    const tpl = getActiveWhatsAppTemplate(db.settings.whatsappTemplates, 'rent_notice');
    const body = renderWhatsAppTemplate(tpl.body, {
      companyName: db.settings.companyName,
      tenantName: t.fullNameEn,
      buildingName: b?.name || '',
      unitNumber: u?.unitNumber || '',
      invoiceNumber: inv.invoiceNumber,
      month: formatMonthLabel(inv.month),
      totalAmount: formatBDT(inv.totalAmount, sym),
      paidAmount: formatBDT(inv.paidAmount, sym),
      balanceDue: formatBDT(due, sym),
      dueDate: formatDate(inv.dueDate, db.settings.dateFormat),
    });
    void sendAndLogWhatsApp({
      phone: t.phone,
      recipientName: t.fullNameEn,
      subject: `Rent Reminder ${inv.invoiceNumber} (${formatMonthLabel(inv.month)})`,
      body,
      buildingId: inv.buildingId,
      relatedRef: inv.invoiceNumber,
    });
  };

  const handleSendReceiptWhatsApp = (p: Payment) => {
    const t = db.tenants.find((x) => x.id === p.tenantId);
    const b = db.buildings.find((x) => x.id === p.buildingId);
    const u = db.units.find((x) => x.id === p.unitId);
    if (!t?.phone) {
      notify('Tenant does not have a mobile number on file.', 'error');
      return;
    }
    const sym = db.settings.currencySymbol;
    const tpl = getActiveWhatsAppTemplate(db.settings.whatsappTemplates, 'receipt');
    const body = renderWhatsAppTemplate(tpl.body, {
      companyName: db.settings.companyName,
      tenantName: t.fullNameEn,
      buildingName: b?.name || '',
      unitNumber: u?.unitNumber || '',
      receiptNumber: p.receiptNumber,
      month: formatMonthLabel(p.month),
      amountPaid: formatBDT(p.amount, sym),
      method: p.method,
      reference: p.reference || '—',
      remainingBalance: formatBDT(p.remainingBalance, sym),
    });
    void sendAndLogWhatsApp({
      phone: t.phone,
      recipientName: t.fullNameEn,
      subject: `Money Receipt ${p.receiptNumber} — Payment Confirmed`,
      body,
      buildingId: p.buildingId,
      relatedRef: p.receiptNumber,
    });
  };

  const handleSendMaintenanceWhatsApp = (m: MaintenanceRequest) => {
    const t = db.tenants.find((x) => x.id === m.tenantId);
    const b = db.buildings.find((x) => x.id === m.buildingId);
    const u = db.units.find((x) => x.id === m.unitId);
    if (!t?.phone) {
      notify('Tenant does not have a mobile number on file.', 'error');
      return;
    }
    const tpl = getActiveWhatsAppTemplate(db.settings.whatsappTemplates, 'maintenance_update');
    const body = renderWhatsAppTemplate(tpl.body, {
      companyName: db.settings.companyName,
      tenantName: t.fullNameEn,
      buildingName: b?.name || '',
      unitNumber: u?.unitNumber || '',
      ticketNumber: m.ticketNumber,
      issueTitle: m.title,
      category: m.category,
      status: m.status,
      assignedTo: m.assignedTo,
      updatedAt: formatDate(m.updatedAt, db.settings.dateFormat),
    });
    void sendAndLogWhatsApp({
      phone: t.phone,
      recipientName: t.fullNameEn,
      subject: `Maintenance Update ${m.ticketNumber} (${m.status})`,
      body,
      buildingId: m.buildingId,
      relatedRef: m.ticketNumber,
    });
  };

  const handleBulkSendWhatsAppReminders = (invoices: RentInvoice[]) => {
    if (!waConfigured) {
      notify(
        'Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Settings → Secrets to send bulk WhatsApp reminders.',
        'error'
      );
      return;
    }
    const valid = invoices.filter((inv) => {
      const t = db.tenants.find((x) => x.id === inv.tenantId);
      return Boolean(t?.phone);
    });
    if (!valid.length) {
      notify('None of the selected invoices have a tenant mobile number.', 'error');
      return;
    }
    const tpl = getActiveWhatsAppTemplate(db.settings.whatsappTemplates, 'rent_notice');
    setConfirmDialog({
      open: true,
      title: `Send ${valid.length} WhatsApp Reminder(s)?`,
      description: `This will send instant payment reminders using template "${tpl.name}" to ${valid.length} tenant mobile number(s).`,
      confirmLabel: 'Send WhatsApp Reminders',
      onConfirm: async () => {
        setSyncBusy(true);
        let sentCount = 0;
        try {
          for (const inv of valid) {
            const t = db.tenants.find((x) => x.id === inv.tenantId)!;
            const b = db.buildings.find((x) => x.id === inv.buildingId);
            const u = db.units.find((x) => x.id === inv.unitId);
            const sym = db.settings.currencySymbol;
            const due = Math.max(0, inv.totalAmount - inv.paidAmount);
            const body = renderWhatsAppTemplate(tpl.body, {
              companyName: db.settings.companyName,
              tenantName: t.fullNameEn,
              buildingName: b?.name || '',
              unitNumber: u?.unitNumber || '',
              invoiceNumber: inv.invoiceNumber,
              month: formatMonthLabel(inv.month),
              totalAmount: formatBDT(inv.totalAmount, sym),
              paidAmount: formatBDT(inv.paidAmount, sym),
              balanceDue: formatBDT(due, sym),
              dueDate: formatDate(inv.dueDate, db.settings.dateFormat),
            });
            const ok = await sendAndLogWhatsApp({
              phone: t.phone,
              recipientName: t.fullNameEn,
              subject: `Due Reminder ${inv.invoiceNumber} (${formatMonthLabel(inv.month)})`,
              body,
              buildingId: inv.buildingId,
              relatedRef: inv.invoiceNumber,
            });
            if (ok) sentCount += 1;
          }
          notify(`Delivered ${sentCount} of ${valid.length} WhatsApp reminder(s).`);
        } finally {
          setSyncBusy(false);
          setConfirmDialog(null);
        }
      },
    });
  };

  // Bulk Gmail dispatch with explicit confirmation preview & sequential progress tracking
  const openBulkEmailQueue = (title: string, items: BulkEmailItem[], skippedCount: number) => {
    if (!token) {
      requireAuthReentry('Please sign in with Google again to send bulk emails via Gmail.');
      return;
    }
    if (!items.length) {
      notify('No selected records have a valid tenant email address.', 'error');
      return;
    }
    if (skippedCount > 0) {
      notify(`Skipped ${skippedCount} item(s) without an email address.`);
    }
    setBulkEmail({
      open: true,
      title,
      items,
      running: false,
      sentCount: 0,
      failed: [],
      done: false,
    });
  };

  const buildInvoiceEmailItem = (inv: RentInvoice, isReminder: boolean): BulkEmailItem | null => {
    const t = db.tenants.find((x) => x.id === inv.tenantId);
    const b = db.buildings.find((x) => x.id === inv.buildingId);
    const u = db.units.find((x) => x.id === inv.unitId);
    if (!t?.email) return null;
    const sym = db.settings.currencySymbol;
    const due = Math.max(0, inv.totalAmount - inv.paidAmount);
    const subject = isReminder
      ? `Rent Payment Reminder: ${inv.invoiceNumber} — ${formatBDT(due, sym)} Due`
      : `Rent Invoice ${inv.invoiceNumber} — ${formatMonthLabel(inv.month)}`;
    const htmlBody = `
      <p>Dear <strong>${t.fullNameEn}</strong>,</p>
      <p>${
        isReminder
          ? `This is a friendly reminder regarding your outstanding balance for <strong>${b?.name || ''} (Unit ${u?.unitNumber || ''})</strong>.`
          : `Your monthly rent invoice for <strong>${b?.name || ''} (Unit ${u?.unitNumber || ''})</strong> is ready:`
      }</p>
      <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:13px;">
        <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Invoice Number</td><td style="text-align:right; font-weight:600; border-bottom:1px solid #e2e8f0;">${inv.invoiceNumber}</td></tr>
        <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Billing Month</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatMonthLabel(inv.month)}</td></tr>
        <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Total Amount</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatBDT(inv.totalAmount, sym)}</td></tr>
        <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Paid Amount</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${formatBDT(inv.paidAmount, sym)}</td></tr>
        <tr><td style="padding:8px 0; font-weight:700;">Balance Due</td><td style="text-align:right; font-weight:700; color:#0f766e;">${formatBDT(due, sym)}</td></tr>
      </table>
      <p>Due date: <strong>${formatDate(inv.dueDate, db.settings.dateFormat)}</strong>. Accepted methods: Bank Transfer, bKash, Nagad, Rocket, Cheque, or Cash.</p>`;
    return {
      key: inv.id,
      to: t.email,
      recipientName: t.fullNameEn,
      subject,
      summary: `Balance due: ${formatBDT(due, sym)} · Due ${formatDate(inv.dueDate, db.settings.dateFormat)}`,
      htmlBody,
      buildingId: inv.buildingId,
      relatedRef: inv.invoiceNumber,
    };
  };

  const handleBulkEmailInvoices = (invoices: RentInvoice[]) => {
    const items = invoices
      .map((inv) => buildInvoiceEmailItem(inv, false))
      .filter((x): x is BulkEmailItem => x !== null);
    openBulkEmailQueue('Send Bulk Rent Invoices via Gmail', items, invoices.length - items.length);
  };

  const handleBulkSendReminders = (invoices: RentInvoice[]) => {
    const items = invoices
      .map((inv) => buildInvoiceEmailItem(inv, true))
      .filter((x): x is BulkEmailItem => x !== null);
    openBulkEmailQueue('Send Bulk Payment Reminders via Gmail', items, invoices.length - items.length);
  };

  const handleBulkEmailReceipts = (payments: Payment[]) => {
    const sym = db.settings.currencySymbol;
    const items: BulkEmailItem[] = [];
    for (const p of payments) {
      const t = db.tenants.find((x) => x.id === p.tenantId);
      const b = db.buildings.find((x) => x.id === p.buildingId);
      const u = db.units.find((x) => x.id === p.unitId);
      if (!t?.email) continue;
      items.push({
        key: p.id,
        to: t.email,
        recipientName: t.fullNameEn,
        subject: `Money Receipt ${p.receiptNumber} — Payment Confirmed`,
        summary: `Received ${formatBDT(p.amount, sym)} via ${p.method} · Remaining ${formatBDT(p.remainingBalance, sym)}`,
        buildingId: p.buildingId,
        relatedRef: p.receiptNumber,
        htmlBody: `
          <p>Dear <strong>${t.fullNameEn}</strong>,</p>
          <p>Thank you. We have received your payment for <strong>${b?.name || ''} (Unit ${u?.unitNumber || ''})</strong>.</p>
          <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:13px;">
            <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Receipt Number</td><td style="text-align:right; font-weight:600; border-bottom:1px solid #e2e8f0;">${p.receiptNumber}</td></tr>
            <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Amount Received</td><td style="text-align:right; font-weight:700; color:#0f766e; border-bottom:1px solid #e2e8f0;">${formatBDT(p.amount, sym)}</td></tr>
            <tr><td style="padding:6px 0; border-bottom:1px solid #e2e8f0;">Method</td><td style="text-align:right; border-bottom:1px solid #e2e8f0;">${p.method} (${p.reference || '—'})</td></tr>
            <tr><td style="padding:8px 0; font-weight:600;">Remaining Balance</td><td style="text-align:right; font-weight:600;">${formatBDT(p.remainingBalance, sym)}</td></tr>
          </table>`,
      });
    }
    openBulkEmailQueue('Send Bulk Money Receipts via Gmail', items, payments.length - items.length);
  };

  const runBulkEmailDispatch = async () => {
    if (!bulkEmail || !token) return;
    setBulkEmail((prev) => (prev ? { ...prev, running: true, sentCount: 0, failed: [], done: false } : prev));
    const logs: NotificationLog[] = [];
    const failed: { to: string; name: string; error: string }[] = [];
    let sentCount = 0;

    for (const item of bulkEmail.items) {
      setBulkEmail((prev) => (prev ? { ...prev, currentRecipient: `${item.recipientName} (${item.to})` } : prev));
      try {
        const wrapped = wrapBrandedEmailHtml(
          db.settings.companyName,
          item.subject,
          item.htmlBody,
          `${db.settings.ownerName} · ${db.settings.ownerPhone} · ${db.settings.ownerAddress}`
        );
        await sendGmailMessage(token, { to: item.to, subject: item.subject, htmlBody: wrapped });
        sentCount += 1;
        logs.push({
          id: generateId('NTF'),
          channel: 'Email',
          recipientName: item.recipientName,
          recipientAddress: item.to,
          subject: item.subject,
          body: item.summary,
          status: 'Sent',
          sentAt: new Date().toISOString(),
          buildingId: item.buildingId,
          relatedRef: item.relatedRef,
        });
      } catch (err) {
        if (err instanceof GmailAuthError) {
          setBulkEmail(null);
          requireAuthReentry(err.message);
          return;
        }
        failed.push({
          to: item.to,
          name: item.recipientName,
          error: err instanceof Error ? err.message : 'Send failed',
        });
      }
      setBulkEmail((prev) => (prev ? { ...prev, sentCount, failed: [...failed] } : prev));
    }

    setDb((prev) => ({
      ...prev,
      notifications: [...logs, ...prev.notifications],
      auditLogs: appendAudit(
        prev,
        'Bulk Email Sent',
        'Notifications',
        `${bulkEmail.title}: ${sentCount} sent, ${failed.length} failed`
      ),
    }));
    setBulkEmail((prev) => (prev ? { ...prev, running: false, done: true, currentRecipient: undefined } : prev));
    notify(`Bulk dispatch complete: ${sentCount} sent${failed.length ? `, ${failed.length} failed` : ''}.`);
  };

  // Utilities, Staff, Salaries, Expenses, Maintenance, Documents
  const handleSaveUtility = (bill: UtilityBill) => {
    setDb((prev) => ({
      ...prev,
      utilities: [bill, ...prev.utilities],
      auditLogs: appendAudit(prev, 'Utility Recorded', 'Utilities', `${bill.category} ${formatBDT(bill.amount, prev.settings.currencySymbol)}`),
    }));
    notify(`Recorded ${bill.category} utility bill.`);
  };

  const handleToggleUtilityPaid = (id: string) => {
    setDb((prev) => ({
      ...prev,
      utilities: prev.utilities.map((u) => (u.id === id ? { ...u, paid: !u.paid } : u)),
    }));
  };

  const handleSaveEmployee = (emp: Employee) => {
    setDb((prev) => ({
      ...prev,
      employees: [emp, ...prev.employees],
      auditLogs: appendAudit(prev, 'Employee Added', 'Staff', `${emp.name} (${emp.role})`),
    }));
    notify(`Added ${emp.name} to staff directory.`);
  };

  const handleGenerateSalaries = (month: string) => {
    const existing = new Set(db.salaries.filter((s) => s.month === month).map((s) => s.employeeId));
    const missing = db.employees.filter(
      (e) => e.active && (selectedBuildingId === 'ALL' || e.buildingId === selectedBuildingId) && !existing.has(e.id)
    );
    if (!missing.length) {
      notify(`Salary sheet for ${formatMonthLabel(month)} is already generated.`, 'error');
      return;
    }
    setDb((prev) => ({
      ...prev,
      salaries: [
        ...missing.map((e) => ({
          id: generateId('SAL'),
          employeeId: e.id,
          buildingId: e.buildingId,
          month,
          baseSalary: e.baseSalary,
          bonus: 0,
          advanceDeduction: 0,
          otherDeduction: 0,
          netPayable: e.baseSalary,
          status: 'Pending' as const,
        })),
        ...prev.salaries,
      ],
      auditLogs: appendAudit(prev, 'Payroll Generated', 'Staff', `${missing.length} salary records for ${month}`),
    }));
    notify(`Generated ${missing.length} salary record(s) for ${formatMonthLabel(month)}.`);
  };

  const handlePaySalary = (salaryId: string, method: PaymentMethod) => {
    setDb((prev) => ({
      ...prev,
      salaries: prev.salaries.map((s) =>
        s.id === salaryId
          ? {
              ...s,
              status: 'Paid',
              paidDate: todayISO(),
              method,
              receiptNumber: generateSeqNumber('SR', prev.salaries.filter((x) => x.status === 'Paid').length),
            }
          : s
      ),
      auditLogs: appendAudit(prev, 'Salary Paid', 'Staff', salaryId),
    }));
    notify('Salary marked as Paid and receipt number issued.');
  };

  const handleSaveExpense = (exp: Expense) => {
    setDb((prev) => ({
      ...prev,
      expenses: [exp, ...prev.expenses],
      auditLogs: appendAudit(prev, 'Expense Added', 'Expenses', `${exp.voucherNumber} — ${exp.title}`),
    }));
    notify(`Saved expense voucher ${exp.voucherNumber}.`);
  };

  const handleUpdateExpenseApproval = (id: string, status: 'Approved' | 'Rejected') => {
    setDb((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === id
          ? { ...e, approvalStatus: status, approvedBy: user?.displayName || prev.settings.ownerName }
          : e
      ),
      auditLogs: appendAudit(prev, `Expense ${status}`, 'Expenses', id),
    }));
    notify(`Expense ${status.toLowerCase()}.`);
  };

  const handleSaveTicket = (ticket: MaintenanceRequest) => {
    setDb((prev) => ({
      ...prev,
      maintenance: [ticket, ...prev.maintenance],
      auditLogs: appendAudit(prev, 'Ticket Submitted', 'Maintenance', ticket.ticketNumber),
    }));
    notify(`Submitted ticket ${ticket.ticketNumber}.`);
  };

  const handleUpdateTicketStatus = (id: string, status: MaintenanceStatus) => {
    setDb((prev) => ({
      ...prev,
      maintenance: prev.maintenance.map((m) => (m.id === id ? { ...m, status, updatedAt: todayISO() } : m)),
      auditLogs: appendAudit(prev, 'Ticket Status Updated', 'Maintenance', `${id} → ${status}`),
    }));
  };

  const handleSaveDocument = (doc: DocumentRecord) => {
    setDb((prev) => ({
      ...prev,
      documents: [doc, ...prev.documents],
      auditLogs: appendAudit(prev, 'Document Logged', 'Documents', doc.title),
    }));
    notify(`Added document record: ${doc.title}.`);
  };

  // Bank Accounts & Internal Fund Transfers
  const handleSaveAccount = (acc: BankAccount, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      accounts: isNew ? [...prev.accounts, acc] : prev.accounts.map((a) => (a.id === acc.id ? acc : a)),
      auditLogs: appendAudit(prev, isNew ? 'Account Added' : 'Account Updated', 'Accounting', acc.accountName),
    }));
    notify(isNew ? `Added account ${acc.accountName}.` : `Updated account ${acc.accountName}.`);
  };

  const handleDeleteAccount = (id: string) => {
    const target = db.accounts.find((a) => a.id === id);
    if (!target) return;
    setConfirmDialog({
      open: true,
      title: `Delete account "${target.accountName}"?`,
      description: 'Remove this account from your chart of accounts. Existing journal entries will keep their reference.',
      confirmLabel: 'Delete Account',
      tone: 'danger',
      onConfirm: () => {
        setDb((prev) => ({
          ...prev,
          accounts: prev.accounts.filter((a) => a.id !== id),
          auditLogs: appendAudit(prev, 'Account Deleted', 'Accounting', target.accountName),
        }));
        setConfirmDialog(null);
        notify(`Deleted account ${target.accountName}.`);
      },
    });
  };

  const handleTransferFunds = (payload: Omit<FundTransfer, 'id' | 'createdBy'>) => {
    const fromAcc = db.accounts.find((a) => a.id === payload.fromAccountId);
    const toAcc = db.accounts.find((a) => a.id === payload.toAccountId);
    if (!fromAcc || !toAcc) return;
    const transfer: FundTransfer = {
      ...payload,
      id: generateId('TRF'),
      createdBy: user?.displayName || db.settings.ownerName,
    };
    setDb((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => {
        if (a.id === payload.fromAccountId) return { ...a, balance: a.balance - payload.amount };
        if (a.id === payload.toAccountId) return { ...a, balance: a.balance + payload.amount };
        return a;
      }),
      transfers: [transfer, ...(prev.transfers || [])],
      auditLogs: appendAudit(
        prev,
        'Fund Transfer',
        'Accounting',
        `${formatBDT(payload.amount, prev.settings.currencySymbol)}: ${fromAcc.accountName} → ${toAcc.accountName}`
      ),
    }));
    notify(`Transferred ${formatBDT(payload.amount, db.settings.currencySymbol)} to ${toAcc.accountName}.`);
  };

  // Email-based Role Assignments CRUD
  const handleSaveRoleAssignment = (ra: RoleAssignment, isNew: boolean) => {
    setDb((prev) => {
      const list = prev.roleAssignments || [];
      return {
        ...prev,
        roleAssignments: isNew ? [ra, ...list] : list.map((x) => (x.id === ra.id ? ra : x)),
        auditLogs: appendAudit(prev, isNew ? 'Role Assigned' : 'Role Updated', 'Settings', `${ra.email} → ${ra.role}`),
      };
    });
    notify(`Saved role assignment for ${ra.email}.`);
  };

  const handleDeleteRoleAssignment = (id: string) => {
    const target = (db.roleAssignments || []).find((x) => x.id === id);
    if (!target) return;
    setConfirmDialog({
      open: true,
      title: `Remove role assignment for ${target.email}?`,
      description: 'This email will no longer be locked to that role or building scope.',
      confirmLabel: 'Remove Assignment',
      tone: 'danger',
      onConfirm: () => {
        setDb((prev) => ({
          ...prev,
          roleAssignments: (prev.roleAssignments || []).filter((x) => x.id !== id),
          auditLogs: appendAudit(prev, 'Role Assignment Removed', 'Settings', target.email),
        }));
        setConfirmDialog(null);
        notify(`Removed role assignment for ${target.email}.`);
      },
    });
  };

  // Real Google Sheets API actions (with explicit ConfirmModal for mutations)
  const handleCreateWorkbook = async () => {
    if (!token) return requireAuthReentry('Please sign in with Google again to create a workbook.');
    setSyncBusy(true);
    try {
      const meta = await createErpSpreadsheet(token, `${db.settings.companyName} — EstateLedger ERP`);
      const nextDb: ErpDatabase = {
        ...db,
        settings: { ...db.settings, googleSheetId: meta.spreadsheetId, googleSheetUrl: meta.spreadsheetUrl },
      };
      const result = await syncDatabaseToSheet(token, meta.spreadsheetId, nextDb);
      setDb({
        ...nextDb,
        settings: { ...nextDb.settings, lastSheetSync: result.syncedAt },
        auditLogs: appendAudit(nextDb, 'Google Sheet Created', 'Google Sheets', meta.spreadsheetId),
      });
      notify(`Created workbook and synced ${result.rowCount} rows across ${result.tabCount} tabs.`);
    } catch (err) {
      if (err instanceof SheetsAuthError) requireAuthReentry(err.message);
      else notify(err instanceof Error ? err.message : 'Failed to create Google Sheet.', 'error');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSyncToSheets = () => {
    if (!token) return requireAuthReentry('Please sign in with Google again to sync.');
    if (!db.settings.googleSheetId) return notify('Enter or create a Google Spreadsheet ID first.', 'error');
    setConfirmDialog({
      open: true,
      title: 'Overwrite Google Sheet tabs with current ERP data?',
      description: `All ${ERP_SHEET_TABS.length} EstateLedger tabs inside the connected spreadsheet will be refreshed with your latest buildings, tenants, billing, salaries, expenses, transfers, role assignments, and backup snapshot.`,
      details: [`Spreadsheet ID: ${db.settings.googleSheetId}`, `Buildings: ${db.buildings.length} · Tenants: ${db.tenants.length} · Invoices: ${db.invoices.length}`],
      confirmLabel: 'Sync & Overwrite',
      onConfirm: async () => {
        setSyncBusy(true);
        try {
          const result = await syncDatabaseToSheet(token, db.settings.googleSheetId, db);
          lastSyncedHashRef.current = computeSyncPayloadHash(db);
          setAutoSyncStatus('idle');
          setDb((prev) => ({
            ...prev,
            settings: { ...prev.settings, lastSheetSync: result.syncedAt },
            auditLogs: appendAudit(prev, 'Sheets Sync Completed', 'Google Sheets', `${result.rowCount} rows synced`),
          }));
          notify(`Synced ${result.rowCount} rows across ${result.tabCount} tabs to Google Sheets.`);
        } catch (err) {
          if (err instanceof SheetsAuthError) requireAuthReentry(err.message);
          else notify(err instanceof Error ? err.message : 'Sync failed.', 'error');
        } finally {
          setSyncBusy(false);
          setConfirmDialog(null);
        }
      },
    });
  };

  const handleRestoreFromSheets = () => {
    if (!token) return requireAuthReentry('Please sign in with Google again to restore.');
    if (!db.settings.googleSheetId) return notify('Enter a Google Spreadsheet ID first.', 'error');
    setConfirmDialog({
      open: true,
      title: 'Restore ERP data from Google Sheets?',
      description: 'Your current local workspace records will be replaced by the snapshot saved in the connected Google Sheet.',
      confirmLabel: 'Restore Snapshot',
      tone: 'danger',
      onConfirm: async () => {
        setSyncBusy(true);
        try {
          const restored = normalizeDatabase(await restoreDatabaseFromSheet(token, db.settings.googleSheetId));
          lastSyncedHashRef.current = computeSyncPayloadHash(restored);
          setDb(restored);
          notify('Restored ERP database from Google Sheets snapshot.');
        } catch (err) {
          if (err instanceof SheetsAuthError) requireAuthReentry(err.message);
          else notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
        } finally {
          setSyncBusy(false);
          setConfirmDialog(null);
        }
      },
    });
  };

  // Google Apps Script backup webhook handlers
  const handleTestAppsScript = async () => {
    if (!db.settings.appsScriptUrl) return;
    setSyncBusy(true);
    try {
      const res = await testAppsScriptConnection(db.settings.appsScriptUrl);
      if (res.ok) notify(`Connected to "${res.spreadsheetName}" (${res.sheets?.length || 0} sheets).`);
      else notify(res.error || 'Apps Script health check failed.', 'error');
    } catch {
      notify('Could not reach Apps Script Web App URL. Verify deployment access is set to "Anyone".', 'error');
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePushAppsScriptBackup = () => {
    if (!db.settings.appsScriptUrl) return;
    setConfirmDialog({
      open: true,
      title: 'Push backup to Google Apps Script?',
      description: 'This sends a full snapshot of your ERP data to your deployed Google Apps Script Web App and updates the sheet tabs and Backup_History log.',
      confirmLabel: 'Push Backup',
      onConfirm: async () => {
        setSyncBusy(true);
        try {
          const res = await pushBackupToAppsScript(db.settings.appsScriptUrl, db);
          if (res.ok) {
            setDb((prev) => ({
              ...prev,
              settings: { ...prev.settings, lastBackupAt: res.syncedAt || new Date().toISOString() },
              auditLogs: appendAudit(prev, 'Apps Script Backup', 'Backup', `${res.rowsWritten || 0} rows backed up`),
            }));
            notify(`Apps Script backup complete (${res.rowsWritten || 0} rows written).`);
          } else {
            notify(res.error || 'Apps Script backup failed.', 'error');
          }
        } catch {
          notify('Failed to push backup to Apps Script URL.', 'error');
        } finally {
          setSyncBusy(false);
          setConfirmDialog(null);
        }
      },
    });
  };

  const handlePullAppsScriptBackup = () => {
    if (!db.settings.appsScriptUrl) return;
    setConfirmDialog({
      open: true,
      title: 'Restore ERP data from Apps Script backup?',
      description: 'Your current workspace data will be replaced by the latest snapshot stored by your Google Apps Script.',
      confirmLabel: 'Restore Data',
      tone: 'danger',
      onConfirm: async () => {
        setSyncBusy(true);
        try {
          const res = await pullBackupFromAppsScript(db.settings.appsScriptUrl);
          if (res.ok && res.data) {
            setDb(res.data);
            notify('Restored ERP database from Google Apps Script backup.');
          } else {
            notify(res.error || 'No backup snapshot found.', 'error');
          }
        } catch {
          notify('Failed to restore from Apps Script URL.', 'error');
        } finally {
          setSyncBusy(false);
          setConfirmDialog(null);
        }
      },
    });
  };

  const handleImportJsonBackup = (nextDb: ErpDatabase) => {
    setConfirmDialog({
      open: true,
      title: 'Restore from JSON backup file?',
      description: `This will replace your current workspace with ${nextDb.buildings.length} buildings, ${nextDb.tenants.length} tenants, and ${nextDb.invoices.length} invoices.`,
      confirmLabel: 'Replace & Restore',
      tone: 'danger',
      onConfirm: () => {
        setDb(nextDb);
        setConfirmDialog(null);
        notify('Restored ERP database from JSON backup.');
      },
    });
  };

  const handleResetDemoData = () => {
    setConfirmDialog({
      open: true,
      title: 'Reset sample demo data?',
      description: 'This replaces local workspace records with the default Bangladesh multi-building demo dataset.',
      confirmLabel: 'Reset Data',
      tone: 'danger',
      onConfirm: () => {
        setDb(createSeedDatabase(user?.email || 'owner@estateledger.bd', user?.displayName || 'Kamrul Hasan Chowdhury'));
        setConfirmDialog(null);
        notify('Sample demo data restored.');
      },
    });
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9]">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0F2342] border-t-transparent" />
          <div className="text-sm font-medium text-slate-600">Checking session...</div>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutScreen
        authStatus={authStatus}
        onGoogleSignIn={handleLogin}
        onPasswordLogin={handlePasswordLogin}
        onSetupSuperAdmin={handleSetupSuperAdmin}
        onRegisterTenant={handleRegisterTenant}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const lang = db.settings.language;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900">
      <Sidebar
        active={section}
        role={role}
        lang={lang}
        companyName={db.settings.companyName}
        mobileOpen={mobileOpen}
        pendingRegistrationsCount={serverAccount?.role === 'super_admin' ? pendingRegistrationsCount : 0}
        onSelect={setSection}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopBar
          section={section}
          lang={lang}
          role={role}
          roleLocked={roleLocked}
          autoSyncEnabled={Boolean(db.settings.autoSyncEnabled && db.settings.googleSheetId)}
          autoSyncStatus={autoSyncStatus}
          buildings={db.buildings}
          selectedBuildingId={selectedBuildingId}
          userEmail={serverAccount?.email || user?.email || ''}
          userName={serverAccount?.name || user?.displayName || db.settings.ownerName}
          onOpenMobile={() => setMobileOpen(true)}
          onChangeBuilding={(id) => {
            if (roleLocked && (role === 'manager' || role === 'caretaker')) return;
            setSelectedBuildingId(id);
          }}
          onChangeRole={handleRoleChange}
          onToggleLanguage={handleLanguageChange}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1480px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              db={db}
              lang={lang}
              role={role}
              selectedBuildingId={selectedBuildingId}
              onNavigate={setSection}
              onExportExcel={() => {
                exportFullExcelWorkbook(db);
                notify('Exported EstateLedger Excel workbook (.xlsx).');
              }}
            />
          )}
          {section === 'buildings' && (
            <BuildingsView
              db={db}
              role={role}
              selectedBuildingId={selectedBuildingId}
              onSaveBuilding={handleSaveBuilding}
              onArchiveBuilding={handleArchiveBuilding}
              onDeleteBuilding={handleDeleteBuilding}
              onSaveUnit={handleSaveUnit}
              onDeleteUnit={handleDeleteUnit}
            />
          )}
          {section === 'tenants' && (
            <TenantsView
              db={db}
              selectedBuildingId={selectedBuildingId}
              pendingRegistrationsCount={serverAccount?.role === 'super_admin' ? pendingRegistrationsCount : 0}
              onOpenApprovals={() => setSection('users')}
              onSaveTenant={handleSaveTenant}
              onDeleteTenant={handleDeleteTenant}
              onOpenPoliceForm={(t) => setPoliceTenant(t)}
              onRenewTenant={handleRenewTenant}
            />
          )}
          {section === 'billing' && (
            <BillingPaymentsView
              db={db}
              role={role}
              selectedBuildingId={selectedBuildingId}
              waConfigured={waConfigured}
              onGenerateMonthlyInvoices={handleGenerateMonthlyInvoices}
              onRecordPayment={handleRecordPayment}
              onVerifyPayment={handleVerifyPayment}
              onOpenReceipt={(p) => setReceiptPayment(p)}
              onOpenInvoice={(inv) => setInvoicePreview(inv)}
              onSendInvoiceEmail={handleSendInvoiceEmail}
              onSendReceiptEmail={handleSendReceiptEmail}
              onSendInvoiceWhatsApp={handleSendInvoiceWhatsApp}
              onSendReceiptWhatsApp={handleSendReceiptWhatsApp}
              onBulkEmailInvoices={handleBulkEmailInvoices}
              onBulkEmailReceipts={handleBulkEmailReceipts}
            />
          )}
          {section === 'dues' && (
            <DuesView
              db={db}
              selectedBuildingId={selectedBuildingId}
              waConfigured={waConfigured}
              onApplyLateFee={handleApplyLateFee}
              onSendReminderEmail={handleSendInvoiceEmail}
              onBulkSendReminders={handleBulkSendReminders}
              onSendReminderWhatsApp={handleSendInvoiceWhatsApp}
              onBulkSendWhatsAppReminders={handleBulkSendWhatsAppReminders}
            />
          )}
          {section === 'utilities' && (
            <UtilitiesView
              db={db}
              selectedBuildingId={selectedBuildingId}
              onSaveUtility={handleSaveUtility}
              onToggleUtilityPaid={handleToggleUtilityPaid}
            />
          )}
          {section === 'staff' && (
            <StaffView
              db={db}
              selectedBuildingId={selectedBuildingId}
              onSaveEmployee={handleSaveEmployee}
              onGenerateSalaries={handleGenerateSalaries}
              onPaySalary={handlePaySalary}
              onOpenPayslip={(s) => setPayslipSalary(s)}
            />
          )}
          {section === 'expenses' && (
            <ExpensesView
              db={db}
              role={role}
              selectedBuildingId={selectedBuildingId}
              onSaveExpense={handleSaveExpense}
              onUpdateApproval={handleUpdateExpenseApproval}
            />
          )}
          {section === 'maintenance' && (
            <MaintenanceView
              db={db}
              selectedBuildingId={selectedBuildingId}
              waConfigured={waConfigured}
              onSaveTicket={handleSaveTicket}
              onUpdateTicketStatus={handleUpdateTicketStatus}
              onSendMaintenanceWhatsApp={handleSendMaintenanceWhatsApp}
            />
          )}
          {section === 'accounting' && (
            <AccountingReportsView
              db={db}
              selectedBuildingId={selectedBuildingId}
              onExportExcel={() => {
                exportFullExcelWorkbook(db);
                notify('Exported EstateLedger Excel workbook (.xlsx).');
              }}
              onSaveAccount={handleSaveAccount}
              onDeleteAccount={handleDeleteAccount}
              onTransferFunds={handleTransferFunds}
            />
          )}
          {section === 'documents' && (
            <DocumentsNotificationsView
              db={db}
              selectedBuildingId={selectedBuildingId}
              waConfigured={waConfigured}
              onSaveDocument={handleSaveDocument}
              onSendCustomEmail={(to, subject, body, recipientName) =>
                queueEmailWithConfirmation({
                  to,
                  recipientName,
                  subject,
                  plainSummary: body.slice(0, 140),
                  htmlBody: `<p>${body.replace(/\n/g, '<br/>')}</p>`,
                })
              }
              onSendCustomWhatsApp={(phone, subject, body, recipientName) => {
                void sendAndLogWhatsApp({
                  phone,
                  recipientName,
                  subject,
                  body: `${subject}\n\n${body}`,
                });
              }}
            />
          )}
          {section === 'sheets_backup' && (
            <SheetsBackupView
              db={db}
              syncBusy={syncBusy}
              autoSyncStatus={autoSyncStatus}
              onUpdateSettings={updateSettings}
              onCreateWorkbook={handleCreateWorkbook}
              onSyncToSheets={handleSyncToSheets}
              onRestoreFromSheets={handleRestoreFromSheets}
              onTestAppsScript={handleTestAppsScript}
              onPushAppsScriptBackup={handlePushAppsScriptBackup}
              onPullAppsScriptBackup={handlePullAppsScriptBackup}
              onImportJsonBackup={(next) => handleImportJsonBackup(normalizeDatabase(next))}
              onNotify={notify}
            />
          )}
          {section === 'users' && isAdminRole(role) && (
            <UsersAccessView
              db={db}
              currentUser={serverAccount}
              activeRole={role}
              onNotify={notify}
              onSaveTenant={handleSaveTenant}
              onPendingCountChange={setPendingRegistrationsCount}
              onRecordApprovalAudit={(action, details) => {
                setDb((prev) => ({
                  ...prev,
                  auditLogs: appendAudit(prev, action, 'Users & Access', details),
                }));
              }}
            />
          )}
          {section === 'settings' && (
            <SettingsView
              db={db}
              onSaveSettings={(next) => {
                setDb((prev) => ({
                  ...prev,
                  settings: next,
                  auditLogs: appendAudit(prev, 'Settings Updated', 'Settings', next.companyName),
                }));
                notify('System settings saved.');
              }}
              onResetDemoData={handleResetDemoData}
              onSaveRoleAssignment={handleSaveRoleAssignment}
              onDeleteRoleAssignment={handleDeleteRoleAssignment}
            />
          )}
          {section === 'tenant_portal' && (
            <TenantPortalView
              db={db}
              lockedTenantId={lockedTenantId}
              onOpenReceipt={(p) => setReceiptPayment(p)}
              onOpenPoliceForm={(t) => setPoliceTenant(t)}
              onOpenAgreement={(t) => setAgreementTenant(t)}
              onOpenDepositStatement={(t) => setDepositStatementTenant(t)}
              onSubmitProof={(invoiceId, amount, method, reference) =>
                handleRecordPayment({
                  invoiceId,
                  amount,
                  method,
                  reference,
                  paymentDate: todayISO(),
                  purpose: 'Tenant Submitted Payment Proof',
                })
              }
              onSubmitComplaint={handleSaveTicket}
            />
          )}
        </main>
      </div>

      <MoneyReceiptModal
        payment={receiptPayment}
        tenant={db.tenants.find((t) => t.id === receiptPayment?.tenantId)}
        building={db.buildings.find((b) => b.id === receiptPayment?.buildingId)}
        unit={db.units.find((u) => u.id === receiptPayment?.unitId)}
        settings={db.settings}
        waConfigured={waConfigured}
        onClose={() => setReceiptPayment(null)}
        onSendEmail={handleSendReceiptEmail}
        onSendWhatsApp={handleSendReceiptWhatsApp}
      />

      <RentInvoiceModal
        invoice={invoicePreview}
        tenant={db.tenants.find((t) => t.id === invoicePreview?.tenantId)}
        building={db.buildings.find((b) => b.id === invoicePreview?.buildingId)}
        unit={db.units.find((u) => u.id === invoicePreview?.unitId)}
        settings={db.settings}
        waConfigured={waConfigured}
        onClose={() => setInvoicePreview(null)}
        onSendEmail={handleSendInvoiceEmail}
        onSendWhatsApp={handleSendInvoiceWhatsApp}
      />

      <SalaryPayslipModal
        salary={payslipSalary}
        employee={db.employees.find((e) => e.id === payslipSalary?.employeeId)}
        building={db.buildings.find((b) => b.id === payslipSalary?.buildingId)}
        settings={db.settings}
        onClose={() => setPayslipSalary(null)}
      />

      <BdPoliceFormModal
        tenant={policeTenant}
        building={db.buildings.find((b) => b.id === policeTenant?.buildingId)}
        unit={db.units.find((u) => u.id === policeTenant?.unitId)}
        settings={db.settings}
        onClose={() => setPoliceTenant(null)}
      />

      <RentalAgreementModal
        tenant={agreementTenant}
        building={db.buildings.find((b) => b.id === agreementTenant?.buildingId)}
        unit={db.units.find((u) => u.id === agreementTenant?.unitId)}
        agreementDoc={db.documents.find(
          (d) =>
            d.tenantId === agreementTenant?.id &&
            d.category === 'Rental Agreement' &&
            d.accessLevel === 'Tenant & Management'
        )}
        settings={db.settings}
        onClose={() => setAgreementTenant(null)}
      />

      <SecurityDepositStatementModal
        tenant={depositStatementTenant}
        building={db.buildings.find((b) => b.id === depositStatementTenant?.buildingId)}
        unit={db.units.find((u) => u.id === depositStatementTenant?.unitId)}
        invoices={db.invoices.filter((i) => i.tenantId === depositStatementTenant?.id)}
        payments={db.payments.filter((p) => p.tenantId === depositStatementTenant?.id)}
        settings={db.settings}
        onClose={() => setDepositStatementTenant(null)}
      />

      <BulkEmailModal
        state={bulkEmail}
        onConfirmStart={runBulkEmailDispatch}
        onClose={() => setBulkEmail(null)}
      />

      <ConfirmModal dialog={confirmDialog} busy={syncBusy} onClose={() => setConfirmDialog(null)} />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg no-print ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-teal-200 bg-white text-slate-900'
          }`}
          role="status"
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
