import * as XLSX from 'xlsx';
import { ErpDatabase } from '../types/erp';
import { downloadBlob, todayISO } from '../utils/format';

function flattenRows<T extends object>(items: T[]): Record<string, string | number | boolean>[] {
  return items.map((item) => {
    const out: Record<string, string | number | boolean> = {};
    Object.entries(item as Record<string, unknown>).forEach(([k, v]) => {
      if (v === undefined || v === null) out[k] = '';
      else if (typeof v === 'object') out[k] = JSON.stringify(v);
      else out[k] = v as string | number | boolean;
    });
    return out;
  });
}

export function exportFullExcelWorkbook(db: ErpDatabase): void {
  const wb = XLSX.utils.book_new();
  const sheets: [string, object[]][] = [
    ['Buildings', db.buildings],
    ['Floors', db.floors],
    ['Units', db.units],
    ['Tenants', db.tenants],
    ['Invoices', db.invoices],
    ['Payments', db.payments],
    ['Utilities', db.utilities],
    ['Employees', db.employees],
    ['Salaries', db.salaries],
    ['Expenses', db.expenses],
    ['Maintenance', db.maintenance],
    ['Notifications', db.notifications],
    ['Documents', db.documents],
    ['Accounts', db.accounts],
    ['Transfers', db.transfers || []],
    ['RoleAssignments', db.roleAssignments || []],
    ['AuditLogs', db.auditLogs],
    ['Settings', [db.settings]],
  ];

  sheets.forEach(([name, data]) => {
    const rows = flattenRows(data);
    const ws = rows.length
      ? XLSX.utils.json_to_sheet(rows)
      : XLSX.utils.aoa_to_sheet([['No records']]);
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  });

  XLSX.writeFile(wb, `EstateLedger_ERP_${todayISO()}.xlsx`);
}

export function exportCsvTable<T extends object>(items: T[], fileNamePrefix: string): void {
  if (!items.length) {
    downloadBlob('No records\n', `${fileNamePrefix}_${todayISO()}.csv`, 'text/csv;charset=utf-8');
    return;
  }
  const rows = flattenRows(items);
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  // Prepend UTF-8 BOM so Excel opens Bangla script cleanly.
  downloadBlob(`\uFEFF${csv}`, `${fileNamePrefix}_${todayISO()}.csv`, 'text/csv;charset=utf-8');
}

export function exportJsonBackup(db: ErpDatabase): void {
  const payload = {
    app: 'EstateLedger ERP',
    exportedAt: new Date().toISOString(),
    version: '1.0',
    database: db,
  };
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `EstateLedger_Backup_${todayISO()}.json`,
    'application/json;charset=utf-8'
  );
}

export function parseJsonBackup(rawText: string): ErpDatabase {
  const parsed = JSON.parse(rawText);
  const db: ErpDatabase = parsed?.database ? parsed.database : parsed;
  if (!db || !Array.isArray(db.buildings) || !Array.isArray(db.units) || !Array.isArray(db.tenants)) {
    throw new Error('Selected JSON file is not a valid EstateLedger ERP backup.');
  }
  return db;
}
