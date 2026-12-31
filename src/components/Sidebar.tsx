import {
  LayoutDashboard,
  Building2,
  Users,
  ReceiptText,
  AlertCircle,
  Zap,
  Briefcase,
  Wallet,
  Wrench,
  BarChart3,
  FolderLock,
  FileSpreadsheet,
  Settings,
  UserCircle2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Language, NavSection, UserRole } from '../types/erp';
import { tr } from '../i18n/translations';

interface SidebarProps {
  active: NavSection;
  role: UserRole;
  lang: Language;
  companyName: string;
  mobileOpen: boolean;
  pendingRegistrationsCount?: number;
  onSelect: (section: NavSection) => void;
  onCloseMobile: () => void;
}

const ROLE_ALLOWED_SECTIONS: Record<UserRole, NavSection[]> = {
  super_admin: [
    'dashboard',
    'buildings',
    'tenants',
    'billing',
    'dues',
    'utilities',
    'staff',
    'expenses',
    'maintenance',
    'accounting',
    'documents',
    'sheets_backup',
    'users',
    'settings',
  ],
  function_admin: [
    'dashboard',
    'buildings',
    'tenants',
    'billing',
    'dues',
    'utilities',
    'staff',
    'expenses',
    'maintenance',
    'accounting',
    'documents',
    'sheets_backup',
    'users',
    'settings',
  ],
  manager: [
    'dashboard',
    'buildings',
    'tenants',
    'billing',
    'dues',
    'utilities',
    'staff',
    'expenses',
    'maintenance',
    'documents',
    'sheets_backup',
  ],
  caretaker: ['dashboard', 'buildings', 'utilities', 'maintenance'],
  accountant: ['dashboard', 'billing', 'dues', 'utilities', 'staff', 'expenses', 'accounting', 'sheets_backup'],
  tenant: ['tenant_portal'],
};

const NAV_ITEMS: { id: NavSection; icon: typeof LayoutDashboard; group: 'main' | 'ops' | 'admin' }[] = [
  { id: 'dashboard', icon: LayoutDashboard, group: 'main' },
  { id: 'buildings', icon: Building2, group: 'main' },
  { id: 'tenants', icon: Users, group: 'main' },
  { id: 'billing', icon: ReceiptText, group: 'main' },
  { id: 'dues', icon: AlertCircle, group: 'main' },
  { id: 'utilities', icon: Zap, group: 'ops' },
  { id: 'staff', icon: Briefcase, group: 'ops' },
  { id: 'expenses', icon: Wallet, group: 'ops' },
  { id: 'maintenance', icon: Wrench, group: 'ops' },
  { id: 'accounting', icon: BarChart3, group: 'admin' },
  { id: 'documents', icon: FolderLock, group: 'admin' },
  { id: 'sheets_backup', icon: FileSpreadsheet, group: 'admin' },
  { id: 'users', icon: ShieldCheck, group: 'admin' },
  { id: 'settings', icon: Settings, group: 'admin' },
  { id: 'tenant_portal', icon: UserCircle2, group: 'main' },
];

export function Sidebar({
  active,
  role,
  lang,
  companyName,
  mobileOpen,
  pendingRegistrationsCount = 0,
  onSelect,
  onCloseMobile,
}: SidebarProps) {
  const allowed = ROLE_ALLOWED_SECTIONS[role];
  const items = NAV_ITEMS.filter((i) => allowed.includes(i.id));

  const renderGroup = (label: string, groupKey: 'main' | 'ops' | 'admin') => {
    const groupItems = items.filter((i) => i.group === groupKey);
    if (!groupItems.length) return null;
    return (
      <div className="mb-5">
        <div className="mb-1.5 px-3 text-[11px] font-medium text-slate-400">{label}</div>
        <div className="space-y-0.5">
          {groupItems.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const showPending = item.id === 'users' && role === 'super_admin' && pendingRegistrationsCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600/20 text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-300' : 'text-slate-400'}`} />
                <span className="truncate flex-1">{tr(lang, item.id)}</span>
                {showPending && (
                  <span className="shrink-0 rounded-md bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950 tabular-nums">
                    {pendingRegistrationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#0F2342] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600">
            <Building2 className="h-4 w-4 text-white" />
          </div>
          <span className="truncate text-base font-semibold tracking-tight">{tr(lang, 'appName')}</span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {renderGroup(lang === 'bn' ? 'প্রধান' : 'Core Operations', 'main')}
        {renderGroup(lang === 'bn' ? 'পরিচালনা' : 'Building Ops', 'ops')}
        {renderGroup(lang === 'bn' ? 'রিপোর্ট ও ব্যাকআপ' : 'Finance & Sync', 'admin')}
      </nav>

      <div className="border-t border-white/10 px-4 py-3 text-xs text-slate-400">
        <div className="truncate font-medium text-slate-200">{companyName}</div>
        <div className="mt-0.5 truncate">{tr(lang, role)}</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 no-print">
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={onCloseMobile} />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
