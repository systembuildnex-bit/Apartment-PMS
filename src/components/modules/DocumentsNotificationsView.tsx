import { useState } from 'react';
import { Mail, MessageCircle, Plus, X } from 'lucide-react';
import { DocumentRecord, ErpDatabase } from '../../types/erp';
import { buildWhatsAppLink, daysUntil, formatDate, generateId, todayISO } from '../../utils/format';

interface DocumentsNotificationsViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  waConfigured: boolean;
  onSaveDocument: (doc: DocumentRecord) => void;
  onSendCustomEmail: (to: string, subject: string, body: string, recipientName: string) => void;
  onSendCustomWhatsApp: (phone: string, subject: string, body: string, recipientName: string) => void;
}

export function DocumentsNotificationsView({
  db,
  selectedBuildingId,
  waConfigured,
  onSaveDocument,
  onSendCustomEmail,
  onSendCustomWhatsApp,
}: DocumentsNotificationsViewProps) {
  const [tab, setTab] = useState<'documents' | 'notifications'>('documents');
  const [addingDoc, setAddingDoc] = useState<DocumentRecord | null>(null);
  const [emailTo, setEmailTo] = useState(db.tenants[0]?.email || '');
  const [emailSubject, setEmailSubject] = useState('Building Notice — Scheduled Maintenance');
  const [emailBody, setEmailBody] = useState('Dear Resident,\n\nPlease be informed that water tank cleaning will take place this Friday from 9:00 AM to 12:00 PM.');

  const bFilter = (id: string) => selectedBuildingId === 'ALL' || id === selectedBuildingId;
  const docs = db.documents.filter((d) => bFilter(d.buildingId));
  const logs = db.notifications.filter((n) => !n.buildingId || bFilter(n.buildingId));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('documents')}
            className={`rounded-md px-3 py-1.5 ${tab === 'documents' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Documents &amp; Agreements ({docs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`rounded-md px-3 py-1.5 ${tab === 'notifications' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Email &amp; WhatsApp Center ({logs.length})
          </button>
        </div>

        {tab === 'documents' && (
          <button
            type="button"
            onClick={() =>
              setAddingDoc({
                id: generateId('DOC'),
                buildingId: selectedBuildingId !== 'ALL' ? selectedBuildingId : db.buildings[0]?.id || '',
                title: '',
                category: 'Rental Agreement',
                fileName: '',
                uploadedAt: todayISO(),
                accessLevel: 'Manager & Owner',
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Document Record
          </button>
        )}
      </div>

      {tab === 'documents' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Title / File</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-left font-medium">Building</th>
                  <th className="px-4 py-3 text-left font-medium">Access</th>
                  <th className="px-4 py-3 text-left font-medium">Expiry Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((d) => {
                  const b = db.buildings.find((x) => x.id === d.buildingId);
                  const days = daysUntil(d.expiryDate);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{d.title}</div>
                        <div className="font-mono text-[11px] text-slate-400">{d.fileName}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{d.category}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{b?.name || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{d.accessLevel}</td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {d.expiryDate ? (
                          <span className={days !== null && days <= 60 ? 'font-semibold text-amber-700' : 'text-slate-600'}>
                            {formatDate(d.expiryDate, db.settings.dateFormat)}
                            {days !== null ? ` (${days}d)` : ''}
                          </span>
                        ) : (
                          'No expiry'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Send Notice via Gmail or WhatsApp</h2>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Recipient Email</span>
              <input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Quick Select Tenant</span>
              <select
                onChange={(e) => setEmailTo(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                defaultValue=""
              >
                <option value="">Choose a tenant email...</option>
                {db.tenants.map((t) => (
                  <option key={t.id} value={t.email}>
                    {t.fullNameEn} — {t.email}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Subject</span>
              <input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Message</span>
              <textarea
                rows={4}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const t = db.tenants.find((x) => x.email === emailTo);
                  onSendCustomEmail(emailTo, emailSubject, emailBody, t?.fullNameEn || emailTo);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
              >
                <Mail className="h-3.5 w-3.5" /> Send via Gmail
              </button>
              {waConfigured ? (
                <button
                  type="button"
                  onClick={() => {
                    const t = db.tenants.find((x) => x.email === emailTo);
                    onSendCustomWhatsApp(
                      t?.phone || db.settings.ownerPhone,
                      emailSubject,
                      emailBody,
                      t?.fullNameEn || emailTo
                    );
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Send WhatsApp
                </button>
              ) : (
                <a
                  href={buildWhatsAppLink(
                    db.tenants.find((x) => x.email === emailTo)?.phone || db.settings.ownerPhone,
                    `${emailSubject}\n\n${emailBody}`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
              Notification Delivery Log
            </div>
            <div className="divide-y divide-slate-100">
              {logs.map((n) => (
                <div key={n.id} className="px-5 py-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {n.channel} · {n.recipientName}
                    </span>
                    <span className={n.status === 'Sent' ? 'font-medium text-teal-700' : 'font-medium text-red-700'}>
                      {n.status}
                    </span>
                  </div>
                  <div className="text-slate-700 font-medium">{n.subject}</div>
                  <div className="text-slate-500">{n.body}</div>
                  <div className="text-[11px] text-slate-400">
                    {n.recipientAddress} · {new Date(n.sentAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {addingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Add Document Record</h3>
              <button type="button" onClick={() => setAddingDoc(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveDocument(addingDoc);
                setAddingDoc(null);
              }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Title *</span>
                <input
                  required
                  value={addingDoc.title}
                  onChange={(e) => setAddingDoc({ ...addingDoc, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">File Name / Reference *</span>
                <input
                  required
                  value={addingDoc.fileName}
                  onChange={(e) => setAddingDoc({ ...addingDoc, fileName: e.target.value })}
                  placeholder="agreement_unit_5A.pdf"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <select
                    value={addingDoc.category}
                    onChange={(e) => setAddingDoc({ ...addingDoc, category: e.target.value as DocumentRecord['category'] })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Rental Agreement">Rental Agreement</option>
                    <option value="Tenant NID">Tenant NID</option>
                    <option value="Police Form">Police Form</option>
                    <option value="Building Ownership">Building Ownership</option>
                    <option value="Staff Document">Staff Document</option>
                    <option value="Utility Bill">Utility Bill</option>
                    <option value="Expense Voucher">Expense Voucher</option>
                    <option value="Payment Receipt">Payment Receipt</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Expiry Date (Optional)</span>
                  <input
                    type="date"
                    value={addingDoc.expiryDate || ''}
                    onChange={(e) => setAddingDoc({ ...addingDoc, expiryDate: e.target.value || undefined })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setAddingDoc(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]">
                  Save Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
