import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, MessageCircle, Pencil, Plus, RotateCcw, Save, Send, Trash2, X } from 'lucide-react';
import { ErpDatabase, RoleAssignment, SystemSettings, UserRole, WhatsAppTemplate } from '../../types/erp';
import { fetchWhatsAppStatus, sendWhatsAppCloudMessage, WhatsAppStatus } from '../../services/whatsapp';
import { resolveWhatsAppTemplates } from '../../utils/whatsappTemplates';
import { WhatsAppTemplatesModal } from '../WhatsAppTemplatesModal';
import { generateId } from '../../utils/format';

interface SettingsViewProps {
  db: ErpDatabase;
  onSaveSettings: (settings: SystemSettings) => void;
  onResetDemoData: () => void;
  onSaveRoleAssignment: (ra: RoleAssignment, isNew: boolean) => void;
  onDeleteRoleAssignment: (id: string) => void;
}

export function SettingsView({
  db,
  onSaveSettings,
  onResetDemoData,
  onSaveRoleAssignment,
  onDeleteRoleAssignment,
}: SettingsViewProps) {
  const [form, setForm] = useState<SystemSettings>(db.settings);
  const [editingRa, setEditingRa] = useState<RoleAssignment | null>(null);
  const [isNewRa, setIsNewRa] = useState(false);
  const [waStatus, setWaStatus] = useState<WhatsAppStatus | null>(null);
  const [waTestPhone, setWaTestPhone] = useState(db.settings.ownerPhone || '');
  const [waTestBusy, setWaTestBusy] = useState(false);
  const [waTestFeedback, setWaTestFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);

  const handleSaveTemplates = (nextTemplates: WhatsAppTemplate[]) => {
    const nextSettings = { ...form, whatsappTemplates: nextTemplates };
    setForm(nextSettings);
    onSaveSettings(nextSettings);
  };

  useEffect(() => {
    let active = true;
    fetchWhatsAppStatus(form.whatsappPhoneId)
      .then((res) => {
        if (active) setWaStatus(res);
      })
      .catch(() => {
        if (active) setWaStatus(null);
      });
    return () => {
      active = false;
    };
  }, [form.whatsappPhoneId]);

  const handleSendWaTest = async () => {
    setWaTestBusy(true);
    setWaTestFeedback(null);
    try {
      const res = await sendWhatsAppCloudMessage({
        to: waTestPhone,
        phoneNumberId: form.whatsappPhoneId || undefined,
        message: `Test message from ${form.companyName}: WhatsApp Business Cloud API is connected and ready to deliver payment reminders and rent receipts.`,
      });
      setWaTestFeedback({
        tone: 'success',
        text: `Test sent to +${res.to}${res.messageId ? ` (ID: ${res.messageId})` : ''}.`,
      });
    } catch (err) {
      setWaTestFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to send WhatsApp test message.',
      });
    } finally {
      setWaTestBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          onSaveSettings(form);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Property Management &amp; System Configuration</h2>
            <p className="text-xs text-slate-500">Applies to money receipts, BD police forms, invoices, and email templates.</p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Company / Property Name</span>
            <input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Owner Full Name</span>
            <input
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Owner Email</span>
            <input
              type="email"
              value={form.ownerEmail}
              onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Owner Phone</span>
            <input
              value={form.ownerPhone}
              onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-700">Registered Office Address</span>
            <input
              value={form.ownerAddress}
              onChange={(e) => setForm({ ...form, ownerAddress: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Currency Symbol</span>
            <input
              value={form.currencySymbol}
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Date Format</span>
            <select
              value={form.dateFormat}
              onChange={(e) => setForm({ ...form, dateFormat: e.target.value as SystemSettings['dateFormat'] })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="DD-MM-YYYY">DD-MM-YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Financial Year</span>
            <input
              value={form.financialYear}
              onChange={(e) => setForm({ ...form, financialYear: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Invoice Prefix</span>
            <input
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Receipt Prefix</span>
            <input
              value={form.receiptPrefix}
              onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Rent Due Day of Month</span>
            <input
              type="number"
              min={1}
              max={28}
              value={form.rentDueDay}
              onChange={(e) => setForm({ ...form, rentDueDay: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-700">Late Fee (%)</span>
            <input
              type="number"
              step="0.5"
              min={0}
              value={form.lateFeePercent}
              onChange={(e) => setForm({ ...form, lateFeePercent: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </label>
          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 text-teal-700" />
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Official WhatsApp Business Cloud API
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Sends instant payment reminders and rent receipts via Meta Graph API ({waStatus?.graphVersion || 'v21.0'}). Access tokens stay strictly on the server.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTemplatesModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5 text-teal-700" /> Manage Templates (
                  {resolveWhatsAppTemplates(form.whatsappTemplates).length})
                </button>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    waStatus?.configured
                      ? 'border-teal-200 bg-teal-50 text-teal-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {waStatus?.configured ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Cloud API Connected
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3 w-3" /> Setup Needed
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-700">
                  WhatsApp Business Phone Number ID
                </span>
                <input
                  value={form.whatsappPhoneId}
                  onChange={(e) => setForm({ ...form, whatsappPhoneId: e.target.value })}
                  placeholder={
                    waStatus?.envPhoneNumberIdSet
                      ? 'Configured via server Secrets'
                      : 'e.g. 109876543210123'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-700">Send Test Message</span>
                <div className="flex gap-2">
                  <input
                    value={waTestPhone}
                    onChange={(e) => setWaTestPhone(e.target.value)}
                    placeholder="+8801711XXXXXX"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={waTestBusy || !waStatus?.configured || !waTestPhone.trim()}
                    onClick={handleSendWaTest}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> {waTestBusy ? 'Sending…' : 'Test'}
                  </button>
                </div>
              </div>
            </div>

            {!waStatus?.tokenConfigured && (
              <p className="text-[11px] text-slate-600">
                To enable instant server-side delivery, add <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] border border-slate-200">WHATSAPP_ACCESS_TOKEN</code> and <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] border border-slate-200">WHATSAPP_PHONE_NUMBER_ID</code> in <strong>Settings → Secrets</strong>. Until then, WhatsApp buttons fall back to direct click-to-chat links.
              </p>
            )}

            {waTestFeedback && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  waTestFeedback.tone === 'success'
                    ? 'border-teal-200 bg-teal-50 text-teal-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {waTestFeedback.text}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={form.twoFactorEnabled}
                onChange={(e) => setForm({ ...form, twoFactorEnabled: e.target.checked })}
                className="rounded border-slate-300"
              />
              Require Google 2-Step Verification policy reminder
            </label>
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.autoSyncEnabled)}
                onChange={(e) => setForm({ ...form, autoSyncEnabled: e.target.checked })}
                className="rounded border-slate-300"
              />
              Auto-sync changes to Google Sheets automatically when connected
            </label>
          </div>
          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-medium text-red-700 hover:bg-red-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Sample Data
          </button>
        </div>
      </form>

      {/* Role Assignments (Email & Strict Building/Tenant Lock) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              User Role Assignments ({(db.roleAssignments || []).length})
            </h2>
            <p className="text-xs text-slate-500">
              Signed-in email addresses matched here automatically inherit their role and strict building or tenant scope lock.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsNewRa(true);
              setEditingRa({
                id: generateId('RA'),
                email: '',
                name: '',
                role: 'manager',
                buildingId: db.buildings[0]?.id,
                active: true,
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Plus className="h-3.5 w-3.5" /> Assign Email Role
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">User / Email</th>
                <th className="px-4 py-2.5 text-left font-medium">Role</th>
                <th className="px-4 py-2.5 text-left font-medium">Access Scope Lock</th>
                <th className="px-4 py-2.5 text-left font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(db.roleAssignments || []).map((ra) => {
                const b = db.buildings.find((x) => x.id === ra.buildingId);
                const t = db.tenants.find((x) => x.id === ra.tenantId);
                const scope =
                  ra.role === 'super_admin' || ra.role === 'function_admin' || ra.role === 'accountant'
                    ? 'All Buildings'
                    : ra.role === 'tenant'
                    ? `Tenant: ${t?.fullNameEn || ra.tenantId || 'Unassigned'}`
                    : `Building: ${b?.name || ra.buildingId || 'Unassigned'}`;
                return (
                  <tr key={ra.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{ra.name || '—'}</div>
                      <div className="font-mono text-[11px] text-slate-500">{ra.email}</div>
                    </td>
                    <td className="px-4 py-2.5 capitalize font-medium text-slate-800">{ra.role.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5 text-slate-600">{scope}</td>
                    <td className="px-4 py-2.5">
                      <span className={ra.active ? 'font-medium text-teal-700' : 'font-medium text-slate-400'}>
                        {ra.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewRa(false);
                            setEditingRa(ra);
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit assignment"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRoleAssignment(ra.id)}
                          className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title="Delete assignment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!(db.roleAssignments || []).length && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No email role assignments configured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
          Security &amp; Activity Audit Log ({db.auditLogs.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Timestamp</th>
                <th className="px-4 py-2.5 text-left font-medium">User / Role</th>
                <th className="px-4 py-2.5 text-left font-medium">Module</th>
                <th className="px-4 py-2.5 text-left font-medium">Action</th>
                <th className="px-4 py-2.5 text-left font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.auditLogs.slice(0, 25).map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800">
                    {log.actor} <span className="text-slate-400">({log.role})</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{log.module}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{log.action}</td>
                  <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editingRa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewRa ? 'Assign Email Role' : 'Edit Role Assignment'}
              </h3>
              <button type="button" onClick={() => setEditingRa(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="space-y-4 p-6 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveRoleAssignment(
                  {
                    ...editingRa,
                    email: editingRa.email.trim().toLowerCase(),
                    buildingId:
                      editingRa.role === 'manager' || editingRa.role === 'caretaker'
                        ? editingRa.buildingId
                        : undefined,
                    tenantId: editingRa.role === 'tenant' ? editingRa.tenantId : undefined,
                  },
                  isNewRa
                );
                setEditingRa(null);
              }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Full Name *</span>
                <input
                  required
                  value={editingRa.name}
                  onChange={(e) => setEditingRa({ ...editingRa, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Google Email Address *</span>
                <input
                  required
                  type="email"
                  value={editingRa.email}
                  onChange={(e) => setEditingRa({ ...editingRa, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Assigned Role *</span>
                <select
                  value={editingRa.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    setEditingRa({
                      ...editingRa,
                      role: nextRole,
                      buildingId:
                        nextRole === 'manager' || nextRole === 'caretaker'
                          ? editingRa.buildingId || db.buildings[0]?.id
                          : undefined,
                      tenantId: nextRole === 'tenant' ? editingRa.tenantId || db.tenants[0]?.id : undefined,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="super_admin">Super Admin (System Administrator)</option>
                  <option value="function_admin">Function Admin (Property Admin)</option>
                  <option value="manager">Building Manager (Locked to Building)</option>
                  <option value="caretaker">Caretaker (Locked to Building)</option>
                  <option value="accountant">Accountant (All Buildings Finance)</option>
                  <option value="tenant">Tenant (Locked to Tenant Portal)</option>
                </select>
              </label>

              {(editingRa.role === 'manager' || editingRa.role === 'caretaker') && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Locked Building *</span>
                  <select
                    required
                    value={editingRa.buildingId || ''}
                    onChange={(e) => setEditingRa({ ...editingRa, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
              )}

              {editingRa.role === 'tenant' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Locked Tenant Profile *</span>
                  <select
                    required
                    value={editingRa.tenantId || ''}
                    onChange={(e) => setEditingRa({ ...editingRa, tenantId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.tenants.map((t) => (
                      <option key={t.id} value={t.id}>{t.fullNameEn}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editingRa.active}
                  onChange={(e) => setEditingRa({ ...editingRa, active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Assignment Active
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRa(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Save Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {templatesModalOpen && (
        <WhatsAppTemplatesModal
          open={templatesModalOpen}
          templates={form.whatsappTemplates}
          companyName={form.companyName}
          onSave={handleSaveTemplates}
          onClose={() => setTemplatesModalOpen(false)}
        />
      )}
    </div>
  );
}
