import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  CloudUpload,
  CloudDownload,
  Code2,
} from 'lucide-react';
import { ErpDatabase } from '../../types/erp';
import { APPS_SCRIPT_CODE } from '../../services/appsScriptTemplate';
import {
  exportCsvTable,
  exportFullExcelWorkbook,
  exportJsonBackup,
  parseJsonBackup,
} from '../../services/exporters';
import { downloadBlob } from '../../utils/format';

interface SheetsBackupViewProps {
  db: ErpDatabase;
  syncBusy: boolean;
  autoSyncStatus?: 'idle' | 'syncing' | 'error';
  onUpdateSettings: (patch: Partial<ErpDatabase['settings']>) => void;
  onCreateWorkbook: () => void;
  onSyncToSheets: () => void;
  onRestoreFromSheets: () => void;
  onTestAppsScript: () => void;
  onPushAppsScriptBackup: () => void;
  onPullAppsScriptBackup: () => void;
  onImportJsonBackup: (nextDb: ErpDatabase) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function SheetsBackupView({
  db,
  syncBusy,
  autoSyncStatus = 'idle',
  onUpdateSettings,
  onCreateWorkbook,
  onSyncToSheets,
  onRestoreFromSheets,
  onTestAppsScript,
  onPushAppsScriptBackup,
  onPullAppsScriptBackup,
  onImportJsonBackup,
  onNotify,
}: SheetsBackupViewProps) {
  const [copied, setCopied] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleCopyScript = async () => {
    await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopied(true);
    onNotify('Google Apps Script (Code.gs) copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseJsonBackup(text);
      onImportJsonBackup(parsed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to read backup file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Direct Google Sheets API Sync */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <FileSpreadsheet className="h-5 w-5 text-teal-700" />
              Direct Google Sheets Workbook Sync
            </div>
            <p className="text-sm text-slate-600">
              Create a new multi-tab ERP workbook in your Google account or link an existing Spreadsheet ID to save and restore all records.
            </p>
          </div>
          {db.settings.googleSheetUrl && (
            <a
              href={db.settings.googleSheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
            >
              Open Spreadsheet <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <label className="md:col-span-8 space-y-1">
            <span className="text-xs font-medium text-slate-700">Connected Google Spreadsheet ID</span>
            <input
              value={db.settings.googleSheetId}
              onChange={(e) => onUpdateSettings({ googleSheetId: e.target.value.trim() })}
              placeholder="Paste Spreadsheet ID or click 'Create ERP Workbook' below"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </label>
          <div className="md:col-span-4 flex flex-col justify-end text-xs text-slate-500">
            Last Sync:{' '}
            <span className="font-medium text-slate-800">
              {db.settings.lastSheetSync ? new Date(db.settings.lastSheetSync).toLocaleString() : 'Never synced'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={syncBusy}
            onClick={onCreateWorkbook}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059] disabled:opacity-60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Create ERP Workbook
          </button>
          <button
            type="button"
            disabled={syncBusy || !db.settings.googleSheetId}
            onClick={onSyncToSheets}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <CloudUpload className="h-3.5 w-3.5" /> Save / Sync All Data
          </button>
          <button
            type="button"
            disabled={syncBusy || !db.settings.googleSheetId}
            onClick={onRestoreFromSheets}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <CloudDownload className="h-3.5 w-3.5" /> Restore from Sheets
          </button>

          <label className="ml-auto inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(db.settings.autoSyncEnabled)}
              disabled={!db.settings.googleSheetId}
              onChange={(e) => onUpdateSettings({ autoSyncEnabled: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>
              Auto-sync changes automatically
              {db.settings.autoSyncEnabled && db.settings.googleSheetId && (
                <span className={`ml-1.5 font-normal ${autoSyncStatus === 'error' ? 'text-red-700' : 'text-teal-700'}`}>
                  ({autoSyncStatus === 'syncing' ? 'Syncing...' : autoSyncStatus === 'error' ? 'Paused on error' : 'On'})
                </span>
              )}
            </span>
          </label>
        </div>
      </section>

      {/* 2. Google Apps Script (Code.gs) Backup Option */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Code2 className="h-5 w-5 text-[#0F2342]" />
            Google Apps Script Backup Connector (Code.gs)
          </div>
          <p className="text-sm text-slate-600">
            Deploy the included script inside any Google Sheet to enable webhook backup/restore, a Backup History log tab, and an automated daily Drive snapshot trigger.
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-3 text-xs text-slate-600 md:grid-cols-3">
          <li className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="font-semibold text-slate-900">1. Add Script to Sheet</div>
            <p className="mt-1">Open a Google Sheet → Extensions → Apps Script → paste the downloaded <code className="font-mono">Code.gs</code>.</p>
          </li>
          <li className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="font-semibold text-slate-900">2. Deploy as Web App</div>
            <p className="mt-1">Click Deploy → New deployment → Web app (Execute as: Me, Access: Anyone) and copy the URL.</p>
          </li>
          <li className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="font-semibold text-slate-900">3. Optional Daily Backup</div>
            <p className="mt-1">Run <code className="font-mono">setupDailyBackupTrigger()</code> once inside Apps Script for nightly Drive copies.</p>
          </li>
        </ol>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Code.gs'}
          </button>
          <button
            type="button"
            onClick={() => downloadBlob(APPS_SCRIPT_CODE, 'EstateLedger_Backup_Code.gs', 'text/plain;charset=utf-8')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Download Code.gs
          </button>
          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Code2 className="h-3.5 w-3.5" /> {showCode ? 'Hide Script' : 'Preview Script'}
          </button>
        </div>

        {showCode && (
          <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-[#0A192F] p-4 font-mono text-[11px] leading-relaxed text-slate-100">
            {APPS_SCRIPT_CODE}
          </pre>
        )}

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-12">
          <label className="md:col-span-8 space-y-1">
            <span className="text-xs font-medium text-slate-700">Deployed Apps Script Web App URL</span>
            <input
              value={db.settings.appsScriptUrl}
              onChange={(e) => onUpdateSettings({ appsScriptUrl: e.target.value.trim() })}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </label>
          <div className="md:col-span-4 flex flex-col justify-end text-xs text-slate-500">
            Last Backup:{' '}
            <span className="font-medium text-slate-800">
              {db.settings.lastBackupAt ? new Date(db.settings.lastBackupAt).toLocaleString() : 'No webhook backup yet'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={syncBusy || !db.settings.appsScriptUrl}
            onClick={onTestAppsScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Test Connection
          </button>
          <button
            type="button"
            disabled={syncBusy || !db.settings.appsScriptUrl}
            onClick={onPushAppsScriptBackup}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059] disabled:opacity-50"
          >
            <CloudUpload className="h-3.5 w-3.5" /> Push Backup to Script
          </button>
          <button
            type="button"
            disabled={syncBusy || !db.settings.appsScriptUrl}
            onClick={onPullAppsScriptBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <CloudDownload className="h-3.5 w-3.5" /> Restore from Script
          </button>
        </div>
      </section>

      {/* 3. Export & Offline Backup Center */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">Export &amp; Local Snapshot Backup</h2>
          <p className="text-sm text-slate-600">
            Export complete multi-sheet Excel workbooks, UTF-8 Bangla-safe CSV files, or restore from a JSON snapshot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportFullExcelWorkbook(db)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" /> Export Full Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => exportJsonBackup(db)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Download JSON Backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleFileImport} className="hidden" />
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="mb-2.5 text-xs font-medium text-slate-500">Per-Module CSV Downloads (Excel &amp; Bangla compatible)</div>
          <div className="flex flex-wrap gap-2">
            {[
              ['Buildings', () => exportCsvTable(db.buildings, 'buildings')],
              ['Units / Flats', () => exportCsvTable(db.units, 'units')],
              ['Tenants', () => exportCsvTable(db.tenants, 'tenants')],
              ['Invoices', () => exportCsvTable(db.invoices, 'invoices')],
              ['Payments', () => exportCsvTable(db.payments, 'payments')],
              ['Utilities', () => exportCsvTable(db.utilities, 'utilities')],
              ['Staff', () => exportCsvTable(db.employees, 'employees')],
              ['Salaries', () => exportCsvTable(db.salaries, 'salaries')],
              ['Expenses', () => exportCsvTable(db.expenses, 'expenses')],
              ['Maintenance', () => exportCsvTable(db.maintenance, 'maintenance')],
              ['Transfers', () => exportCsvTable(db.transfers || [], 'transfers')],
              ['Role Assignments', () => exportCsvTable(db.roleAssignments || [], 'role_assignments')],
              ['Audit Logs', () => exportCsvTable(db.auditLogs, 'audit_logs')],
            ].map(([label, fn]) => (
              <button
                key={label as string}
                type="button"
                onClick={fn as () => void}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {label as string} CSV
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
