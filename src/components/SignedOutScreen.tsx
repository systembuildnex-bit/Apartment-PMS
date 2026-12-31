import { FormEvent, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { AuthStatus, TenantRegistrationResponse } from '../services/userAccounts';

interface SignedOutScreenProps {
  authStatus: AuthStatus | null;
  onGoogleSignIn: () => void;
  onPasswordLogin: (email: string, password: string) => Promise<void>;
  onSetupSuperAdmin: (payload: { name: string; email: string; password: string }) => Promise<void>;
  onRegisterTenant: (payload: {
    name: string;
    email: string;
    phone: string;
    nidNumber: string;
    requestedUnit?: string;
    requestedMoveInDate?: string;
    registrationNotes?: string;
    password: string;
  }) => Promise<TenantRegistrationResponse>;
  isSigningIn: boolean;
  notice?: string | null;
}

const HERO_IMAGE = '/src/assets/images/erp_signin_hero_1798623975918.jpg';

export function SignedOutScreen({
  authStatus,
  onGoogleSignIn,
  onPasswordLogin,
  onSetupSuperAdmin,
  onRegisterTenant,
  isSigningIn,
  notice,
}: SignedOutScreenProps) {
  const canShowSetup = Boolean(authStatus?.requiresSetup);
  const [tab, setTab] = useState<'login' | 'register' | 'setup'>(canShowSetup ? 'setup' : 'login');

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Setup state
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  // Tenant self-registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regNid, setRegNid] = useState('');
  const [regUnit, setRegUnit] = useState('');
  const [regMoveIn, setRegMoveIn] = useState('');
  const [regNotes, setRegNotes] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regSuccess, setRegSuccess] = useState<TenantRegistrationResponse | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeTab: 'login' | 'register' | 'setup' =
    tab === 'setup' && !canShowSetup ? 'login' : tab;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      await onPasswordLogin(email, password);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (setupPassword.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setFormError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await onSetupSuperAdmin({
        name: setupName.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (regPassword.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== regConfirm) {
      setFormError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await onRegisterTenant({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        nidNumber: regNid.trim(),
        requestedUnit: regUnit.trim() || undefined,
        requestedMoveInDate: regMoveIn || undefined,
        registrationNotes: regNotes.trim() || undefined,
        password: regPassword,
      });
      setRegSuccess(res);
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegNid('');
      setRegUnit('');
      setRegMoveIn('');
      setRegNotes('');
      setRegPassword('');
      setRegConfirm('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (next: 'login' | 'register' | 'setup') => {
    setTab(next);
    setFormError(null);
    if (next !== 'register') setRegSuccess(null);
  };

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
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A192F]/90 via-[#0F2342]/65 to-[#0A192F]/55" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-semibold tracking-tight">TENANT REGISTRATION</div>
            <div className="text-xs text-slate-300">Property Management &amp; Role-Based Access System</div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance">
            Multi-building tenant registration with Super Admin approval.
          </h1>
          <p className="text-base leading-relaxed text-slate-200">
            New tenants can submit self-registration requests online. System Administrators review,
            verify, and approve each registration before granting portal access and linking a unit.
          </p>
          <div className="grid grid-cols-3 gap-6 border-t border-white/20 pt-6 text-sm">
            <div>
              <div className="font-semibold text-white">Tenant Self-Register</div>
              <div className="mt-1 text-xs text-slate-300">
                Submit NID, mobile, and move-in details securely online.
              </div>
            </div>
            <div>
              <div className="font-semibold text-white">Admin Approval</div>
              <div className="mt-1 text-xs text-slate-300">
                Super Admin verifies and activates tenant portal access.
              </div>
            </div>
            <div>
              <div className="font-semibold text-white">Workspace Sync</div>
              <div className="mt-1 text-xs text-slate-300">
                Google Sheets backup, Gmail &amp; WhatsApp billing alerts.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In / Registration Panel */}
      <div className="flex lg:col-span-5 flex-col items-center justify-center px-6 py-8 sm:px-10 bg-[#F4F6F9]">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2.5 lg:hidden mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2342] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold text-slate-900">TENANT REGISTRATION</span>
          </div>

          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            {activeTab === 'setup'
              ? 'Initial Super Admin Setup'
              : activeTab === 'register'
              ? 'New Tenant Registration'
              : 'Sign in to TENANT REGISTRATION'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {activeTab === 'setup'
              ? 'No System Administrator password has been claimed yet. Set your Super Admin login below.'
              : activeTab === 'register'
              ? 'Submit your details to request tenant portal access. Your account activates once approved by the System Administrator.'
              : 'Sign in with your assigned email and password, or register as a new tenant for admin approval.'}
          </p>

          {/* Navigation Tabs */}
          <div className="mt-4 flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`flex-1 rounded-md px-2.5 py-1.5 transition-colors ${
                activeTab === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="inline-flex items-center justify-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" /> Sign In
              </span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`flex-1 rounded-md px-2.5 py-1.5 transition-colors ${
                activeTab === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="inline-flex items-center justify-center gap-1.5">
                <UserPlus className="h-3.5 w-3.5" /> Register Tenant
              </span>
            </button>
            {canShowSetup && (
              <button
                type="button"
                onClick={() => switchTab('setup')}
                className={`flex-1 rounded-md px-2.5 py-1.5 transition-colors ${
                  activeTab === 'setup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="inline-flex items-center justify-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" /> Setup
                </span>
              </button>
            )}
          </div>

          {(notice || formError) && (
            <div
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              role="alert"
            >
              {formError || notice}
            </div>
          )}

          {activeTab === 'setup' ? (
            <form onSubmit={handleSetupSubmit} className="mt-5 space-y-3.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">System Administrator Name *</span>
                <input
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="e.g., System Administrator"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Super Admin Email *</span>
                <input
                  required
                  type="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Login Password (min 8 characters) *</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Confirm Password *</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163059] disabled:opacity-60"
              >
                {busy ? 'Creating Super Admin...' : 'Claim System Administrator Account'}
              </button>
            </form>
          ) : activeTab === 'register' ? (
            regSuccess ? (
              <div className="mt-5 space-y-4 rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-slate-700">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                  <div>
                    <div className="text-sm font-semibold text-teal-900">
                      Registration Submitted for Approval
                    </div>
                    <p className="mt-1 leading-relaxed text-teal-800">{regSuccess.message}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-teal-200 bg-white px-3 py-2 space-y-1 font-mono text-[11px] text-slate-700">
                  <div>Request ID: {regSuccess.registration.id}</div>
                  <div>Name: {regSuccess.registration.name}</div>
                  <div>Email: {regSuccess.registration.email}</div>
                  <div>Status: PENDING SYSTEM ADMIN APPROVAL</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRegSuccess(null);
                    setEmail(regSuccess.registration.email);
                    setTab('login');
                  }}
                  className="w-full rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-medium text-white hover:bg-[#163059]"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3 text-sm">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Full Name *</span>
                    <input
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Tanvir Ahmed"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Mobile Number *</span>
                    <input
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Email Address *</span>
                  <input
                    required
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="tenant@email.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">NID / Passport No. *</span>
                    <input
                      required
                      value={regNid}
                      onChange={(e) => setRegNid(e.target.value)}
                      placeholder="10–17 digit NID"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Move-in Date</span>
                    <input
                      type="date"
                      value={regMoveIn}
                      onChange={(e) => setRegMoveIn(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Requested Building / Flat</span>
                  <input
                    value={regUnit}
                    onChange={(e) => setRegUnit(e.target.value)}
                    placeholder="e.g., Greenview Tower, Flat 4B"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Password (min 8) *</span>
                    <input
                      required
                      type="password"
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 8 chars"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Confirm Password *</span>
                    <input
                      required
                      type="password"
                      minLength={8}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">Notes (optional)</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={regNotes}
                    onChange={(e) => setRegNotes(e.target.value)}
                    placeholder="Occupants count, reference, or additional notes..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {busy ? 'Submitting Registration...' : 'Submit Tenant Registration Request'}
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-3.5 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Email Address *</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    required
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@property.com"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Password *</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter login password"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </label>
              <button
                type="submit"
                disabled={busy || isSigningIn}
                className="w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163059] disabled:opacity-60"
              >
                {busy ? 'Signing in...' : 'Sign in with Email & Password'}
              </button>
            </form>
          )}

          {activeTab !== 'register' && (
            <>
              <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                OR GOOGLE WORKSPACE
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={isSigningIn || busy}
                className="gsi-material-button w-full"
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
            </>
          )}

          <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <UserCog className="h-3.5 w-3.5 text-teal-700" />
            <span>Roles: Super Admin · Function Admin · Manager · Caretaker · Accountant · Tenant</span>
          </div>
        </div>
      </div>
    </div>
  );
}

