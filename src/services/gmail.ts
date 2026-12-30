export interface EmailPayload {
  to: string;
  subject: string;
  htmlBody: string;
  fromName?: string;
}

export class GmailAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GmailAuthError';
  }
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeHeaderUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export async function sendGmailMessage(
  token: string,
  payload: EmailPayload
): Promise<{ id: string; threadId: string }> {
  if (!payload.to || !payload.to.includes('@')) {
    throw new Error('A valid recipient email address is required.');
  }

  const headers = [
    `To: ${payload.to}`,
    `Subject: ${encodeHeaderUtf8(payload.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];

  const rawMessage = `${headers.join('\r\n')}\r\n\r\n${payload.htmlBody}`;
  const encoded = encodeBase64Url(rawMessage);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encoded }),
  });

  if (res.status === 401) {
    throw new GmailAuthError('Your Google session expired. Please sign in again to send emails.');
  }

  if (!res.ok) {
    const body = await res.text();
    let msg = `Gmail send failed (${res.status}).`;
    try {
      const parsed = JSON.parse(body);
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      if (body) msg = body.slice(0, 200);
    }
    throw new Error(msg);
  }

  return res.json() as Promise<{ id: string; threadId: string }>;
}

export function wrapBrandedEmailHtml(companyName: string, title: string, contentHtml: string, footerNote: string): string {
  return `
  <div style="font-family: Arial, sans-serif; background:#f4f6f9; padding:24px; color:#0f172a;">
    <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
      <div style="background:#0f2342; color:#ffffff; padding:20px 24px;">
        <div style="font-size:12px; opacity:0.8; letter-spacing:0.04em;">${companyName}</div>
        <h2 style="margin:6px 0 0; font-size:20px; font-weight:600;">${title}</h2>
      </div>
      <div style="padding:24px; font-size:14px; line-height:1.6;">
        ${contentHtml}
      </div>
      <div style="background:#f8fafc; border-top:1px solid #e2e8f0; padding:14px 24px; font-size:12px; color:#64748b;">
        ${footerNote}
      </div>
    </div>
  </div>`;
}
