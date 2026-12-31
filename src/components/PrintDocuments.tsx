import { Printer, Mail, MessageCircle, X, Download, ShieldCheck, CheckCircle2 } from 'lucide-react';
import {
  Building,
  DocumentRecord,
  Employee,
  Payment,
  RentInvoice,
  SalaryRecord,
  SystemSettings,
  Tenant,
  Unit,
} from '../types/erp';
import { buildWhatsAppLink, downloadBlob, formatBDT, formatDate, formatMonthLabel, todayISO } from '../utils/format';

interface ReceiptModalProps {
  payment: Payment | null;
  tenant?: Tenant;
  building?: Building;
  unit?: Unit;
  settings: SystemSettings;
  waConfigured?: boolean;
  onClose: () => void;
  onSendEmail: (payment: Payment) => void;
  onSendWhatsApp?: (payment: Payment) => void;
}

export function MoneyReceiptModal({
  payment,
  tenant,
  building,
  unit,
  settings,
  waConfigured,
  onClose,
  onSendEmail,
  onSendWhatsApp,
}: ReceiptModalProps) {
  if (!payment) return null;

  const waMessage = `Money Receipt ${payment.receiptNumber}\n${settings.companyName}\nBuilding: ${building?.name || ''}\nUnit: ${unit?.unitNumber || ''}\nTenant: ${tenant?.fullNameEn || ''}\nMonth: ${formatMonthLabel(payment.month)}\nAmount Received: ${formatBDT(payment.amount, settings.currencySymbol)}\nRemaining Balance: ${formatBDT(payment.remainingBalance, settings.currencySymbol)}\nMethod: ${payment.method} (${payment.reference})`;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">Money Receipt Preview · {payment.receiptNumber}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={() => onSendEmail(payment)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </button>
            {tenant?.phone &&
              (waConfigured && onSendWhatsApp ? (
                <button
                  type="button"
                  onClick={() => onSendWhatsApp(payment)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Send WhatsApp
                </button>
              ) : (
                <a
                  href={buildWhatsAppLink(tenant.phone, waMessage)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              ))}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-[#0F2342] pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">{settings.companyName}</h2>
              <p className="mt-1 text-xs text-slate-600">{settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">
                {settings.ownerPhone} · {settings.ownerEmail}
              </p>
            </div>
            <div className="text-right">
              <div className="text-base font-bold uppercase tracking-wide text-teal-700">Money Receipt</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">{payment.receiptNumber}</div>
              <div className="text-xs text-slate-500">
                Date: {formatDate(payment.paymentDate, settings.dateFormat)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Received From</div>
              <div className="font-semibold">{tenant?.fullNameEn || '—'}</div>
              {tenant?.fullNameBn && <div className="text-xs text-slate-600">{tenant.fullNameBn}</div>}
              <div className="text-xs text-slate-600">{tenant?.phone}</div>
              <div className="text-xs text-slate-600">{tenant?.email}</div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Property Details</div>
              <div className="font-semibold">{building?.name || '—'}</div>
              <div className="text-xs text-slate-600">
                Flat / Unit: {unit?.unitNumber || '—'} · Floor {unit?.floorNumber ?? '—'}
              </div>
              <div className="text-xs text-slate-600">Billing Month: {formatMonthLabel(payment.month)}</div>
              <div className="text-xs text-slate-600 font-mono">TXN ID: {payment.transactionId}</div>
            </div>
          </div>

          <table className="w-full border border-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="border-b border-slate-200 px-4 py-2.5 text-left font-medium">Description</th>
                <th className="border-b border-slate-200 px-4 py-2.5 text-left font-medium">Method / Ref</th>
                <th className="border-b border-slate-200 px-4 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-4 py-3">
                  <div className="font-medium">{payment.purpose}</div>
                  <div className="text-xs text-slate-500">For {formatMonthLabel(payment.month)}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-700">
                  <div>{payment.method}</div>
                  <div className="font-mono text-slate-500">{payment.reference || '—'}</div>
                </td>
                <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                  {formatBDT(payment.amount, settings.currencySymbol)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="ml-auto max-w-xs space-y-2 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Previous Balance</span>
              <span className="font-mono tabular-nums">{formatBDT(payment.previousBalance, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between font-semibold text-slate-900">
              <span>Amount Received</span>
              <span className="font-mono tabular-nums text-teal-700">{formatBDT(payment.amount, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Remaining Balance</span>
              <span className="font-mono tabular-nums">{formatBDT(payment.remainingBalance, settings.currencySymbol)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-10 text-xs text-slate-600">
            <div>
              <div className="border-t border-slate-300 pt-2">Received By: {payment.receivedBy}</div>
            </div>
            <div className="text-right">
              <div className="border-t border-slate-300 pt-2">
                Authorized Signature ({settings.ownerName})
              </div>
            </div>
          </div>
          <p className="text-center text-[11px] text-slate-400">
            Status: {payment.status} · Verified By: {payment.verifiedBy || 'Pending'} · Generated by EstateLedger ERP
          </p>
        </div>
      </div>
    </div>
  );
}

interface PoliceFormModalProps {
  tenant: Tenant | null;
  building?: Building;
  unit?: Unit;
  settings: SystemSettings;
  onClose: () => void;
}

export function BdPoliceFormModal({ tenant, building, unit, settings, onClose }: PoliceFormModalProps) {
  if (!tenant) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-6">
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">
            BD Police Tenant Information Form · ভাড়াটিয়া নিবন্ধন ফরম
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-5 text-slate-900 text-xs leading-relaxed">
          <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
            <div className="flex-1 text-center">
              <div className="text-base font-bold">{tenant.division || 'Dhaka Metropolitan Police (DMP)'}</div>
              <div className="text-sm font-semibold mt-0.5">
                Tenant Information Form / ভাড়াটিয়া তথ্য ফরম
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Thana / থানা: {tenant.policeStation || '—'} · Building: {building?.name || '—'} (Flat {unit?.unitNumber || '—'})
              </div>
            </div>
            <div className="ml-4 flex h-24 w-20 shrink-0 items-center justify-center border border-slate-400 text-center text-[10px] text-slate-500">
              Tenant Photo
              <br />
              ছবি সংযুক্ত করুন
            </div>
          </div>

          <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
            Printable record prepared according to standard Bangladesh police tenant information fields.
            Submit physically or through your local police station&apos;s official channel.
          </div>

          <table className="w-full border-collapse border border-slate-300">
            <tbody>
              <tr>
                <td className="w-1/3 border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  1. Name (English / বাংলা)
                </td>
                <td className="border border-slate-300 px-3 py-2 font-semibold">
                  {tenant.fullNameEn} {tenant.fullNameBn ? ` / ${tenant.fullNameBn}` : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  2. Father&apos;s Name / পিতার নাম
                </td>
                <td className="border border-slate-300 px-3 py-2">{tenant.fatherName || '—'}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  3. Mother&apos;s Name / মাতার নাম
                </td>
                <td className="border border-slate-300 px-3 py-2">{tenant.motherName || '—'}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  4. Spouse Name / স্বামী/স্ত্রীর নাম
                </td>
                <td className="border border-slate-300 px-3 py-2">{tenant.spouseName || '—'}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  5. Date of Birth &amp; NID / জন্ম তারিখ ও জাতীয় পরিচয়পত্র
                </td>
                <td className="border border-slate-300 px-3 py-2 font-mono tabular-nums">
                  {formatDate(tenant.dob, settings.dateFormat)} · NID: {tenant.nidNumber}
                  {tenant.passportNumber ? ` · Passport: ${tenant.passportNumber}` : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  6. Mobile &amp; Email / মোবাইল ও ইমেইল
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {tenant.phone} · {tenant.email}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  7. Occupation &amp; Office / পেশা ও কর্মস্থল
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {tenant.occupation} — {tenant.officeAddress}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  8. Present Address / বর্তমান ঠিকানা
                </td>
                <td className="border border-slate-300 px-3 py-2">{tenant.presentAddress}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  9. Permanent Address / স্থায়ী ঠিকানা
                </td>
                <td className="border border-slate-300 px-3 py-2">{tenant.permanentAddress}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  10. Previous Address / পূর্ববর্তী ঠিকানা
                </td>
                <td className="border border-slate-300 px-3 py-2">{tenant.previousAddress || '—'}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  11. Emergency Contact / জরুরি যোগাযোগ
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {tenant.emergencyContactName} ({tenant.emergencyContactRelation}) · {tenant.emergencyContactPhone}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  12. Vehicle Info &amp; Occupants / যানবাহন ও সদস্য সংখ্যা
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {tenant.vehicleInfo || 'None'} · Total Occupants: {tenant.occupantsCount}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  13. Tenancy Start / ভাড়া শুরুর তারিখ
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {formatDate(tenant.moveInDate, settings.dateFormat)} (Agreement: {formatDate(tenant.agreementStart, settings.dateFormat)} to {formatDate(tenant.agreementEnd, settings.dateFormat)})
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3 py-2 font-medium">
                  14. Property Owner / বাড়ির মালিক
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  {settings.ownerName} ({settings.companyName}) · {settings.ownerPhone} · {building?.address || settings.ownerAddress}
                </td>
              </tr>
            </tbody>
          </table>

          <div>
            <div className="mb-1.5 font-semibold">Family Members / পরিবারের সদস্যদের বিবরণ</div>
            <table className="w-full border-collapse border border-slate-300">
              <thead className="bg-slate-50">
                <tr>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Name</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Relation</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Age</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Occupation</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">Mobile</th>
                </tr>
              </thead>
              <tbody>
                {tenant.familyMembers.length ? (
                  tenant.familyMembers.map((fm) => (
                    <tr key={fm.id}>
                      <td className="border border-slate-300 px-2 py-1.5">{fm.name}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{fm.relation}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{fm.age}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{fm.occupation}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{fm.phone || '—'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="border border-slate-300 px-2 py-2 text-center text-slate-500">
                      No additional family members listed.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 gap-10 pt-10 text-xs">
            <div className="border-t border-slate-400 pt-2">
              Tenant Signature / ভাড়াটিয়ার স্বাক্ষর
              <div className="mt-0.5 text-[11px] text-slate-500">{tenant.fullNameEn}</div>
            </div>
            <div className="border-t border-slate-400 pt-2 text-right">
              Owner Signature / বাড়ির মালিকের স্বাক্ষর
              <div className="mt-0.5 text-[11px] text-slate-500">{settings.ownerName}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RentInvoiceModalProps {
  invoice: RentInvoice | null;
  tenant?: Tenant;
  building?: Building;
  unit?: Unit;
  settings: SystemSettings;
  waConfigured?: boolean;
  onClose: () => void;
  onSendEmail: (invoice: RentInvoice) => void;
  onSendWhatsApp?: (invoice: RentInvoice) => void;
}

export function RentInvoiceModal({
  invoice,
  tenant,
  building,
  unit,
  settings,
  waConfigured,
  onClose,
  onSendEmail,
  onSendWhatsApp,
}: RentInvoiceModalProps) {
  if (!invoice) return null;
  const sym = settings.currencySymbol;
  const due = Math.max(0, invoice.totalAmount - invoice.paidAmount);
  const waText = `Rent Invoice ${invoice.invoiceNumber}\n${settings.companyName}\nBuilding: ${building?.name || ''}\nUnit: ${unit?.unitNumber || ''}\nMonth: ${formatMonthLabel(invoice.month)}\nTotal Bill: ${formatBDT(invoice.totalAmount, sym)}\nPaid: ${formatBDT(invoice.paidAmount, sym)}\nBalance Due: ${formatBDT(due, sym)}\nDue Date: ${formatDate(invoice.dueDate, settings.dateFormat)}`;

  const lines = [
    { label: 'Monthly Base Rent', note: `${unit?.unitNumber ? `Unit ${unit.unitNumber}` : ''} · ${formatMonthLabel(invoice.month)}`, amount: invoice.baseRent },
    { label: 'Building Service Charge', note: 'Lift, security, generator & common upkeep', amount: invoice.serviceCharge },
    ...(invoice.utilityCharge > 0 ? [{ label: 'Allocated Utility Charges', note: 'Electricity, gas, water, or generator share', amount: invoice.utilityCharge }] : []),
    ...(invoice.parkingCharge > 0 ? [{ label: 'Parking Space Fee', note: 'Dedicated monthly slot', amount: invoice.parkingCharge }] : []),
    ...(invoice.previousDue > 0 ? [{ label: 'Previous Outstanding Due', note: 'Carried forward balance', amount: invoice.previousDue }] : []),
    ...(invoice.lateFee > 0 ? [{ label: 'Late Payment Fee', note: `${settings.lateFeePercent}% overdue policy`, amount: invoice.lateFee }] : []),
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">Rent Invoice Preview · {invoice.invoiceNumber}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => onSendEmail(invoice)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </button>
            {tenant?.phone &&
              (waConfigured && onSendWhatsApp ? (
                <button
                  type="button"
                  onClick={() => onSendWhatsApp(invoice)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Send WhatsApp
                </button>
              ) : (
                <a
                  href={buildWhatsAppLink(tenant.phone, waText)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              ))}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-[#0F2342] pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">{settings.companyName}</h2>
              <p className="mt-1 text-xs text-slate-600">{settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">{settings.ownerPhone} · {settings.ownerEmail}</p>
            </div>
            <div className="text-right">
              <div className="text-base font-bold uppercase tracking-wide text-[#0F2342]">Rent Invoice</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">{invoice.invoiceNumber}</div>
              <div className="text-xs text-slate-500">Issue: {formatDate(invoice.issueDate, settings.dateFormat)}</div>
              <div className="text-xs font-medium text-red-700">Due: {formatDate(invoice.dueDate, settings.dateFormat)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Billed To</div>
              <div className="font-semibold">{tenant?.fullNameEn || '—'}</div>
              {tenant?.fullNameBn && <div className="text-xs text-slate-600">{tenant.fullNameBn}</div>}
              <div className="text-xs text-slate-600">{tenant?.phone}</div>
              <div className="text-xs text-slate-600">{tenant?.email}</div>
            </div>
            <div className="space-y-1 text-right">
              <div className="text-xs font-medium text-slate-500">Property &amp; Billing Period</div>
              <div className="font-semibold">{building?.name || '—'}</div>
              <div className="text-xs text-slate-600">Flat / Unit: {unit?.unitNumber || '—'} · Floor {unit?.floorNumber ?? '—'}</div>
              <div className="text-xs text-slate-600">Billing Month: {formatMonthLabel(invoice.month)}</div>
              <div className="text-xs font-semibold text-teal-700">Status: {invoice.status}</div>
            </div>
          </div>

          <table className="w-full border border-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="border-b border-slate-200 px-4 py-2.5 text-left font-medium">Charge Description</th>
                <th className="border-b border-slate-200 px-4 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((line) => (
                <tr key={line.label}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{line.label}</div>
                    <div className="text-[11px] text-slate-500">{line.note}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatBDT(line.amount, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto max-w-xs space-y-2 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Total Billed</span>
              <span className="font-mono font-medium tabular-nums">{formatBDT(invoice.totalAmount, sym)}</span>
            </div>
            <div className="flex justify-between text-teal-700">
              <span>Amount Paid</span>
              <span className="font-mono tabular-nums">-{formatBDT(invoice.paidAmount, sym)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Balance Payable</span>
              <span className="font-mono tabular-nums text-red-700">{formatBDT(due, sym)}</span>
            </div>
          </div>

          {invoice.notes && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
              <strong className="text-slate-800">Note:</strong> {invoice.notes}
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
            Accepted payment methods: Bank Transfer, bKash, Nagad, Rocket, Cheque, or Cash. Please share your transaction reference after payment so an official Money Receipt can be issued.
          </div>
          <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-slate-600">
            <div className="border-t border-slate-300 pt-2">Prepared By ({settings.companyName})</div>
            <div className="border-t border-slate-300 pt-2 text-right">Authorized Signature ({settings.ownerName})</div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SalaryPayslipModalProps {
  salary: SalaryRecord | null;
  employee?: Employee;
  building?: Building;
  settings: SystemSettings;
  onClose: () => void;
}

export function SalaryPayslipModal({
  salary,
  employee,
  building,
  settings,
  onClose,
}: SalaryPayslipModalProps) {
  if (!salary) return null;
  const sym = settings.currencySymbol;
  const grossEarnings = salary.baseSalary + salary.bonus;
  const totalDeductions = salary.advanceDeduction + salary.otherDeduction;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">
            Staff Salary Payslip · {employee?.name || salary.employeeId} ({formatMonthLabel(salary.month)})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-[#0F2342] pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">{settings.companyName}</h2>
              <p className="mt-1 text-xs text-slate-600">{settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">{settings.ownerPhone}</p>
            </div>
            <div className="text-right">
              <div className="text-base font-bold uppercase tracking-wide text-teal-700">Salary Payslip</div>
              <div className="mt-1 font-mono text-sm font-semibold">{salary.receiptNumber || salary.id}</div>
              <div className="text-xs text-slate-500">Month: {formatMonthLabel(salary.month)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-xs">
            <div className="space-y-1">
              <div><span className="text-slate-500">Employee Name:</span> <strong className="text-slate-900">{employee?.name || '—'}</strong></div>
              <div><span className="text-slate-500">Employee ID:</span> <span className="font-mono">{employee?.employeeCode || '—'}</span></div>
              <div><span className="text-slate-500">Designation:</span> {employee?.role || '—'}</div>
              <div><span className="text-slate-500">NID:</span> <span className="font-mono">{employee?.nidNumber || '—'}</span></div>
            </div>
            <div className="space-y-1 text-right">
              <div><span className="text-slate-500">Assigned Building:</span> <strong className="text-slate-900">{building?.name || '—'}</strong></div>
              <div><span className="text-slate-500">Attendance:</span> {employee?.presentDays ?? 0} Present · {employee?.leaveDays ?? 0} Leave</div>
              <div><span className="text-slate-500">Payment Status:</span> <strong className={salary.status === 'Paid' ? 'text-teal-700' : 'text-amber-700'}>{salary.status}</strong></div>
              <div><span className="text-slate-500">Payment Date:</span> {salary.paidDate ? formatDate(salary.paidDate, settings.dateFormat) : 'Pending'}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-medium">Earnings</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">Basic Salary</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(salary.baseSalary, sym)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Bonus / Allowance</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(salary.bonus, sym)}</td>
                </tr>
                <tr className="bg-slate-50 font-semibold">
                  <td className="px-3 py-2">Gross Earnings</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(grossEarnings, sym)}</td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-medium">Deductions</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">Salary Advance</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(salary.advanceDeduction, sym)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Other Deductions</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(salary.otherDeduction, sym)}</td>
                </tr>
                <tr className="bg-slate-50 font-semibold">
                  <td className="px-3 py-2">Total Deductions</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(totalDeductions, sym)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-5 py-3.5">
            <div>
              <div className="text-xs text-slate-500">Net Payable Salary</div>
              <div className="text-xs text-slate-600">Method: {salary.method || 'Bank Transfer / Cash'}</div>
            </div>
            <div className="font-mono text-2xl font-bold text-[#0F2342] tabular-nums">
              {formatBDT(salary.netPayable, sym)}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-10 pt-10 text-xs text-slate-600">
            <div className="border-t border-slate-300 pt-2">Employee Signature ({employee?.name || '—'})</div>
            <div className="border-t border-slate-300 pt-2 text-right">Authorized Signature ({settings.ownerName})</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function csvSafeCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`;
  }
  return neutralized;
}

export function getAgreementRef(
  tenant: Tenant,
  building?: Building,
  unit?: Unit,
  agreementDoc?: DocumentRecord
): string {
  if (agreementDoc?.fileName) {
    return agreementDoc.fileName.replace(/\.[^.]+$/, '');
  }
  const bCode = building?.code || 'PROP';
  const uCode = unit?.unitNumber || tenant.unitId;
  const year = (tenant.agreementStart || todayISO()).slice(0, 4);
  return `AGR-${bCode}-${uCode}-${year}`.replace(/[^A-Za-z0-9_-]/g, '');
}

export function getAgreementStatus(agreementEnd: string): {
  label: string;
  tone: 'active' | 'expiring' | 'expired';
  daysLeft: number;
} {
  const end = new Date(`${agreementEnd}T00:00:00`);
  const now = new Date(`${todayISO()}T00:00:00`);
  const diffDays = Number.isNaN(end.getTime())
    ? 0
    : Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Expired', tone: 'expired', daysLeft: diffDays };
  if (diffDays <= 60) return { label: 'Renewal Soon', tone: 'expiring', daysLeft: diffDays };
  return { label: 'Active & Signed', tone: 'active', daysLeft: diffDays };
}

export function downloadSignedAgreementHtml(params: {
  tenant: Tenant;
  building?: Building;
  unit?: Unit;
  settings: SystemSettings;
  agreementDoc?: DocumentRecord;
}): void {
  const { tenant, building, unit, settings, agreementDoc } = params;
  const sym = settings.currencySymbol;
  const ref = getAgreementRef(tenant, building, unit, agreementDoc);
  const status = getAgreementStatus(tenant.agreementEnd);
  const totalMonthly = tenant.monthlyRent + tenant.serviceCharge;
  const e = escapeHtml;

  const escalationRows = (tenant.escalationHistory || [])
    .map(
      (rec) => `<tr>
        <td>${e(formatDate(rec.effectiveDate, settings.dateFormat))}</td>
        <td>${e(formatBDT(rec.previousRent, sym))}</td>
        <td>${e(formatBDT(rec.newRent, sym))} (+${e(String(rec.percent))}%)</td>
        <td>${e(formatDate(rec.newAgreementEnd, settings.dateFormat))}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Signed Rental Agreement - ${e(ref)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #f8fafc; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 40px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f2342; padding-bottom: 18px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 700; color: #0f2342; }
    .muted { color: #475569; font-size: 12px; line-height: 1.5; }
    .badge { display: inline-block; background: #f0fdfa; color: #0f766e; border: 1px solid #99f6e4; border-radius: 6px; padding: 4px 10px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 22px; }
    .box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; background: #f8fafc; font-size: 12.5px; line-height: 1.6; }
    h3 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f2342; margin: 22px 0 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 16px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; color: #334155; font-weight: 600; }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; }
    ol { font-size: 12.5px; line-height: 1.65; color: #334155; padding-left: 18px; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 44px; font-size: 12px; }
    .sig-line { border-top: 1px solid #64748b; padding-top: 8px; }
    .stamp { color: #0f766e; font-weight: 600; font-size: 11px; margin-bottom: 4px; }
    @media print { body { padding: 0; background: #fff; } .sheet { border: none; padding: 16px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">${e(settings.companyName)}</div>
        <div class="muted">${e(settings.ownerAddress)}<br/>${e(settings.ownerPhone)} · ${e(settings.ownerEmail)}</div>
      </div>
      <div style="text-align:right">
        <div class="badge">Signed Rental Agreement</div>
        <div style="margin-top:8px;font-family:ui-monospace,monospace;font-size:13px;font-weight:600">${e(ref)}</div>
        <div class="muted">Status: ${e(status.label)}<br/>Executed: ${e(formatDate(agreementDoc?.uploadedAt || tenant.agreementStart, settings.dateFormat))}</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <strong>LANDLORD / LESSOR</strong><br/>
        ${e(settings.ownerName)}<br/>
        ${e(settings.companyName)}<br/>
        ${e(settings.ownerAddress)}<br/>
        Phone: ${e(settings.ownerPhone)}<br/>
        Email: ${e(settings.ownerEmail)}
      </div>
      <div class="box">
        <strong>TENANT / LESSEE</strong><br/>
        ${e(tenant.fullNameEn)}${tenant.fullNameBn ? ` (${e(tenant.fullNameBn)})` : ''}<br/>
        NID: ${e(tenant.nidNumber)}${tenant.passportNumber ? ` · Passport: ${e(tenant.passportNumber)}` : ''}<br/>
        Permanent Address: ${e(tenant.permanentAddress || '—')}<br/>
        Phone: ${e(tenant.phone)}<br/>
        Email: ${e(tenant.email)}
      </div>
    </div>

    <h3>1. Leased Premises &amp; Lease Term</h3>
    <table>
      <tbody>
        <tr><th>Building / Property</th><td>${e(building?.name || '—')} (${e(building?.code || '—')}) — ${e(building?.address || '—')}</td></tr>
        <tr><th>Unit / Flat</th><td>Unit ${e(unit?.unitNumber || '—')} · Floor ${e(String(unit?.floorNumber ?? '—'))}${unit ? ` · ${e(String(unit.sizeSft))} sft (${e(String(unit.bedrooms))} Bed / ${e(String(unit.bathrooms))} Bath)` : ''}</td></tr>
        <tr><th>Utility Arrangement</th><td>${e(unit?.utilityArrangement || 'Tenant pays individual meters')}</td></tr>
        <tr><th>Move-In / Term Period</th><td>${e(formatDate(tenant.agreementStart, settings.dateFormat))} to ${e(formatDate(tenant.agreementEnd, settings.dateFormat))}</td></tr>
        <tr><th>Authorized Occupants</th><td>${e(String(tenant.occupantsCount))} person(s)${tenant.vehicleInfo ? ` · Vehicle: ${e(tenant.vehicleInfo)}` : ''}</td></tr>
      </tbody>
    </table>

    <h3>2. Financial Schedule</h3>
    <table>
      <thead><tr><th>Item</th><th class="num">Amount (${e(sym)})</th></tr></thead>
      <tbody>
        <tr><td>Monthly Base Rent</td><td class="num">${e(formatBDT(tenant.monthlyRent, sym))}</td></tr>
        <tr><td>Monthly Service Charge</td><td class="num">${e(formatBDT(tenant.serviceCharge, sym))}</td></tr>
        <tr><th>Total Monthly Payable (Due on day ${e(String(settings.rentDueDay))})</th><th class="num">${e(formatBDT(totalMonthly, sym))}</th></tr>
        <tr><td>Refundable Security Deposit Held</td><td class="num">${e(formatBDT(tenant.securityDeposit, sym))}</td></tr>
        <tr><td>Advance Rent Paid at Move-In</td><td class="num">${e(formatBDT(tenant.advanceRent, sym))}</td></tr>
      </tbody>
    </table>

    ${
      escalationRows
        ? `<h3>3. Recorded Renewal &amp; Escalation History</h3>
    <table>
      <thead><tr><th>Effective Date</th><th>Previous Rent</th><th>Revised Rent</th><th>Renewed Until</th></tr></thead>
      <tbody>${escalationRows}</tbody>
    </table>`
        : ''
    }

    <h3>${escalationRows ? '4' : '3'}. Standard Lease Covenants</h3>
    <ol>
      <li>Monthly rent and service charges are payable on or before day <strong>${e(String(settings.rentDueDay))}</strong> of each billing month. Late payments may incur a <strong>${e(String(settings.lateFeePercent))}%</strong> fee as configured by management.</li>
      <li>The security deposit of <strong>${e(formatBDT(tenant.securityDeposit, sym))}</strong> is held by the Landlord and refunded upon lease termination, handover inspection, and settlement of all outstanding rent or utility dues.</li>
      <li>Either party must give written notice prior to early termination or non-renewal. Subletting or commercial alteration without written consent is strictly prohibited.</li>
      <li>Tenant agrees to maintain the premises in good order and comply with building safety and local police tenant registration requirements (${tenant.policeFormVerified ? 'Police verification completed' : 'Verification pending'}).</li>
    </ol>

    <div class="sigs">
      <div class="sig-line">
        <div class="stamp">Digitally Recorded · Signed Copy</div>
        <strong>${e(tenant.fullNameEn)}</strong><br/>
        Tenant Signature · Date: ${e(formatDate(tenant.agreementStart, settings.dateFormat))}
      </div>
      <div class="sig-line" style="text-align:right">
        <div class="stamp">Authorized &amp; Verified</div>
        <strong>${e(settings.ownerName)}</strong><br/>
        Landlord / Authorized Representative · Date: ${e(formatDate(agreementDoc?.uploadedAt || tenant.agreementStart, settings.dateFormat))}
      </div>
    </div>
    <p class="muted" style="margin-top:28px;border-top:1px solid #e2e8f0;padding-top:12px">
      Generated from TENANT REGISTRATION on ${e(formatDate(todayISO(), settings.dateFormat))}. Keep this copy for your records.
    </p>
  </div>
</body>
</html>`;

  downloadBlob(html, `${ref}_Signed_Agreement.html`, 'text/html;charset=utf-8');
}

export function downloadSecurityDepositCsv(params: {
  tenant: Tenant;
  building?: Building;
  unit?: Unit;
  invoices: RentInvoice[];
  payments: Payment[];
  settings: SystemSettings;
}): void {
  const { tenant, building, unit, invoices, payments, settings } = params;
  const totalDue = invoices.reduce((acc, inv) => acc + Math.max(0, inv.totalAmount - inv.paidAmount), 0);
  const grossHeld = tenant.securityDeposit + tenant.advanceRent;
  const estimatedRefund = Math.max(0, grossHeld - totalDue);
  const verifiedPaid = payments
    .filter((p) => p.status === 'Verified')
    .reduce((acc, p) => acc + p.amount, 0);

  const lines: (string | number)[][] = [
    ['Section', 'Item', 'Date / Reference', 'Amount (' + settings.currencySymbol + ')', 'Status / Note'],
    ['Tenant', tenant.fullNameEn, `${building?.name || ''} - Unit ${unit?.unitNumber || ''}`, '', `Agreement ends ${tenant.agreementEnd}`],
    ['Deposit Held', 'Security Deposit', tenant.agreementStart, tenant.securityDeposit, 'Refundable on exit inspection'],
    ['Deposit Held', 'Advance Rent Paid', tenant.moveInDate, tenant.advanceRent, 'Adjustable against final rent / refundable'],
    ['Summary', 'Total Held (Deposit + Advance)', todayISO(), grossHeld, 'Held by property management'],
    ['Reference', 'Verified Rent Payments to Date', `${payments.length} receipt(s)`, verifiedPaid, 'Excludes security deposit'],
    ['Settlement Est.', 'Current Open Dues Offset', `${invoices.filter((i) => i.totalAmount > i.paidAmount).length} open invoice(s)`, -totalDue, 'Deducted only if unpaid at move-out'],
    ['Settlement Est.', 'Estimated Net Refundable (if settled today)', todayISO(), estimatedRefund, 'Subject to move-out inspection'],
  ];

  const csv = lines.map((row) => row.map(csvSafeCell).join(',')).join('\n');
  const safeName = (unit?.unitNumber || tenant.id).replace(/[^A-Za-z0-9_-]/g, '');
  downloadBlob(`\uFEFF${csv}\n`, `Security_Deposit_Statement_${safeName}_${todayISO()}.csv`, 'text/csv;charset=utf-8');
}

interface RentalAgreementModalProps {
  tenant: Tenant | null;
  building?: Building;
  unit?: Unit;
  agreementDoc?: DocumentRecord;
  settings: SystemSettings;
  onClose: () => void;
}

export function RentalAgreementModal({
  tenant,
  building,
  unit,
  agreementDoc,
  settings,
  onClose,
}: RentalAgreementModalProps) {
  if (!tenant) return null;

  const sym = settings.currencySymbol;
  const ref = getAgreementRef(tenant, building, unit, agreementDoc);
  const status = getAgreementStatus(tenant.agreementEnd);
  const totalMonthly = tenant.monthlyRent + tenant.serviceCharge;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">Signed Rental Agreement · {ref}</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadSignedAgreementHtml({ tenant, building, unit, settings, agreementDoc })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
            >
              <Download className="h-3.5 w-3.5" /> Download Copy
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-8 text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F2342] pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">{settings.companyName}</h2>
              <p className="mt-1 text-xs text-slate-600">{settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">
                {settings.ownerPhone} · {settings.ownerEmail}
              </p>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-teal-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Signed Rental Agreement
              </div>
              <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums">{ref}</div>
              <div className="text-xs text-slate-500">
                Term: {formatDate(tenant.agreementStart, settings.dateFormat)} –{' '}
                {formatDate(tenant.agreementEnd, settings.dateFormat)}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-slate-600">
                Status:{' '}
                <span
                  className={
                    status.tone === 'expired'
                      ? 'text-red-700'
                      : status.tone === 'expiring'
                        ? 'text-amber-700'
                        : 'text-teal-700'
                  }
                >
                  {status.label}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1">
              <div className="font-semibold uppercase tracking-wide text-slate-500">Landlord / Lessor</div>
              <div className="text-sm font-semibold text-slate-900">{settings.ownerName}</div>
              <div className="text-slate-600">{settings.companyName}</div>
              <div className="text-slate-600">{settings.ownerAddress}</div>
              <div className="text-slate-600">{settings.ownerPhone} · {settings.ownerEmail}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1">
              <div className="font-semibold uppercase tracking-wide text-slate-500">Tenant / Lessee</div>
              <div className="text-sm font-semibold text-slate-900">
                {tenant.fullNameEn} {tenant.fullNameBn ? `(${tenant.fullNameBn})` : ''}
              </div>
              <div className="text-slate-600">
                NID: <span className="font-mono">{tenant.nidNumber}</span>
                {tenant.passportNumber ? ` · Passport: ${tenant.passportNumber}` : ''}
              </div>
              <div className="text-slate-600">{tenant.permanentAddress || '—'}</div>
              <div className="text-slate-600">{tenant.phone} · {tenant.email}</div>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0F2342]">
              1. Leased Premises
            </h3>
            <table className="w-full border border-slate-200 text-xs">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <th className="w-48 bg-slate-50 px-3 py-2 text-left font-medium text-slate-600">Building</th>
                  <td className="px-3 py-2">{building?.name || '—'} ({building?.code || '—'}) · {building?.address || '—'}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left font-medium text-slate-600">Flat / Unit</th>
                  <td className="px-3 py-2">
                    Unit {unit?.unitNumber || '—'} · Floor {unit?.floorNumber ?? '—'}
                    {unit ? ` · ${unit.sizeSft} sft (${unit.bedrooms} Bed / ${unit.bathrooms} Bath)` : ''}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left font-medium text-slate-600">Utility Arrangement</th>
                  <td className="px-3 py-2">{unit?.utilityArrangement || 'Tenant pays individual meters'}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left font-medium text-slate-600">Occupants</th>
                  <td className="px-3 py-2">
                    {tenant.occupantsCount} person(s){tenant.vehicleInfo ? ` · Vehicle: ${tenant.vehicleInfo}` : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0F2342]">
              2. Financial Terms &amp; Deposit
            </h3>
            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 text-left font-medium">Description</th>
                  <th className="border-b border-slate-200 px-3 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">Monthly Base Rent</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(tenant.monthlyRent, sym)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Monthly Service Charge</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(tenant.serviceCharge, sym)}</td>
                </tr>
                <tr className="bg-slate-50 font-semibold">
                  <td className="px-3 py-2">Total Monthly Payable (Due day {settings.rentDueDay})</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(totalMonthly, sym)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Refundable Security Deposit Held</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-[#0F2342] tabular-nums">
                    {formatBDT(tenant.securityDeposit, sym)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Advance Rent Paid</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(tenant.advanceRent, sym)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {tenant.escalationHistory && tenant.escalationHistory.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0F2342]">
                3. Renewal &amp; Rent Escalation Record
              </h3>
              <table className="w-full border border-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-medium">Effective</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-medium">Previous</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-medium">Revised</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-left font-medium">Extended Until</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenant.escalationHistory.map((rec) => (
                    <tr key={rec.id}>
                      <td className="px-3 py-2">{formatDate(rec.effectiveDate, settings.dateFormat)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatBDT(rec.previousRent, sym)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-teal-700 tabular-nums">
                        {formatBDT(rec.newRent, sym)} (+{rec.percent}%)
                      </td>
                      <td className="px-3 py-2">{formatDate(rec.newAgreementEnd, settings.dateFormat)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="space-y-2 text-xs leading-relaxed text-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F2342]">
              {tenant.escalationHistory?.length ? '4' : '3'}. Standard Covenants
            </h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>Monthly rent is due on or before day {settings.rentDueDay} of each month; late fee policy is {settings.lateFeePercent}%.</li>
              <li>Security deposit of {formatBDT(tenant.securityDeposit, sym)} is refundable after move-out inspection and clearance of outstanding dues.</li>
              <li>Written notice is required before early termination or non-renewal. Subletting without consent is prohibited.</li>
              <li>
                Police verification status:{' '}
                <span className="font-semibold text-slate-900">
                  {tenant.policeFormVerified ? 'Verified & Filed' : 'Pending Verification'}
                </span>
                .
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-10 pt-8 text-xs text-slate-600">
            <div className="border-t border-slate-300 pt-2">
              <div className="mb-0.5 text-[11px] font-semibold text-teal-700">Signed · Recorded On File</div>
              <div className="font-semibold text-slate-900">{tenant.fullNameEn}</div>
              <div>Tenant Signature · {formatDate(tenant.agreementStart, settings.dateFormat)}</div>
            </div>
            <div className="border-t border-slate-300 pt-2 text-right">
              <div className="mb-0.5 text-[11px] font-semibold text-teal-700">Verified · Authorized Copy</div>
              <div className="font-semibold text-slate-900">{settings.ownerName}</div>
              <div>Landlord / Lessor · {formatDate(agreementDoc?.uploadedAt || tenant.agreementStart, settings.dateFormat)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SecurityDepositStatementModalProps {
  tenant: Tenant | null;
  building?: Building;
  unit?: Unit;
  invoices: RentInvoice[];
  payments: Payment[];
  settings: SystemSettings;
  onClose: () => void;
}

export function SecurityDepositStatementModal({
  tenant,
  building,
  unit,
  invoices,
  payments,
  settings,
  onClose,
}: SecurityDepositStatementModalProps) {
  if (!tenant) return null;

  const sym = settings.currencySymbol;
  const openInvoices = invoices.filter((i) => i.totalAmount > i.paidAmount);
  const totalDue = openInvoices.reduce((acc, i) => acc + Math.max(0, i.totalAmount - i.paidAmount), 0);
  const grossHeld = tenant.securityDeposit + tenant.advanceRent;
  const netEstimatedRefund = Math.max(0, grossHeld - totalDue);
  const verifiedPaid = payments
    .filter((p) => p.status === 'Verified')
    .reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:py-8">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl print-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 no-print">
          <div className="text-sm font-semibold text-slate-900">
            Security Deposit Statement · Unit {unit?.unitNumber || tenant.unitId}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadSecurityDepositCsv({ tenant, building, unit, invoices, payments, settings })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163059]"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-8 text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F2342] pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F2342]">{settings.companyName}</h2>
              <p className="mt-1 text-xs text-slate-600">{settings.ownerAddress}</p>
              <p className="text-xs text-slate-600">{settings.ownerPhone} · {settings.ownerEmail}</p>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#0F2342]">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-700" /> Deposit Statement
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Statement Date: {formatDate(todayISO(), settings.dateFormat)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-xs">
            <div className="space-y-1">
              <div className="font-medium text-slate-500">Tenant</div>
              <div className="text-sm font-semibold">{tenant.fullNameEn}</div>
              {tenant.fullNameBn && <div className="text-slate-600">{tenant.fullNameBn}</div>}
              <div className="text-slate-600">{tenant.phone}</div>
            </div>
            <div className="space-y-1 text-right">
              <div className="font-medium text-slate-500">Premises &amp; Term</div>
              <div className="text-sm font-semibold">{building?.name || '—'} · Unit {unit?.unitNumber || '—'}</div>
              <div className="text-slate-600">Move-In: {formatDate(tenant.moveInDate, settings.dateFormat)}</div>
              <div className="text-slate-600">Lease Ends: {formatDate(tenant.agreementEnd, settings.dateFormat)}</div>
            </div>
          </div>

          <table className="w-full border border-slate-200 text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="border-b border-slate-200 px-4 py-2.5 text-left font-medium">Ledger Line</th>
                <th className="border-b border-slate-200 px-4 py-2.5 text-left font-medium">Reference / Note</th>
                <th className="border-b border-slate-200 px-4 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-medium">Security Deposit Held</td>
                <td className="px-4 py-2.5 text-slate-500">
                  Recorded on {formatDate(tenant.agreementStart, settings.dateFormat)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                  {formatBDT(tenant.securityDeposit, sym)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">Advance Rent Paid</td>
                <td className="px-4 py-2.5 text-slate-500">
                  Held since {formatDate(tenant.moveInDate, settings.dateFormat)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                  {formatBDT(tenant.advanceRent, sym)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-semibold">
                <td className="px-4 py-2.5">Gross Deposit &amp; Advance Held</td>
                <td className="px-4 py-2.5 text-slate-500">Refundable balance prior to deductions</td>
                <td className="px-4 py-2.5 text-right font-mono text-[#0F2342] tabular-nums">
                  {formatBDT(grossHeld, sym)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-slate-700">Less: Open Rent Dues (if unpaid at exit)</td>
                <td className="px-4 py-2.5 text-slate-500">
                  {openInvoices.length} open invoice(s)
                </td>
                <td className={`px-4 py-2.5 text-right font-mono tabular-nums ${totalDue > 0 ? 'text-red-700' : 'text-slate-600'}`}>
                  {totalDue > 0 ? `−${formatBDT(totalDue, sym)}` : formatBDT(0, sym)}
                </td>
              </tr>
              <tr className="bg-teal-50/60 font-semibold">
                <td className="px-4 py-3 text-slate-900">Estimated Net Refundable (today)</td>
                <td className="px-4 py-3 text-teal-800">Pending exit inspection</td>
                <td className="px-4 py-3 text-right font-mono text-base text-teal-800 tabular-nums">
                  {formatBDT(netEstimatedRefund, sym)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800">Settlement Policy &amp; Reference</div>
            <p>
              Verified rent payments recorded to date: <strong className="font-mono text-slate-900">{formatBDT(verifiedPaid, sym)}</strong>{' '}
              (separate from security deposit). Final refund is processed after unit handover inspection and clearance of all utility or rent dues.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
