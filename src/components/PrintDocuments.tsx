import { Printer, Mail, MessageCircle, X } from 'lucide-react';
import { Building, Payment, SystemSettings, Tenant, Unit } from '../types/erp';
import { buildWhatsAppLink, formatBDT, formatDate, formatMonthLabel } from '../utils/format';

interface ReceiptModalProps {
  payment: Payment | null;
  tenant?: Tenant;
  building?: Building;
  unit?: Unit;
  settings: SystemSettings;
  onClose: () => void;
  onSendEmail: (payment: Payment) => void;
}

export function MoneyReceiptModal({
  payment,
  tenant,
  building,
  unit,
  settings,
  onClose,
  onSendEmail,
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
            {tenant?.phone && (
              <a
                href={buildWhatsAppLink(tenant.phone, waMessage)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            )}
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
