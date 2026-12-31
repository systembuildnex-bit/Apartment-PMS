import { WhatsAppTemplate, WhatsAppTemplateCategory } from '../types/erp';

export const WA_TEMPLATE_CATEGORY_META: Record<
  WhatsAppTemplateCategory,
  { label: string; shortLabel: string; description: string }
> = {
  rent_notice: {
    label: 'Rent Notices & Reminders',
    shortLabel: 'Rent Notices',
    description: 'Sent for monthly invoices, upcoming due dates, and overdue rent reminders.',
  },
  receipt: {
    label: 'Payment Receipts',
    shortLabel: 'Receipts',
    description: 'Sent after rent collections or verified payments with receipt confirmation.',
  },
  maintenance_update: {
    label: 'Maintenance Updates',
    shortLabel: 'Maintenance',
    description: 'Sent when tenant repair complaints are assigned, updated, or resolved.',
  },
};

export interface TemplateVariableDef {
  token: string;
  label: string;
  sample: string;
}

export const WA_TEMPLATE_VARIABLES: Record<WhatsAppTemplateCategory, TemplateVariableDef[]> = {
  rent_notice: [
    { token: '{{companyName}}', label: 'Company', sample: 'Chowdhury Properties Ltd.' },
    { token: '{{tenantName}}', label: 'Tenant Name', sample: 'Farhan Rahman' },
    { token: '{{buildingName}}', label: 'Building', sample: 'Gulshan Crest Tower' },
    { token: '{{unitNumber}}', label: 'Unit', sample: '2A' },
    { token: '{{invoiceNumber}}', label: 'Invoice #', sample: 'INV-2026-0012' },
    { token: '{{month}}', label: 'Month', sample: 'December 2026' },
    { token: '{{totalAmount}}', label: 'Total Bill', sample: '৳45,000' },
    { token: '{{paidAmount}}', label: 'Paid', sample: '৳15,000' },
    { token: '{{balanceDue}}', label: 'Balance Due', sample: '৳30,000' },
    { token: '{{dueDate}}', label: 'Due Date', sample: '10-12-2026' },
  ],
  receipt: [
    { token: '{{companyName}}', label: 'Company', sample: 'Chowdhury Properties Ltd.' },
    { token: '{{tenantName}}', label: 'Tenant Name', sample: 'Farhan Rahman' },
    { token: '{{buildingName}}', label: 'Building', sample: 'Gulshan Crest Tower' },
    { token: '{{unitNumber}}', label: 'Unit', sample: '2A' },
    { token: '{{receiptNumber}}', label: 'Receipt #', sample: 'MR-2026-0041' },
    { token: '{{month}}', label: 'Month', sample: 'December 2026' },
    { token: '{{amountPaid}}', label: 'Amount Paid', sample: '৳45,000' },
    { token: '{{method}}', label: 'Method', sample: 'bKash' },
    { token: '{{reference}}', label: 'Ref / TXN', sample: 'BKX89231A' },
    { token: '{{remainingBalance}}', label: 'Remaining', sample: '৳0' },
  ],
  maintenance_update: [
    { token: '{{companyName}}', label: 'Company', sample: 'Chowdhury Properties Ltd.' },
    { token: '{{tenantName}}', label: 'Tenant Name', sample: 'Farhan Rahman' },
    { token: '{{buildingName}}', label: 'Building', sample: 'Gulshan Crest Tower' },
    { token: '{{unitNumber}}', label: 'Unit', sample: '2A' },
    { token: '{{ticketNumber}}', label: 'Ticket #', sample: 'TKT-2026-0008' },
    { token: '{{issueTitle}}', label: 'Issue Title', sample: 'Kitchen sink leakage' },
    { token: '{{category}}', label: 'Category', sample: 'Plumbing' },
    { token: '{{status}}', label: 'Status', sample: 'In Progress' },
    { token: '{{assignedTo}}', label: 'Assigned To', sample: 'Kamrul Hasan (Plumber)' },
    { token: '{{updatedAt}}', label: 'Updated', sample: '30-12-2026' },
  ],
};

export function createDefaultWhatsAppTemplates(): WhatsAppTemplate[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'WAT-RENT-DEFAULT',
      category: 'rent_notice',
      name: 'Standard Monthly Rent Reminder',
      metaTemplateName: '',
      languageCode: 'en_US',
      body:
        'Rent Reminder — {{companyName}}\n' +
        'Dear {{tenantName}},\n' +
        'Invoice: {{invoiceNumber}} ({{month}})\n' +
        'Property: {{buildingName}} · Unit {{unitNumber}}\n' +
        'Total Bill: {{totalAmount}}\n' +
        'Paid: {{paidAmount}}\n' +
        'Balance Due: {{balanceDue}}\n' +
        'Due Date: {{dueDate}}\n' +
        'Please settle on time via Bank Transfer, bKash, Nagad, Rocket, or Cash. Thank you.',
      isDefault: true,
      updatedAt: now,
    },
    {
      id: 'WAT-RECEIPT-DEFAULT',
      category: 'receipt',
      name: 'Standard Payment Receipt',
      metaTemplateName: '',
      languageCode: 'en_US',
      body:
        'Money Receipt — {{companyName}}\n' +
        'Dear {{tenantName}},\n' +
        'We have received your payment for {{buildingName}} · Unit {{unitNumber}}.\n' +
        'Receipt #: {{receiptNumber}} ({{month}})\n' +
        'Amount Received: {{amountPaid}}\n' +
        'Method: {{method}} ({{reference}})\n' +
        'Remaining Balance: {{remainingBalance}}\n' +
        'Thank you for your payment.',
      isDefault: true,
      updatedAt: now,
    },
    {
      id: 'WAT-MAINT-DEFAULT',
      category: 'maintenance_update',
      name: 'Standard Maintenance Status Update',
      metaTemplateName: '',
      languageCode: 'en_US',
      body:
        'Maintenance Update — {{companyName}}\n' +
        'Dear {{tenantName}},\n' +
        'Ticket: {{ticketNumber}} ({{category}})\n' +
        'Property: {{buildingName}} · Unit {{unitNumber}}\n' +
        'Issue: {{issueTitle}}\n' +
        'Current Status: {{status}}\n' +
        'Assigned To: {{assignedTo}}\n' +
        'Updated: {{updatedAt}}\n' +
        'Please reply if you have any questions.',
      isDefault: true,
      updatedAt: now,
    },
  ];
}

export function resolveWhatsAppTemplates(templates?: WhatsAppTemplate[]): WhatsAppTemplate[] {
  if (!Array.isArray(templates) || templates.length === 0) {
    return createDefaultWhatsAppTemplates();
  }
  const defaults = createDefaultWhatsAppTemplates();
  const out = [...templates];
  for (const cat of ['rent_notice', 'receipt', 'maintenance_update'] as WhatsAppTemplateCategory[]) {
    if (!out.some((t) => t.category === cat)) {
      const fallback = defaults.find((d) => d.category === cat);
      if (fallback) out.push(fallback);
    }
  }
  return out;
}

export function getActiveWhatsAppTemplate(
  templates: WhatsAppTemplate[] | undefined,
  category: WhatsAppTemplateCategory
): WhatsAppTemplate {
  const list = resolveWhatsAppTemplates(templates).filter((t) => t.category === category);
  return list.find((t) => t.isDefault) || list[0] || createDefaultWhatsAppTemplates().find((d) => d.category === category)!;
}

export function renderWhatsAppTemplate(
  body: string,
  values: Record<string, string | number | undefined>
): string {
  let rendered = body;
  for (const [key, val] of Object.entries(values)) {
    const token = key.startsWith('{{') ? key : `{{${key}}}`;
    rendered = rendered.replaceAll(token, val === undefined ? '' : String(val));
  }
  return rendered;
}

export function buildSamplePreview(category: WhatsAppTemplateCategory, body: string, companyName?: string): string {
  const map: Record<string, string> = {};
  for (const item of WA_TEMPLATE_VARIABLES[category]) {
    map[item.token] = item.token === '{{companyName}}' && companyName ? companyName : item.sample;
  }
  return renderWhatsAppTemplate(body, map);
}
