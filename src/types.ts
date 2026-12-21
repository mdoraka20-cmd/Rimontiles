export interface Product {
  id: number;
  code: string;
  category: string;
  vendor?: string;
  grade?: 'A' | 'B' | 'C' | string;
  name: string;
  isTile: boolean;
  w: number;
  h: number;
  scm: number;
  sftPack: number;
  qtyPack: number;
  rate: number;
  price: number;
  stockBox?: number;
  stockPiece?: number;
  stockSft?: number;
}

export interface Customer {
  id: number;
  name: string;
  address: string;
  phone: string;
  deal: string;
  openDue: number;
  smsOptOut?: boolean;
  smsConsent?: boolean;
  smsConsentUpdatedAt?: string;
}

export interface DealerDeal {
  id: number;
  name: string;
  phone?: string;
  address?: string;
  note?: string;
}

export interface Item {
  productId: number;
  name: string;
  dim: string;
  box: number;
  piece: number;
  sft: number;
  unit: number;
  total: number;
  isTile: boolean;
}

export interface Payment {
  id: number;
  date: string; // ISO string or YYYY-MM-DD HH:mm:ss
  custId: number;
  custName: string;
  amount: number;
  discount?: number;
  remark: string;
  method: 'Cash' | 'Bank' | 'Bkash' | string;
}

export interface Invoice {
  no: number;
  date: string; // YYYY-MM-DD HH:mm:ss
  custId: number;
  custName: string;
  address: string;
  phone: string;
  deal: string;
  comment: string;
  labor: number;
  discount: number;
  prevDue: number;
  cash: number;
  bank: number;
  bkash: number;
  items: Item[];
  deliveryStatus?: 'pending' | 'partial' | 'delivered';
}

export interface Txn {
  id: number;
  date: string; // YYYY-MM-DD
  isIncome: boolean;
  head: string;
  amount: number;
  accountId?: string;
}

export interface ShopConfig {
  name: string;
  address: string;
  phones: string;
  web: string;
  note: string;
  preparedBy: string;
  startInvoiceNo: string;
  footerText: string;
  logoUrl?: string;
}

// User & Role Based Access Control (RBAC)
export type UserRole = 'admin' | 'staff';

export interface AppUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  password: string; // Stored securely in storage
  phone?: string;
  createdAt: string;
}

// Admin controlled permissions for Staff users
export interface StaffPermissions {
  canCreateInvoice: boolean;       // নতুন বিল ও বিক্রয় তৈরি
  canEditInvoice: boolean;         // বিল এডিট
  canDeleteInvoice: boolean;       // বিল ডিলিট
  canChangeDeal: boolean;          // মেমুতে ডিল পরিবর্তন
  canAccessStock: boolean;         // স্টক ও চালান মেনু
  canDispatchDelivery: boolean;    // চালান ডেলিভারি পাঠানো
  canStockIn: boolean;             // ভেন্ডর স্টক ইন
  canDeletePendingChallan: boolean; // পেন্ডিং চালান ডিলিট
  canDeleteDeliveryChallan: boolean; // ডেলিভারি চালান ইতিহাস ডিলিট
  canManageCustomers: boolean;     // গ্রাহক যোগ ও এডিট
  canDeleteCustomers: boolean;     // গ্রাহক ডিলিট
  canManageProducts: boolean;      // পণ্য এন্ট্রি ও দর
  canRecordPayment: boolean;       // টাকা জমা ভাউচার
  canManageExpenses: boolean;      // আয়-ব্যয় খরচ
  canViewReports: boolean;         // সেলস রিপোর্ট
  canAccessSettings: boolean;      // দোকান সেটিংস
  canBackupData: boolean;          // ডাটা ব্যাকআপ
  canSendSms?: boolean;            // গ্রাহককে SMS পাঠানো
  canManageSmsSettings?: boolean;  // SMS গেটওয়ে ও টেমপ্লেট সেটিংস
  canAccessAccounts?: boolean;     // একাউন্ট ম্যানেজার দেখা ও ট্রান্সফার
  canAccessRoughChallan?: boolean; // রাফ চালান তৈরি ও প্রিন্ট
}

export interface NoticeBanner {
  enabled: boolean;
  message: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ContactsInfo {
  companyName: string;
  phones: string;
  serviceMessage: string;
  updatedAt?: string;
  updatedBy?: string;
}

// Stock In / Vendor Purchase Record
export interface StockInItem {
  productId: number;
  name: string;
  dim: string;
  box: number;
  piece: number;
  sft: number;
  rate: number;
  total: number;
  isTile: boolean;
}

export interface StockInRecord {
  id: number;
  vendorName: string;
  vendorChallanNo: string;
  referenceNo: string;
  date: string;
  note: string;
  items: StockInItem[];
  totalAmount: number;
  receivedBy: string;
}

// Delivery Challan / Stock Out (Supports Split / Partial Delivery)
export interface DeliveryItem {
  productId: number;
  name: string;
  dim: string;
  box: number;
  piece: number;
  sft: number;
  isTile: boolean;
}

export interface DeliveryChallan {
  id: number;
  challanNo: string; // e.g. "CH-240001-1" or "MAN-101"
  outType?: 'challan' | 'manual';
  manualRefNo?: string;
  invoiceNo: number; // 0 when manual stock out without invoice
  custId: number;
  custName: string;
  address: string;
  phone: string;
  deal: string;
  date: string;
  vehicleNo?: string;
  driverName?: string;
  driverPhone?: string;
  note?: string;
  items: DeliveryItem[]; // Quantities delivered in this specific trip
  dispatchedBy: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'order'
  | 'rough_challan'
  | 'stock_inventory'
  | 'customer'
  | 'products'
  | 'payment'
  | 'account_manager'
  | 'due_list'
  | 'income_expend'
  | 'sales_report'
  | 'sms_center'
  | 'settings'
  | 'admin_control'
  | 'data_backup'
  | 'desktop_app'
  | 'vb_code';

// ================= SMS MANAGEMENT TYPES =================
export type SmsProviderId =
  | 'sandbox'
  | 'bulksmsbd'
  | 'greenweb'
  | 'sslwireless'
  | 'twilio'
  | 'custom_webhook';

export type SmsTriggerType = 'invoice' | 'payment' | 'due_reminder' | 'bulk' | 'custom';

export type SmsDeliveryStatus =
  | 'DELIVERED'
  | 'SENT'
  | 'PENDING'
  | 'FAILED'
  | 'SKIPPED_DUPLICATE'
  | 'SKIPPED_OPT_OUT';

export interface SmsTemplate {
  id: string;
  name: string;
  triggerType: SmsTriggerType;
  language: 'bn' | 'en';
  body: string;
}

export interface SmsGatewaySettings {
  smsEnabled: boolean;
  activeProvider: SmsProviderId;
  senderId: string;
  costPerSms: number;
  duplicateWindowMinutes: number;
  requireConsent: boolean;
  appendOptOutText: boolean;
  customApiUrl?: string;
  customBalanceUrl?: string;
  customAuthHeader?: string;
  templates: SmsTemplate[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface SmsLog {
  id: number;
  date: string; // YYYY-MM-DD HH:mm:ss
  custId?: number;
  custName: string;
  phone: string;
  triggerType: SmsTriggerType;
  referenceNo?: string;
  message: string;
  provider: SmsProviderId;
  providerMessageId?: string;
  status: SmsDeliveryStatus;
  deliveryStatus: 'DELIVERED' | 'SENT' | 'PENDING' | 'FAILED';
  isUnicode: boolean;
  parts: number;
  cost: number;
  sentBy: string;
  error?: string;
}

export interface SmsRecipientPayload {
  custId?: number;
  custName: string;
  phone: string;
  smsOptOut?: boolean;
  smsConsent?: boolean;
  invoiceNo?: string;
  totalAmount?: number;
  paidAmount?: number;
  dueAmount?: number;
  date?: string;
}

export interface SmsComposeRequest {
  triggerType: SmsTriggerType;
  recipients: SmsRecipientPayload[];
  title?: string;
}

// ================= ACCOUNT MANAGER TYPES =================
export type AccountType = 'cash' | 'bank' | 'mobile_banking' | 'owner' | 'other';

export interface AccountItem {
  id: string;
  name: string;
  type: AccountType;
  holderName?: string;
  accountNumber?: string;
  linkedMethod?: string;
  openingBalance: number;
  note?: string;
  isSystem?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type AccountMovementType = 'transfer' | 'deposit' | 'withdraw';

export interface AccountMovement {
  id: number;
  date: string; // YYYY-MM-DD HH:mm:ss
  type: AccountMovementType;
  fromAccountId?: string;
  fromAccountName?: string;
  toAccountId?: string;
  toAccountName?: string;
  amount: number;
  reference?: string;
  note?: string;
  createdBy: string;
  updatedBy?: string;
  updatedAt?: string;
}

// ================= ROUGH CHALLAN TYPES =================
export interface RoughChallanItem {
  productId: number;
  code: string;
  name: string;
  dim: string;
  box: number;
  piece: number;
  sft: number;
  unit: number;
  total: number;
  isTile: boolean;
}

export interface RoughChallan {
  id: number;
  roughNo: string; // Random reference number e.g. "RC-482915"
  date: string; // YYYY-MM-DD HH:mm:ss
  custName: string;
  phone?: string;
  address?: string;
  note?: string;
  items: RoughChallanItem[];
  totalBox: number;
  totalPiece: number;
  totalSft: number;
  totalAmount: number;
  createdBy: string;
}

