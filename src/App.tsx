import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import {
  AuditLog,
  Building,
  DocumentRecord,
  Employee,
  ErpDatabase,
  Expense,
  Language,
  MaintenanceRequest,
  MaintenanceStatus,
  NavSection,
  NotificationLog,
  Payment,
  PaymentMethod,
  RentInvoice,
  SystemSettings,
  Tenant,
  Unit,
  UserRole,
  UtilityBill,
} from './types/erp';
import { createSeedDatabase } from './data/seedData';
import { googleSignIn, initAuth, logout } from './services/auth';
import {
  createErpSpreadsheet,
  restoreDatabaseFromSheet,
  SheetsAuthError,
  syncDatabaseToSheet,
} from './services/googleSheets';
import { GmailAuthError, sendGmailMessage, wrapBrandedEmailHtml } from './services/gmail';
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
import { BdPoliceFormModal, MoneyReceiptModal } from './components/PrintDocuments';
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

const STORAGE_KEY = 'estateledger_erp_db_v1';

function loadInitialDatabase(): ErpDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ErpDatabase;
      if (parsed && Array.isArray(parsed.buildings) && Array.isArray(parsed.units)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh demo seed if local cache is invalid
  }
  return createSeedDatabase();
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [db, setDb] = useState<ErpDatabase>(() => loadInitialDatabase());
  const [section, setSection] = useState<NavSection>('dashboard');
  const [role, setRole] = useState<UserRole>('owner');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('ALL');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [policeTenant, setPoliceTenant] = useState<Tenant | null>(null);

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

  useEffect(() => {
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
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        if (result.user.email) {
          setDb((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              ownerEmail: prev.settings.ownerEmail || result.user.email || '',
              ownerName: prev.settings.ownerName || result.user.displayName || 'Owner',
            },
          }));
        }
      }
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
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
    setRole(nextRole);
    if (nextRole === 'tenant') {
      setSection('tenant_portal');
    } else if (section === 'tenant_portal') {
      setSection('dashboard');
    }
    if ((nextRole === 'manager' || nextRole === 'caretaker') && selectedBuildingId === 'ALL' && db.buildings[0]) {
      setSelectedBuildingId(db.buildings[0].id);
      notify(`Scoped to ${db.buildings[0].name} for ${nextRole} view.`);
    } else if (nextRole === 'owner' || nextRole === 'accountant') {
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
      receivedBy: user?.displayName || db.settings.ownerName,
      verifiedBy: role === 'owner' || role === 'accountant' ? user?.displayName || db.settings.ownerName : undefined,
      status: role === 'owner' || role === 'accountant' ? 'Verified' : 'Pending Verification',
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
      description: 'All 17 EstateLedger tabs inside the connected spreadsheet will be refreshed with your latest buildings, tenants, billing, salaries, expenses, and backup snapshot.',
      details: [`Spreadsheet ID: ${db.settings.googleSheetId}`, `Buildings: ${db.buildings.length} · Tenants: ${db.tenants.length} · Invoices: ${db.invoices.length}`],
      confirmLabel: 'Sync & Overwrite',
      onConfirm: async () => {
        setSyncBusy(true);
        try {
          const result = await syncDatabaseToSheet(token, db.settings.googleSheetId, db);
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
          const restored = await restoreDatabaseFromSheet(token, db.settings.googleSheetId);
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
    return <SignedOutScreen onSignIn={handleLogin} isSigningIn={isLoggingIn} notice={authNotice} />;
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
        onSelect={setSection}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopBar
          section={section}
          lang={lang}
          role={role}
          buildings={db.buildings}
          selectedBuildingId={selectedBuildingId}
          userEmail={user?.email || ''}
          userName={user?.displayName || db.settings.ownerName}
          onOpenMobile={() => setMobileOpen(true)}
          onChangeBuilding={setSelectedBuildingId}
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
              onSaveTenant={handleSaveTenant}
              onDeleteTenant={handleDeleteTenant}
              onOpenPoliceForm={(t) => setPoliceTenant(t)}
            />
          )}
          {section === 'billing' && (
            <BillingPaymentsView
              db={db}
              role={role}
              selectedBuildingId={selectedBuildingId}
              onGenerateMonthlyInvoices={handleGenerateMonthlyInvoices}
              onRecordPayment={handleRecordPayment}
              onVerifyPayment={handleVerifyPayment}
              onOpenReceipt={(p) => setReceiptPayment(p)}
              onSendInvoiceEmail={handleSendInvoiceEmail}
              onSendReceiptEmail={handleSendReceiptEmail}
            />
          )}
          {section === 'dues' && (
            <DuesView
              db={db}
              selectedBuildingId={selectedBuildingId}
              onApplyLateFee={handleApplyLateFee}
              onSendReminderEmail={handleSendInvoiceEmail}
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
              onSaveTicket={handleSaveTicket}
              onUpdateTicketStatus={handleUpdateTicketStatus}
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
            />
          )}
          {section === 'documents' && (
            <DocumentsNotificationsView
              db={db}
              selectedBuildingId={selectedBuildingId}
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
            />
          )}
          {section === 'sheets_backup' && (
            <SheetsBackupView
              db={db}
              syncBusy={syncBusy}
              onUpdateSettings={updateSettings}
              onCreateWorkbook={handleCreateWorkbook}
              onSyncToSheets={handleSyncToSheets}
              onRestoreFromSheets={handleRestoreFromSheets}
              onTestAppsScript={handleTestAppsScript}
              onPushAppsScriptBackup={handlePushAppsScriptBackup}
              onPullAppsScriptBackup={handlePullAppsScriptBackup}
              onImportJsonBackup={handleImportJsonBackup}
              onNotify={notify}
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
            />
          )}
          {section === 'tenant_portal' && (
            <TenantPortalView
              db={db}
              onOpenReceipt={(p) => setReceiptPayment(p)}
              onOpenPoliceForm={(t) => setPoliceTenant(t)}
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
        onClose={() => setReceiptPayment(null)}
        onSendEmail={handleSendReceiptEmail}
      />

      <BdPoliceFormModal
        tenant={policeTenant}
        building={db.buildings.find((b) => b.id === policeTenant?.buildingId)}
        unit={db.units.find((u) => u.id === policeTenant?.unitId)}
        settings={db.settings}
        onClose={() => setPoliceTenant(null)}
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
