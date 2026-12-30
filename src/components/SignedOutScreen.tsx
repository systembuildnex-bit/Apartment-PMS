import { Building2, FileSpreadsheet, Mail, ShieldCheck } from 'lucide-react';

interface SignedOutScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

const HERO_IMAGE = '/src/assets/images/erp_signin_hero_1798623975918.jpg';

export function SignedOutScreen({ onSignIn, isSigningIn, notice }: SignedOutScreenProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-white">
      {/* Left Architectural Hero */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden bg-[#0A192F] p-12 text-white">
        <img
          src={HERO_IMAGE}
          alt="Modern residential and commercial towers in Dhaka overlooking the lake at twilight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A192F]/90 via-[#0F2342]/60 to-[#0A192F]/50" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <span className="text-xl font-semibold tracking-tight">EstateLedger ERP</span>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance">
            Multi-building property and rental management, backed by Google Sheets.
          </h1>
          <p className="text-base leading-relaxed text-slate-200">
            Centralize residential and commercial buildings, tenant records, Bangladesh Police
            tenant forms, monthly rent billing, dues, staff salaries, utilities, expenses, and
            consolidated P&amp;L reports in one workspace.
          </p>
          <div className="grid grid-cols-3 gap-6 border-t border-white/20 pt-6 text-sm">
            <div>
              <div className="font-semibold text-white">Google Sheets Sync</div>
              <div className="mt-1 text-xs text-slate-300">
                Save and restore all ERP tables in your own workbook.
              </div>
            </div>
            <div>
              <div className="font-semibold text-white">Gmail Billing</div>
              <div className="mt-1 text-xs text-slate-300">
                Email rent invoices, receipts, and overdue reminders.
              </div>
            </div>
            <div>
              <div className="font-semibold text-white">Apps Script Backup</div>
              <div className="mt-1 text-xs text-slate-300">
                Ready-to-deploy Code.gs backup trigger and Excel export.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex lg:col-span-5 flex-col items-center justify-center px-6 py-12 sm:px-12 bg-[#F4F6F9]">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2342] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold text-slate-900">EstateLedger ERP</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Connect your Google Workspace
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Sign in with Google to open the property management ERP and authorize only the
            connections needed for spreadsheet sync and billing emails.
          </p>

          <div className="mt-6 space-y-3 border-y border-slate-100 py-5">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div className="text-sm">
                <div className="font-medium text-slate-900">Google Sheets</div>
                <div className="text-xs text-slate-500">
                  Create, sync, and restore your property workbook tabs.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div className="text-sm">
                <div className="font-medium text-slate-900">Gmail</div>
                <div className="text-xs text-slate-500">
                  Send invoices, receipts, and reminders only after your confirmation.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div className="text-sm">
                <div className="font-medium text-slate-900">Session Privacy</div>
                <div className="text-xs text-slate-500">
                  Access tokens stay strictly in memory for your active session.
                </div>
              </div>
            </div>
          </div>

          {notice && (
            <div
              className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
              role="alert"
            >
              {notice}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="gsi-material-button mt-6 w-full"
          >
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
              </span>
            </div>
          </button>

          <p className="mt-4 text-center text-xs text-slate-500">
            Supports English and বাংলা · Currency BDT (৳) · DD-MM-YYYY
          </p>
        </div>
      </div>
    </div>
  );
}
