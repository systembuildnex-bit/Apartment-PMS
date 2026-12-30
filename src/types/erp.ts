export type UserRole = 'owner' | 'manager' | 'caretaker' | 'accountant' | 'tenant';

export type Language = 'en' | 'bn';

export type BuildingType = 'Residential' | 'Commercial' | 'Mixed';

export type UnitStatus = 'Available' | 'Occupied' | 'Reserved' | 'Under Maintenance' | 'Inactive';

export type PaymentMethod =
  | 'Cash'
  | 'Bank Transfer'
  | 'bKash'
  | 'Nagad'
  | 'Rocket'
  | 'Cheque'
  | 'Other';

export type PaymentStatus = 'Verified' | 'Pending Verification' | 'Rejected';

export type InvoiceStatus = 'Paid' | 'Partial' | 'Unpaid' | 'Overdue';

export type UtilityCategory =
  | 'Electricity'
  | 'Gas'
  | 'Water'
  | 'Internet'
  | 'Generator'
  | 'Lift'
  | 'Common Electricity'
  | 'Security'
  | 'Cleaning'
  | 'Other';

export type EmployeeRole =
  | 'Building Manager'
  | 'Caretaker'
  | 'Security Guard'
  | 'Cleaner'
  | 'Electrician'
  | 'Plumber'
  | 'Other Staff';

export type ExpenseCategory =
  | 'Maintenance'
  | 'Repair'
  | 'Lift Maintenance'
  | 'Generator Maintenance'
  | 'Painting'
  | 'Plumbing'
  | 'Electrical'
  | 'Cleaning'
  | 'Security'
  | 'Staff Salary'
  | 'Utility'
  | 'Property Tax'
  | 'Other';

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export type MaintenanceCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Water Supply'
  | 'Lift'
  | 'Generator'
  | 'Cleaning'
  | 'Security'
  | 'Structural'
  | 'Other';

export type MaintenanceStatus =
  | 'Pending'
  | 'Assigned'
  | 'In Progress'
  | 'On Hold'
  | 'Resolved'
  | 'Closed';

export interface Building {
  id: string;
  code: string;
  name: string;
  address: string;
  type: BuildingType;
  floors: number;
  totalUnits: number;
  parkingSpaces: number;
  managerName: string;
  managerPhone: string;
  managerEmail: string;
  caretakerName: string;
  caretakerPhone: string;
  constructionYear: number;
  ownershipInfo: string;
  imageUrl?: string;
  archived?: boolean;
  createdAt: string;
}

export interface Floor {
  id: string;
  buildingId: string;
  floorNumber: number;
  label: string;
}

export interface Unit {
  id: string;
  buildingId: string;
  floorNumber: number;
  unitNumber: string;
  sizeSft: number;
  bedrooms: number;
  bathrooms: number;
  balcony: number;
  monthlyRent: number;
  serviceCharge: number;
  utilityArrangement: string;
  status: UnitStatus;
  tenantId?: string;
  securityDeposit: number;
  agreementExpiry?: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  age: string;
  occupation: string;
  phone: string;
}

export interface Tenant {
  id: string;
  buildingId: string;
  unitId: string;
  fullNameEn: string;
  fullNameBn: string;
  fatherName: string;
  motherName: string;
  spouseName: string;
  nidNumber: string;
  passportNumber?: string;
  dob: string;
  presentAddress: string;
  permanentAddress: string;
  previousAddress: string;
  phone: string;
  email: string;
  occupation: string;
  officeAddress: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  occupantsCount: number;
  vehicleInfo: string;
  moveInDate: string;
  agreementStart: string;
  agreementEnd: string;
  monthlyRent: number;
  serviceCharge: number;
  securityDeposit: number;
  advanceRent: number;
  photoLabel?: string;
  nidDocLabel?: string;
  policeFormVerified: boolean;
  policeStation: string;
  division: string;
  familyMembers: FamilyMember[];
  active: boolean;
}

export interface RentInvoice {
  id: string;
  invoiceNumber: string;
  buildingId: string;
  unitId: string;
  tenantId: string;
  month: string; // YYYY-MM
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  baseRent: number;
  serviceCharge: number;
  utilityCharge: number;
  parkingCharge: number;
  previousDue: number;
  lateFee: number;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  notes?: string;
}

export interface Payment {
  id: string;
  transactionId: string;
  receiptNumber: string;
  invoiceId: string;
  buildingId: string;
  unitId: string;
  tenantId: string;
  month: string;
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  previousBalance: number;
  remainingBalance: number;
  method: PaymentMethod;
  reference: string;
  purpose: string;
  receivedBy: string;
  verifiedBy?: string;
  status: PaymentStatus;
  proofNote?: string;
}

export interface UtilityBill {
  id: string;
  buildingId: string;
  unitId?: string; // undefined = common area / building-wide
  category: UtilityCategory;
  month: string; // YYYY-MM
  meterNumber: string;
  previousReading: number;
  currentReading: number;
  ratePerUnit: number;
  amount: number;
  allocatedToTenants: boolean;
  billDate: string;
  paid: boolean;
  vendor: string;
  notes?: string;
}

export interface Employee {
  id: string;
  employeeCode: string;
  buildingId: string;
  name: string;
  role: EmployeeRole;
  phone: string;
  email: string;
  nidNumber: string;
  joiningDate: string;
  baseSalary: number;
  presentDays: number;
  leaveDays: number;
  active: boolean;
}

export interface SalaryRecord {
  id: string;
  employeeId: string;
  buildingId: string;
  month: string; // YYYY-MM
  baseSalary: number;
  bonus: number;
  advanceDeduction: number;
  otherDeduction: number;
  netPayable: number;
  status: 'Paid' | 'Pending';
  paidDate?: string;
  method?: PaymentMethod;
  receiptNumber?: string;
}

export interface Expense {
  id: string;
  voucherNumber: string;
  buildingId: string;
  category: ExpenseCategory;
  title: string;
  vendor: string;
  date: string; // YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  approvalStatus: ApprovalStatus;
  submittedBy: string;
  approvedBy?: string;
  invoiceRef?: string;
  notes?: string;
}

export interface MaintenanceRequest {
  id: string;
  ticketNumber: string;
  buildingId: string;
  unitId?: string;
  tenantId?: string;
  category: MaintenanceCategory;
  title: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: MaintenanceStatus;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  feedback?: string;
}

export interface NotificationLog {
  id: string;
  channel: 'Email' | 'WhatsApp';
  recipientName: string;
  recipientAddress: string;
  subject: string;
  body: string;
  status: 'Sent' | 'Queued' | 'Failed';
  sentAt: string;
  buildingId?: string;
  relatedRef?: string;
}

export interface DocumentRecord {
  id: string;
  buildingId: string;
  tenantId?: string;
  title: string;
  category:
    | 'Rental Agreement'
    | 'Tenant NID'
    | 'Police Form'
    | 'Building Ownership'
    | 'Staff Document'
    | 'Utility Bill'
    | 'Expense Voucher'
    | 'Payment Receipt';
  fileName: string;
  uploadedAt: string;
  expiryDate?: string;
  accessLevel: 'Owner Only' | 'Manager & Owner' | 'Tenant & Management';
  notes?: string;
}

export interface BankAccount {
  id: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  type: 'Bank' | 'Cash' | 'MFS';
  balance: number;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  module: string;
  details: string;
}

export interface SystemSettings {
  companyName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerAddress: string;
  currencySymbol: string;
  dateFormat: 'DD-MM-YYYY' | 'YYYY-MM-DD';
  language: Language;
  financialYear: string;
  invoicePrefix: string;
  receiptPrefix: string;
  rentDueDay: number;
  lateFeePercent: number;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  whatsappPhoneId: string;
  googleSheetId: string;
  googleSheetUrl: string;
  appsScriptUrl: string;
  lastSheetSync?: string;
  lastBackupAt?: string;
  twoFactorEnabled: boolean;
}

export interface ErpDatabase {
  buildings: Building[];
  floors: Floor[];
  units: Unit[];
  tenants: Tenant[];
  invoices: RentInvoice[];
  payments: Payment[];
  utilities: UtilityBill[];
  employees: Employee[];
  salaries: SalaryRecord[];
  expenses: Expense[];
  maintenance: MaintenanceRequest[];
  notifications: NotificationLog[];
  documents: DocumentRecord[];
  accounts: BankAccount[];
  auditLogs: AuditLog[];
  settings: SystemSettings;
}

export type NavSection =
  | 'dashboard'
  | 'buildings'
  | 'tenants'
  | 'billing'
  | 'dues'
  | 'utilities'
  | 'staff'
  | 'expenses'
  | 'maintenance'
  | 'accounting'
  | 'documents'
  | 'sheets_backup'
  | 'settings'
  | 'tenant_portal';
