import { UserRole } from '../types/erp';

export type AccountApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface AuthAccount {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  ownerAdminId?: string;
  buildingId?: string;
  tenantId?: string;
  propertyLabel?: string;
  active: boolean;
  approvalStatus?: AccountApprovalStatus;
  phone?: string;
  nidNumber?: string;
  requestedUnit?: string;
  requestedMoveInDate?: string;
  registrationNotes?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  authProvider: 'password' | 'google';
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface TenantRegistrationResponse {
  ok: boolean;
  registration: {
    id: string;
    email: string;
    name: string;
    approvalStatus: AccountApprovalStatus;
    createdAt: string;
  };
  message: string;
}

export interface AuthStatus {
  superAdminConfigured: boolean;
  envOverride: boolean;
  requiresSetup: boolean;
}

export interface AuthResponse {
  token: string;
  user: AuthAccount;
}

// Server-verified session token kept strictly in JS memory (never written to localStorage/sessionStorage).
let sessionBearerToken: string | null = null;

export function setServerSessionToken(token: string | null): void {
  sessionBearerToken = token;
}

export function getServerSessionToken(): string | null {
  return sessionBearerToken;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (sessionBearerToken) {
    headers.Authorization = `Bearer ${sessionBearerToken}`;
  }
  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  return apiRequest<AuthStatus>('/api/auth/status');
}

export async function setupSuperAdmin(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setServerSessionToken(res.token);
  return res;
}

export async function loginWithPassword(email: string, password: string): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setServerSessionToken(res.token);
  return res;
}

export async function exchangeGoogleAccessToken(accessToken: string): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>('/api/auth/google-session', {
    method: 'POST',
    body: JSON.stringify({ accessToken }),
  });
  setServerSessionToken(res.token);
  return res;
}

export async function fetchCurrentUser(): Promise<{ user: AuthAccount }> {
  return apiRequest<{ user: AuthAccount }>('/api/auth/me');
}

export async function logoutServerSession(): Promise<void> {
  if (!sessionBearerToken) return;
  try {
    await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout errors if token already expired
  } finally {
    setServerSessionToken(null);
  }
}

export async function changeOwnPassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function listManagedUsers(): Promise<AuthAccount[]> {
  const data = await apiRequest<{ users: AuthAccount[] }>('/api/users');
  return data.users;
}

export async function createManagedUser(payload: {
  name: string;
  email: string;
  role: UserRole;
  password: string;
  buildingId?: string;
  tenantId?: string;
  propertyLabel?: string;
  active?: boolean;
}): Promise<AuthAccount> {
  const data = await apiRequest<{ user: AuthAccount }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function updateManagedUser(
  id: string,
  payload: {
    name?: string;
    email?: string;
    role?: UserRole;
    newPassword?: string;
    buildingId?: string;
    tenantId?: string;
    propertyLabel?: string;
    active?: boolean;
  }
): Promise<AuthAccount> {
  const data = await apiRequest<{ user: AuthAccount }>(`/api/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function deleteManagedUser(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function registerTenantAccount(payload: {
  name: string;
  email: string;
  phone: string;
  nidNumber: string;
  requestedUnit?: string;
  requestedMoveInDate?: string;
  registrationNotes?: string;
  password: string;
}): Promise<TenantRegistrationResponse> {
  return apiRequest<TenantRegistrationResponse>('/api/auth/register-tenant', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchPendingRegistrationsCount(): Promise<number> {
  const data = await apiRequest<{ pending: number }>('/api/auth/registrations/count');
  return data.pending || 0;
}

export async function approveTenantRegistration(
  id: string,
  payload: { buildingId?: string; tenantId?: string; propertyLabel?: string }
): Promise<AuthAccount> {
  const data = await apiRequest<{ user: AuthAccount }>(`/api/users/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function rejectTenantRegistration(id: string, reason?: string): Promise<AuthAccount> {
  const data = await apiRequest<{ user: AuthAccount }>(`/api/users/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return data.user;
}

