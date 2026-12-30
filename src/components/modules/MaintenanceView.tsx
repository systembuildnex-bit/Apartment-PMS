import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  ErpDatabase,
  MaintenanceCategory,
  MaintenanceRequest,
  MaintenanceStatus,
} from '../../types/erp';
import { formatDate, generateId, generateSeqNumber, todayISO } from '../../utils/format';

interface MaintenanceViewProps {
  db: ErpDatabase;
  selectedBuildingId: string;
  onSaveTicket: (ticket: MaintenanceRequest) => void;
  onUpdateTicketStatus: (id: string, status: MaintenanceStatus) => void;
}

const CATEGORIES: MaintenanceCategory[] = [
  'Plumbing',
  'Electrical',
  'Water Supply',
  'Lift',
  'Generator',
  'Cleaning',
  'Security',
  'Structural',
  'Other',
];

const STATUSES: MaintenanceStatus[] = [
  'Pending',
  'Assigned',
  'In Progress',
  'On Hold',
  'Resolved',
  'Closed',
];

export function MaintenanceView({
  db,
  selectedBuildingId,
  onSaveTicket,
  onUpdateTicketStatus,
}: MaintenanceViewProps) {
  const [adding, setAdding] = useState<MaintenanceRequest | null>(null);
  const rows = db.maintenance.filter((m) => selectedBuildingId === 'ALL' || m.buildingId === selectedBuildingId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          {rows.filter((r) => r.status !== 'Resolved' && r.status !== 'Closed').length} open ·{' '}
          {rows.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length} resolved/closed
        </div>
        <button
          type="button"
          onClick={() =>
            setAdding({
              id: generateId('MNT'),
              ticketNumber: generateSeqNumber('TKT', db.maintenance.length),
              buildingId: selectedBuildingId !== 'ALL' ? selectedBuildingId : db.buildings[0]?.id || '',
              category: 'Plumbing',
              title: '',
              description: '',
              priority: 'Medium',
              status: 'Pending',
              assignedTo: db.employees[0]?.name || 'Caretaker',
              createdAt: todayISO(),
              updatedAt: todayISO(),
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163059]"
        >
          <Plus className="h-3.5 w-3.5" /> New Complaint / Request
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Ticket</th>
                <th className="px-4 py-3 text-left font-medium">Issue &amp; Building</th>
                <th className="px-4 py-3 text-left font-medium">Priority</th>
                <th className="px-4 py-3 text-left font-medium">Assigned To</th>
                <th className="px-4 py-3 text-left font-medium">Updated</th>
                <th className="px-4 py-3 text-right font-medium">Workflow Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((m) => {
                const b = db.buildings.find((x) => x.id === m.buildingId);
                const u = db.units.find((x) => x.id === m.unitId);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900">{m.ticketNumber}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{m.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {b?.name}{u ? ` · Unit ${u.unitNumber}` : ''} · {m.category}
                      </div>
                      {m.feedback && (
                        <div className="mt-1 text-[11px] text-teal-700">Feedback: {m.feedback}</div>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${
                      m.priority === 'Urgent'
                        ? 'text-red-700'
                        : m.priority === 'High'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                    }`}>
                      {m.priority}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{m.assignedTo}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                      {formatDate(m.updatedAt, db.settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={m.status}
                        onChange={(e) => onUpdateTicketStatus(m.id, e.target.value as MaintenanceStatus)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Submit Maintenance Request</h3>
              <button type="button" onClick={() => setAdding(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveTicket(adding);
                setAdding(null);
              }}
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Issue Title *</span>
                <input
                  required
                  value={adding.title}
                  onChange={(e) => setAdding({ ...adding, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Building</span>
                  <select
                    value={adding.buildingId}
                    onChange={(e) => setAdding({ ...adding, buildingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <select
                    value={adding.category}
                    onChange={(e) => setAdding({ ...adding, category: e.target.value as MaintenanceCategory })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Priority</span>
                  <select
                    value={adding.priority}
                    onChange={(e) => setAdding({ ...adding, priority: e.target.value as MaintenanceRequest['priority'] })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-700">Assign Caretaker / Staff</span>
                  <select
                    value={adding.assignedTo}
                    onChange={(e) => setAdding({ ...adding, assignedTo: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {db.employees.map((e) => (
                      <option key={e.id} value={e.name}>{e.name} ({e.role})</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Details</span>
                <textarea
                  rows={3}
                  value={adding.description}
                  onChange={(e) => setAdding({ ...adding, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setAdding(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
