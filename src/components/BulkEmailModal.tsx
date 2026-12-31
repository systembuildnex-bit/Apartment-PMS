import { Mail, CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface BulkEmailItem {
  key: string;
  to: string;
  recipientName: string;
  subject: string;
  summary: string;
  htmlBody: string;
  buildingId?: string;
  relatedRef?: string;
}

export interface BulkEmailProgress {
  open: boolean;
  title: string;
  items: BulkEmailItem[];
  running: boolean;
  sentCount: number;
  failed: { to: string; name: string; error: string }[];
  currentRecipient?: string;
  done: boolean;
}

interface BulkEmailModalProps {
  state: BulkEmailProgress | null;
  onConfirmStart: () => void;
  onClose: () => void;
}

export function BulkEmailModal({ state, onConfirmStart, onClose }: BulkEmailModalProps) {
  if (!state || !state.open) return null;

  const pct = state.items.length
    ? Math.round(((state.sentCount + state.failed.length) / state.items.length) * 100)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <Mail className="h-4 w-4" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">{state.title}</h3>
          </div>
          {!state.running && (
            <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="px-6 py-5 space-y-4">
          {!state.running && !state.done && (
            <>
              <p className="text-sm text-slate-600">
                You are about to send <strong className="text-slate-900">{state.items.length}</strong> email(s) directly from your connected Gmail account. Please confirm the recipients below:
              </p>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50">
                {state.items.map((item) => (
                  <div key={item.key} className="px-3.5 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{item.recipientName}</span>
                      <span className="font-mono text-[11px] text-slate-500">{item.relatedRef || ''}</span>
                    </div>
                    <div className="text-slate-600">{item.to}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{item.summary}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {(state.running || state.done) && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  {state.running
                    ? `Sending to ${state.currentRecipient || '...'}`
                    : 'Bulk dispatch finished'}
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-teal-700 transition-all duration-200"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-teal-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Sent: {state.sentCount}
                </span>
                {state.failed.length > 0 && (
                  <span className="inline-flex items-center gap-1 font-medium text-red-700">
                    <AlertCircle className="h-3.5 w-3.5" /> Failed: {state.failed.length}
                  </span>
                )}
              </div>
              {state.failed.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-1">
                  {state.failed.map((f, i) => (
                    <div key={i}>
                      <strong>{f.name}</strong> ({f.to}): {f.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
          {!state.running && !state.done && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmStart}
                className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
              >
                Confirm &amp; Send {state.items.length} Email(s)
              </button>
            </>
          )}
          {state.done && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
