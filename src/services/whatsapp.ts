import { getServerSessionToken } from './userAccounts';

export interface WhatsAppStatus {
  configured: boolean;
  tokenConfigured: boolean;
  envPhoneNumberIdSet: boolean;
  phoneNumberIdReady: boolean;
  graphVersion: string;
}

export interface WhatsAppSendPayload {
  to: string;
  message?: string;
  phoneNumberId?: string;
  template?: {
    name: string;
    languageCode?: string;
    bodyParams?: string[];
  };
}

export interface WhatsAppSendResult {
  ok: boolean;
  messageId: string;
  to: string;
  sentAt: string;
}

async function waRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getServerSessionToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & T;
  if (!res.ok) {
    const err = new Error(data.error || `WhatsApp request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchWhatsAppStatus(phoneId?: string): Promise<WhatsAppStatus> {
  const query = phoneId && phoneId.trim() ? `?phoneId=${encodeURIComponent(phoneId.trim())}` : '';
  return waRequest<WhatsAppStatus>(`/api/whatsapp/status${query}`);
}

export async function sendWhatsAppCloudMessage(
  payload: WhatsAppSendPayload
): Promise<WhatsAppSendResult> {
  return waRequest<WhatsAppSendResult>('/api/whatsapp/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
