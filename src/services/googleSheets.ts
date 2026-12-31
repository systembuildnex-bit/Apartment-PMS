import { ErpDatabase } from '../types/erp';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const ERP_SHEET_TABS = [
  'Meta',
  'Buildings',
  'Floors',
  'Units',
  'Tenants',
  'Invoices',
  'Payments',
  'Utilities',
  'Employees',
  'Salaries',
  'Expenses',
  'Maintenance',
  'Notifications',
  'Documents',
  'Accounts',
  'Transfers',
  'RoleAssignments',
  'AuditLogs',
  'Settings',
] as const;

export interface SheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetTitles: string[];
}

export class SheetsAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

async function sheetsFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    throw new SheetsAuthError('Your Google session expired. Please sign in again.');
  }
  if (!res.ok) {
    const body = await res.text();
    let msg = `Google Sheets request failed (${res.status}).`;
    try {
      const parsed = JSON.parse(body);
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      if (body) msg = body.slice(0, 200);
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

function serializeCell(val: unknown): string | number | boolean {
  if (val === undefined || val === null) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

function tableToRows<T extends object>(items: T[]): (string | number | boolean)[][] {
  if (!items.length) return [['_empty']];
  const keySet = new Set<string>();
  items.forEach((item) => Object.keys(item).forEach((k) => keySet.add(k)));
  const headers = Array.from(keySet);
  const rows = items.map((item) => {
    const rec = item as Record<string, unknown>;
    return headers.map((h) => serializeCell(rec[h]));
  });
  return [headers, ...rows];
}

function chunkString(str: string, size = 45000): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks.length ? chunks : [''];
}

export async function createErpSpreadsheet(token: string, title: string): Promise<SheetMetadata> {
  const payload = {
    properties: { title },
    sheets: ERP_SHEET_TABS.map((name, idx) => ({
      properties: {
        sheetId: idx + 1,
        title: name,
        gridProperties: {
          frozenRowCount: 1,
          rowCount: name === 'Meta' ? 60 : 500,
          columnCount: 40,
        },
      },
    })),
  };

  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: { properties: { title: string } }[];
  }>(SHEETS_BASE, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title: data.properties.title,
    sheetTitles: data.sheets.map((s) => s.properties.title),
  };
}

export async function getSpreadsheetMetadata(token: string, spreadsheetId: string): Promise<SheetMetadata> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: { properties: { title: string } }[];
  }>(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`, token);

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title: data.properties.title,
    sheetTitles: (data.sheets || []).map((s) => s.properties.title),
  };
}

async function ensureRequiredTabs(token: string, spreadsheetId: string, existingTitles: string[]): Promise<void> {
  const missing = ERP_SHEET_TABS.filter((t) => !existingTitles.includes(t));
  if (!missing.length) return;

  await sheetsFetch(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: missing.map((title) => ({
        addSheet: {
          properties: {
            title,
            gridProperties: { frozenRowCount: 1, rowCount: 500, columnCount: 40 },
          },
        },
      })),
    }),
  });
}

export async function syncDatabaseToSheet(
  token: string,
  spreadsheetId: string,
  db: ErpDatabase
): Promise<{ syncedAt: string; tabCount: number; rowCount: number }> {
  const meta = await getSpreadsheetMetadata(token, spreadsheetId);
  await ensureRequiredTabs(token, spreadsheetId, meta.sheetTitles);

  const syncedAt = new Date().toISOString();
  const snapshotJson = JSON.stringify({ ...db, settings: { ...db.settings, lastSheetSync: syncedAt } });
  const jsonChunks = chunkString(snapshotJson, 45000);

  const metaRows: (string | number | boolean)[][] = [
    ['Key', 'Value'],
    ['App', 'EstateLedger ERP'],
    ['SchemaVersion', '1.0'],
    ['SyncedAt', syncedAt],
    ['Company', db.settings.companyName],
    ['BuildingsCount', db.buildings.length],
    ['TenantsCount', db.tenants.length],
    ['InvoicesCount', db.invoices.length],
    ['PaymentsCount', db.payments.length],
    ['SnapshotChunks', jsonChunks.length],
    ...jsonChunks.map((chunk, i) => [`Snapshot_${i}`, chunk]),
  ];

  const dataRanges = [
    { range: 'Meta!A1', values: metaRows },
    { range: 'Buildings!A1', values: tableToRows(db.buildings) },
    { range: 'Floors!A1', values: tableToRows(db.floors) },
    { range: 'Units!A1', values: tableToRows(db.units) },
    { range: 'Tenants!A1', values: tableToRows(db.tenants) },
    { range: 'Invoices!A1', values: tableToRows(db.invoices) },
    { range: 'Payments!A1', values: tableToRows(db.payments) },
    { range: 'Utilities!A1', values: tableToRows(db.utilities) },
    { range: 'Employees!A1', values: tableToRows(db.employees) },
    { range: 'Salaries!A1', values: tableToRows(db.salaries) },
    { range: 'Expenses!A1', values: tableToRows(db.expenses) },
    { range: 'Maintenance!A1', values: tableToRows(db.maintenance) },
    { range: 'Notifications!A1', values: tableToRows(db.notifications) },
    { range: 'Documents!A1', values: tableToRows(db.documents) },
    { range: 'Accounts!A1', values: tableToRows(db.accounts) },
    { range: 'Transfers!A1', values: tableToRows(db.transfers || []) },
    { range: 'RoleAssignments!A1', values: tableToRows(db.roleAssignments || []) },
    { range: 'AuditLogs!A1', values: tableToRows(db.auditLogs) },
    { range: 'Settings!A1', values: tableToRows([{ ...db.settings, lastSheetSync: syncedAt }]) },
  ];

  await sheetsFetch(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`, token, {
    method: 'POST',
    body: JSON.stringify({ ranges: ERP_SHEET_TABS.map((t) => `${t}!A1:AN1000`) }),
  });

  await sheetsFetch(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: dataRanges,
    }),
  });

  const rowCount = dataRanges.reduce((acc, r) => acc + Math.max(0, r.values.length - 1), 0);
  return { syncedAt, tabCount: dataRanges.length, rowCount };
}

export async function restoreDatabaseFromSheet(token: string, spreadsheetId: string): Promise<ErpDatabase> {
  const meta = await getSpreadsheetMetadata(token, spreadsheetId);
  if (!meta.sheetTitles.includes('Meta')) {
    throw new Error('This spreadsheet does not contain an EstateLedger "Meta" snapshot tab.');
  }

  const res = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/Meta!A1:B60`,
    token
  );
  const rows = res.values || [];
  const kv = new Map<string, string>();
  rows.slice(1).forEach((r) => {
    if (r[0]) kv.set(r[0], r[1] || '');
  });

  const chunkCount = Number(kv.get('SnapshotChunks') || 0);
  if (!chunkCount) {
    throw new Error('No EstateLedger backup snapshot was found in the Meta tab.');
  }

  let json = '';
  for (let i = 0; i < chunkCount; i++) {
    json += kv.get(`Snapshot_${i}`) || '';
  }

  const parsed = JSON.parse(json) as ErpDatabase;
  if (!parsed || !Array.isArray(parsed.buildings) || !Array.isArray(parsed.tenants)) {
    throw new Error('The snapshot data inside Google Sheets appears incomplete or corrupted.');
  }
  return parsed;
}
