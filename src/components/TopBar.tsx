import { Menu, LogOut } from 'lucide-react';
import { Building, Language, NavSection, UserRole } from '../types/erp';
import { tr } from '../i18n/translations';

interface TopBarProps {
  section: NavSection;
  lang: Language;
  role: UserRole;
  roleLocked?: boolean;
  autoSyncEnabled?: boolean;
  autoSyncStatus?: 'idle' | 'syncing' | 'error';
  buildings: Building[];
  selectedBuildingId: string;
  userEmail: string;
  userName: string;
  onOpenMobile: () => void;
  onChangeBuilding: (id: string) => void;
  onChangeRole: (role: UserRole) => void;
  onToggleLanguage: (lang: Language) => void;
  onSignOut: () => void;
}

export function TopBar({
  section,
  lang,
  role,
  roleLocked = false,
  autoSyncEnabled = false,
  autoSyncStatus = 'idle',
  buildings,
  selectedBuildingId,
  userEmail,
  userName,
  onOpenMobile,
  onChangeBuilding,
  onChangeRole,
  onToggleLanguage,
  onSignOut,
}: TopBarProps) {
  const showBuildingFilter = role !== 'tenant' && section !== 'settings' && section !== 'sheets_backup';
  const buildingLocked = roleLocked && (role === 'manager' || role === 'caretaker');

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
            {tr(lang, section)}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {autoSyncEnabled && (
          <span
            className={`hidden xl:inline text-[11px] font-medium whitespace-nowrap ${
              autoSyncStatus === 'error'
                ? 'text-red-700'
                : autoSyncStatus === 'syncing'
                ? 'text-teal-700'
                : 'text-slate-500'
            }`}
          >
            {autoSyncStatus === 'syncing'
              ? 'Syncing to Sheets...'
              : autoSyncStatus === 'error'
              ? 'Auto-sync paused'
              : 'Auto-sync on'}
          </span>
        )}

        {showBuildingFilter && (
          <select
            value={selectedBuildingId}
            disabled={buildingLocked}
            onChange={(e) => onChangeBuilding(e.target.value)}
            aria-label="Filter by building"
            title={buildingLocked ? 'Locked to your assigned building' : 'Filter by building'}
            className="hidden md:block h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed"
          >
            {!buildingLocked && <option value="ALL">{tr(lang, 'allBuildings')}</option>}
            {buildings
              .filter((b) => !b.archived)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </select>
        )}

        <select
          value={role}
          disabled={roleLocked}
          onChange={(e) => onChangeRole(e.target.value as UserRole)}
          aria-label={tr(lang, 'roleLabel')}
          title={roleLocked ? 'Role locked to your signed-in account' : tr(lang, 'roleLabel')}
          className="hidden sm:block h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none disabled:bg-slate-50 disabled:opacity-80 disabled:cursor-not-allowed"
        >
          <option value="super_admin">{tr(lang, 'super_admin')}</option>
          <option value="function_admin">{tr(lang, 'function_admin')}</option>
          <option value="manager">{tr(lang, 'manager')}</option>
          <option value="caretaker">{tr(lang, 'caretaker')}</option>
          <option value="accountant">{tr(lang, 'accountant')}</option>
          <option value="tenant">{tr(lang, 'tenant')}</option>
        </select>

        <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => onToggleLanguage('en')}
            className={`rounded-md px-2 py-1 transition-colors whitespace-nowrap ${
              lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onToggleLanguage('bn')}
            className={`rounded-md px-2 py-1 transition-colors whitespace-nowrap ${
              lang === 'bn' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            বাংলা
          </button>
        </div>

        <div className="hidden xl:flex flex-col items-end leading-tight pl-1">
          <span className="max-w-[140px] truncate text-xs font-semibold text-slate-900">{userName}</span>
          <span className="max-w-[140px] truncate text-[11px] text-slate-500">{userEmail}</span>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          title={tr(lang, 'signOut')}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{tr(lang, 'signOut')}</span>
        </button>
      </div>
    </header>
  );
}
