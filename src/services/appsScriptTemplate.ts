import { ErpDatabase } from '../types/erp';

export const APPS_SCRIPT_CODE = `/**
 * EstateLedger ERP — Google Sheets Backup & Sync Connector (Code.gs)
 *
 * Setup:
 * 1. Create a Google Sheet (or open an existing one).
 * 2. Go to Extensions -> Apps Script.
 * 3. Replace Code.gs contents with this script and click Save.
 * 4. Click Deploy -> New deployment -> Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone (or Anyone within your organization)
 * 5. Copy the Web App URL and paste it in EstateLedger ERP -> Google Sheets & Backup.
 * 6. (Optional) Run setupDailyBackupTrigger() once from the Apps Script toolbar
 *    to create an automated daily Drive snapshot backup of this spreadsheet.
 */

var SNAPSHOT_SHEET = 'ERP_Backup_Meta';

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'health';
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  if (action === 'pull') {
    try {
      var meta = ss.getSheetByName(SNAPSHOT_SHEET);
      if (!meta) {
        return jsonResponse({ ok: false, error: 'No backup snapshot found yet.' });
      }
      var rows = meta.getDataRange().getValues();
      var kv = {};
      for (var i = 1; i < rows.length; i++) {
        if (rows[i][0]) kv[String(rows[i][0])] = String(rows[i][1] || '');
      }
      var chunks = Number(kv['SnapshotChunks'] || 0);
      var json = '';
      for (var c = 0; c < chunks; c++) {
        json += kv['Snapshot_' + c] || '';
      }
      return jsonResponse({ ok: true, syncedAt: kv['SyncedAt'] || '', data: JSON.parse(json) });
    } catch (err) {
      return jsonResponse({ ok: false, error: String(err) });
    }
  }

  return jsonResponse({
    ok: true,
    spreadsheetName: ss.getName(),
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    sheets: ss.getSheets().map(function (s) { return s.getName(); }),
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var payload = JSON.parse(e.postData.contents);
    if (!payload || !payload.database) {
      return jsonResponse({ ok: false, error: 'Missing database payload.' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var db = payload.database;
    var now = new Date().toISOString();

    var tabMap = {
      Buildings: db.buildings || [],
      Floors: db.floors || [],
      Units: db.units || [],
      Tenants: db.tenants || [],
      Invoices: db.invoices || [],
      Payments: db.payments || [],
      Utilities: db.utilities || [],
      Employees: db.employees || [],
      Salaries: db.salaries || [],
      Expenses: db.expenses || [],
      Maintenance: db.maintenance || [],
      Notifications: db.notifications || [],
      Documents: db.documents || [],
      Accounts: db.accounts || [],
      Transfers: db.transfers || [],
      RoleAssignments: db.roleAssignments || [],
      AuditLogs: db.auditLogs || [],
      Settings: db.settings ? [db.settings] : []
    };

    var totalRows = 0;
    Object.keys(tabMap).forEach(function (sheetName) {
      totalRows += writeObjectsToSheet(ss, sheetName, tabMap[sheetName]);
    });

    // Save chunked JSON snapshot for lossless restore
    var snapshotStr = JSON.stringify(db);
    var chunkSize = 40000;
    var chunks = [];
    for (var i = 0; i < snapshotStr.length; i += chunkSize) {
      chunks.push(snapshotStr.slice(i, i + chunkSize));
    }

    var metaRows = [
      ['Key', 'Value'],
      ['App', 'EstateLedger ERP'],
      ['SyncedAt', now],
      ['BackupReason', payload.reason || 'Manual Backup'],
      ['BuildingsCount', (db.buildings || []).length],
      ['TenantsCount', (db.tenants || []).length],
      ['InvoicesCount', (db.invoices || []).length],
      ['PaymentsCount', (db.payments || []).length],
      ['SnapshotChunks', chunks.length]
    ];
    chunks.forEach(function (ch, idx) {
      metaRows.push(['Snapshot_' + idx, ch]);
    });

    var metaSheet = getOrCreateSheet(ss, SNAPSHOT_SHEET);
    metaSheet.clearContents();
    metaSheet.getRange(1, 1, metaRows.length, 2).setValues(metaRows);
    metaSheet.setFrozenRows(1);

    // Log backup history
    var history = getOrCreateSheet(ss, 'Backup_History');
    if (history.getLastRow() === 0) {
      history.appendRow(['Timestamp', 'Reason', 'RowsWritten', 'Buildings', 'Tenants', 'Invoices']);
      history.setFrozenRows(1);
    }
    history.appendRow([
      now,
      payload.reason || 'Manual Backup',
      totalRows,
      (db.buildings || []).length,
      (db.tenants || []).length,
      (db.invoices || []).length
    ]);

    return jsonResponse({
      ok: true,
      syncedAt: now,
      spreadsheetUrl: ss.getUrl(),
      rowsWritten: totalRows
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function writeObjectsToSheet(ss, name, items) {
  var sheet = getOrCreateSheet(ss, name);
  sheet.clearContents();
  if (!items || !items.length) {
    sheet.getRange(1, 1).setValue('No records');
    return 0;
  }
  var headers = [];
  items.forEach(function (row) {
    Object.keys(row).forEach(function (k) {
      if (headers.indexOf(k) === -1) headers.push(k);
    });
  });
  var values = [headers];
  items.forEach(function (row) {
    values.push(headers.map(function (h) {
      var v = row[h];
      if (v === undefined || v === null) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    }));
  });
  sheet.getRange(1, 1, values.length, headers.length).setValues(values);
  sheet.setFrozenRows(1);
  return items.length;
}

function getOrCreateSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Optional: Run once to schedule an automated daily backup copy in Google Drive.
 */
function setupDailyBackupTrigger() {
  ScriptApp.newTrigger('createDailyDriveSnapshot')
    .timeBased()
    .everyDays(1)
    .atHour(2)
    .create();
}

function createDailyDriveSnapshot() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stamp = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' — Backup ' + stamp);
}
`;

export async function testAppsScriptConnection(webAppUrl: string): Promise<{
  ok: boolean;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  sheets?: string[];
  error?: string;
}> {
  const url = `${webAppUrl.trim()}${webAppUrl.includes('?') ? '&' : '?'}action=health`;
  const res = await fetch(url, { method: 'GET' });
  const data = await res.json();
  return data;
}

export async function pushBackupToAppsScript(
  webAppUrl: string,
  database: ErpDatabase,
  reason = 'Manual Backup from EstateLedger ERP'
): Promise<{ ok: boolean; syncedAt?: string; spreadsheetUrl?: string; rowsWritten?: number; error?: string }> {
  // Using text/plain avoids CORS preflight failures on Google Apps Script web apps.
  const res = await fetch(webAppUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ database, reason }),
  });
  const data = await res.json();
  return data;
}

export async function pullBackupFromAppsScript(
  webAppUrl: string
): Promise<{ ok: boolean; syncedAt?: string; data?: ErpDatabase; error?: string }> {
  const url = `${webAppUrl.trim()}${webAppUrl.includes('?') ? '&' : '?'}action=pull`;
  const res = await fetch(url, { method: 'GET' });
  const data = await res.json();
  return data;
}
