import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Customer,
  DealerDeal,
  DeliveryChallan,
  Invoice,
  Payment,
  Product,
  ShopConfig,
  StockInRecord,
  Txn,
  AppUser,
  StaffPermissions,
  NoticeBanner,
  ContactsInfo,
  SmsGatewaySettings,
  SmsLog,
  AccountItem,
  AccountMovement,
  RoughChallan,
} from '../types';
import {
  StorageService,
  defaultStaffPermissions,
  defaultContactsInfo,
  defaultSmsSettings,
} from './storage';
import { defaultAccounts } from '../utils/accountUtils';

// Recursively strip undefined properties so Firestore setDoc/batch.set never throws
function sanitizeForFirestore<T>(val: T): T {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return val;
}

export class FirestoreSyncService {
  private static isInitialized = false;

  // Initialize Real-time synchronization
  static initRealtimeSync(callbacks: {
    onShopUpdate?: (shop: ShopConfig) => void;
    onProductsUpdate?: (products: Product[]) => void;
    onCustomersUpdate?: (customers: Customer[]) => void;
    onInvoicesUpdate?: (invoices: Invoice[]) => void;
    onPaymentsUpdate?: (payments: Payment[]) => void;
    onTxnsUpdate?: (txns: Txn[]) => void;
    onDealersUpdate?: (dealers: DealerDeal[]) => void;
    onUsersUpdate?: (users: AppUser[]) => void;
    onStockInUpdate?: (records: StockInRecord[]) => void;
    onDeliveriesUpdate?: (challans: DeliveryChallan[]) => void;
    onCategoriesUpdate?: (categories: string[]) => void;
    onVendorsUpdate?: (vendors: string[]) => void;
    onPaymentMethodsUpdate?: (methods: string[]) => void;
    onStaffPermsUpdate?: (perms: StaffPermissions) => void;
    onNoticeUpdate?: (notice: NoticeBanner) => void;
    onContactsUpdate?: (contacts: ContactsInfo) => void;
    onSmsLogsUpdate?: (logs: SmsLog[]) => void;
    onSmsSettingsUpdate?: (settings: SmsGatewaySettings) => void;
    onAccountsUpdate?: (accounts: AccountItem[]) => void;
    onAccountMovementsUpdate?: (movements: AccountMovement[]) => void;
    onRoughChallansUpdate?: (challans: RoughChallan[]) => void;
  }) {
    if (this.isInitialized) return;
    this.isInitialized = true;

    const attachListeners = () => {
      // 1. Shop Config Listener
      const shopPath = 'shop';
      onSnapshot(
        doc(db, shopPath, 'config'),
        (snap) => {
          if (snap.exists()) {
            const shopData = snap.data() as ShopConfig;
            StorageService.saveShop(shopData);
            if (callbacks.onShopUpdate) callbacks.onShopUpdate(shopData);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${shopPath}/config`)
      );

      // 2. Products Listener
      const prodPath = 'products';
      onSnapshot(
        collection(db, prodPath),
        (snap) => {
          const prods: Product[] = [];
          snap.forEach((d) => prods.push(d.data() as Product));
          prods.sort((a, b) => a.id - b.id);
          StorageService.saveProducts(prods);
          if (callbacks.onProductsUpdate) callbacks.onProductsUpdate(prods);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, prodPath)
      );

      // 3. Customers Listener
      const custPath = 'customers';
      onSnapshot(
        collection(db, custPath),
        (snap) => {
          const custs: Customer[] = [];
          snap.forEach((d) => custs.push(d.data() as Customer));
          custs.sort((a, b) => a.id - b.id);
          StorageService.saveCustomers(custs);
          if (callbacks.onCustomersUpdate) callbacks.onCustomersUpdate(custs);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, custPath)
      );

      // 4. Invoices Listener
      const invPath = 'invoices';
      onSnapshot(
        collection(db, invPath),
        (snap) => {
          const invs: Invoice[] = [];
          snap.forEach((d) => invs.push(d.data() as Invoice));
          invs.sort((a, b) => b.no - a.no);
          StorageService.saveInvoices(invs);
          if (callbacks.onInvoicesUpdate) callbacks.onInvoicesUpdate(invs);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, invPath)
      );

      // 5. Payments Listener
      const payPath = 'payments';
      onSnapshot(
        collection(db, payPath),
        (snap) => {
          const pays: Payment[] = [];
          snap.forEach((d) => pays.push(d.data() as Payment));
          pays.sort((a, b) => b.id - a.id);
          StorageService.savePayments(pays);
          if (callbacks.onPaymentsUpdate) callbacks.onPaymentsUpdate(pays);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, payPath)
      );

      // 6. Transactions (Income/Expenses) Listener
      const txnPath = 'txns';
      onSnapshot(
        collection(db, txnPath),
        (snap) => {
          const txnsList: Txn[] = [];
          snap.forEach((d) => txnsList.push(d.data() as Txn));
          txnsList.sort((a, b) => b.id - a.id);
          StorageService.saveTxns(txnsList);
          if (callbacks.onTxnsUpdate) callbacks.onTxnsUpdate(txnsList);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, txnPath)
      );

      // 7. Dealers Listener
      const dealPath = 'dealers';
      onSnapshot(
        collection(db, dealPath),
        (snap) => {
          const dealersList: DealerDeal[] = [];
          snap.forEach((d) => dealersList.push(d.data() as DealerDeal));
          dealersList.sort((a, b) => a.id - b.id);
          StorageService.saveDealers(dealersList);
          if (callbacks.onDealersUpdate) callbacks.onDealersUpdate(dealersList);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, dealPath)
      );

      // 8. Users Listener (always syncs latest login data across all devices)
      const userPath = 'users';
      onSnapshot(
        collection(db, userPath),
        (snap) => {
          if (!snap.empty) {
            const usersList: AppUser[] = [];
            snap.forEach((d) => usersList.push(d.data() as AppUser));
            StorageService.saveUsers(usersList);
            if (callbacks.onUsersUpdate) callbacks.onUsersUpdate(usersList);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, userPath)
      );

      // 9. Stock In Records Listener
      const stockInPath = 'stockInRecords';
      onSnapshot(
        collection(db, stockInPath),
        (snap) => {
          const records: StockInRecord[] = [];
          snap.forEach((d) => records.push(d.data() as StockInRecord));
          records.sort((a, b) => b.id - a.id);
          StorageService.saveStockInRecords(records);
          if (callbacks.onStockInUpdate) callbacks.onStockInUpdate(records);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, stockInPath)
      );

      // 10. Delivery Challans Listener
      const delivPath = 'deliveryChallans';
      onSnapshot(
        collection(db, delivPath),
        (snap) => {
          const challans: DeliveryChallan[] = [];
          snap.forEach((d) => challans.push(d.data() as DeliveryChallan));
          challans.sort((a, b) => b.id - a.id);
          StorageService.saveDeliveryChallans(challans);
          if (callbacks.onDeliveriesUpdate) callbacks.onDeliveriesUpdate(challans);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, delivPath)
      );

      // 11. Metadata (Categories, Vendors, Staff Permissions)
      const metaPath = 'metadata';
      onSnapshot(
        doc(db, metaPath, 'lists'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (Array.isArray(data.categories)) {
              StorageService.saveCategories(data.categories);
              if (callbacks.onCategoriesUpdate) callbacks.onCategoriesUpdate(data.categories);
            }
            if (Array.isArray(data.vendors)) {
              StorageService.saveVendors(data.vendors);
              if (callbacks.onVendorsUpdate) callbacks.onVendorsUpdate(data.vendors);
            }
            if (Array.isArray(data.paymentMethods)) {
              StorageService.savePaymentMethods(data.paymentMethods);
              if (callbacks.onPaymentMethodsUpdate) {
                callbacks.onPaymentMethodsUpdate(StorageService.getPaymentMethods());
              }
            }
            if (data.staffPerms) {
              const mergedPerms: StaffPermissions = { ...defaultStaffPermissions, ...data.staffPerms };
              StorageService.saveStaffPermissions(mergedPerms);
              if (callbacks.onStaffPermsUpdate) callbacks.onStaffPermsUpdate(mergedPerms);
            }
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/lists`)
      );

      // 12. Global Notice Banner Listener
      onSnapshot(
        doc(db, metaPath, 'notice'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as NoticeBanner;
            const normalized: NoticeBanner = {
              enabled: Boolean(data.enabled),
              message: String(data.message || ''),
              updatedAt: data.updatedAt || '',
              updatedBy: data.updatedBy || '',
            };
            StorageService.saveNotice(normalized);
            if (callbacks.onNoticeUpdate) callbacks.onNoticeUpdate(normalized);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/notice`)
      );

      // 13. Contacts & Service Validity Message Listener
      onSnapshot(
        doc(db, metaPath, 'contacts'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as ContactsInfo;
            const normalized: ContactsInfo = {
              companyName: data.companyName || defaultContactsInfo.companyName,
              phones: data.phones || defaultContactsInfo.phones,
              serviceMessage:
                data.serviceMessage !== undefined
                  ? String(data.serviceMessage)
                  : defaultContactsInfo.serviceMessage,
              updatedAt: data.updatedAt || '',
              updatedBy: data.updatedBy || '',
            };
            StorageService.saveContactsInfo(normalized);
            if (callbacks.onContactsUpdate) callbacks.onContactsUpdate(normalized);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/contacts`)
      );

      // 14. SMS Logs Listener
      const smsLogsPath = 'smsLogs';
      onSnapshot(
        collection(db, smsLogsPath),
        (snap) => {
          const logsList: SmsLog[] = [];
          snap.forEach((d) => logsList.push(d.data() as SmsLog));
          logsList.sort((a, b) => b.id - a.id);
          StorageService.saveSmsLogs(logsList);
          if (callbacks.onSmsLogsUpdate) callbacks.onSmsLogsUpdate(logsList);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, smsLogsPath)
      );

      // 15. SMS Gateway Settings & Templates Listener
      onSnapshot(
        doc(db, metaPath, 'sms_settings'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as SmsGatewaySettings;
            const normalized: SmsGatewaySettings = {
              ...defaultSmsSettings,
              ...data,
              templates:
                Array.isArray(data.templates) && data.templates.length > 0
                  ? data.templates
                  : defaultSmsSettings.templates,
            };
            StorageService.saveSmsSettings(normalized);
            if (callbacks.onSmsSettingsUpdate) callbacks.onSmsSettingsUpdate(normalized);
            StorageService.notifyUpdate();
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `${metaPath}/sms_settings`)
      );

      // 16. Account Manager Accounts Listener
      const accPath = 'accounts';
      onSnapshot(
        collection(db, accPath),
        (snap) => {
          const cloudList: AccountItem[] = [];
          snap.forEach((d) => cloudList.push(d.data() as AccountItem));
          const merged = StorageService.mergeWithDefaultAccounts(cloudList);
          merged.sort((a, b) => {
            if (a.isSystem && !b.isSystem) return -1;
            if (!a.isSystem && b.isSystem) return 1;
            return a.id.localeCompare(b.id);
          });
          StorageService.saveAccounts(merged);
          if (callbacks.onAccountsUpdate) callbacks.onAccountsUpdate(merged);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, accPath)
      );

      // 17. Account Movements (Transfers / Deposits / Withdrawals) Listener
      const movPath = 'accountMovements';
      onSnapshot(
        collection(db, movPath),
        (snap) => {
          const movs: AccountMovement[] = [];
          snap.forEach((d) => movs.push(d.data() as AccountMovement));
          movs.sort((a, b) => b.id - a.id);
          StorageService.saveAccountMovements(movs);
          if (callbacks.onAccountMovementsUpdate) callbacks.onAccountMovementsUpdate(movs);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, movPath)
      );

      // 18. Rough Challans Listener
      const roughPath = 'roughChallans';
      onSnapshot(
        collection(db, roughPath),
        (snap) => {
          const roughs: RoughChallan[] = [];
          snap.forEach((d) => roughs.push(d.data() as RoughChallan));
          roughs.sort((a, b) => b.id - a.id);
          StorageService.saveRoughChallans(roughs);
          if (callbacks.onRoughChallansUpdate) callbacks.onRoughChallansUpdate(roughs);
          StorageService.notifyUpdate();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, roughPath)
      );
    };

    // Bootstrap initial data to Firestore if fresh, THEN attach realtime listeners
    this.bootstrapDataIfEmpty()
      .catch((err) => {
        console.warn('Initial Firestore bootstrap notice:', err);
      })
      .finally(() => {
        attachListeners();
      });
  }

  // Sync Shop Config
  static async syncShop(shop: ShopConfig) {
    StorageService.saveShop(shop);
    const path = 'shop/config';
    try {
      await setDoc(doc(db, 'shop', 'config'), sanitizeForFirestore(shop));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Product (Upsert)
  static async syncSaveProduct(prod: Product) {
    const products = StorageService.getProducts();
    const idx = products.findIndex((p) => p.id === prod.id);
    if (idx >= 0) {
      products[idx] = prod;
    } else {
      products.push(prod);
    }
    StorageService.saveProducts(products);

    const path = `products/${prod.id}`;
    try {
      await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Batch sync multiple products (e.g. after category/vendor rename)
  static async syncSaveProducts(prods: Product[]) {
    if (prods.length === 0) return;
    const allProducts = StorageService.getProducts();
    for (const prod of prods) {
      const idx = allProducts.findIndex((p) => p.id === prod.id);
      if (idx >= 0) allProducts[idx] = prod;
      else allProducts.push(prod);
    }
    StorageService.saveProducts(allProducts);

    try {
      for (let i = 0; i < prods.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = prods.slice(i, i + 400);
        chunk.forEach((p) => {
          batch.set(doc(db, 'products', String(p.id)), sanitizeForFirestore(p));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }

  // Delete Product
  static async syncDeleteProduct(id: number) {
    const products = StorageService.getProducts().filter((p) => p.id !== id);
    StorageService.saveProducts(products);

    const path = `products/${id}`;
    try {
      await deleteDoc(doc(db, 'products', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync Customer (Upsert)
  static async syncSaveCustomer(cust: Customer) {
    const customers = StorageService.getCustomers();
    const idx = customers.findIndex((c) => c.id === cust.id);
    if (idx >= 0) {
      customers[idx] = cust;
    } else {
      customers.push(cust);
    }
    StorageService.saveCustomers(customers);

    const path = `customers/${cust.id}`;
    try {
      await setDoc(doc(db, 'customers', String(cust.id)), sanitizeForFirestore(cust));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Delete Customer
  static async syncDeleteCustomer(id: number) {
    const customers = StorageService.getCustomers().filter((c) => c.id !== id);
    StorageService.saveCustomers(customers);

    const path = `customers/${id}`;
    try {
      await deleteDoc(doc(db, 'customers', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync Invoice (Upsert)
  static async syncSaveInvoice(inv: Invoice) {
    const invoices = StorageService.getInvoices();
    const idx = invoices.findIndex((i) => i.no === inv.no);
    if (idx >= 0) {
      invoices[idx] = inv;
    } else {
      invoices.unshift(inv);
    }
    StorageService.saveInvoices(invoices);

    const path = `invoices/${inv.no}`;
    try {
      await setDoc(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Batch sync multiple invoices (e.g. after deal batch rename)
  static async syncSaveInvoices(invs: Invoice[]) {
    if (invs.length === 0) return;
    try {
      for (let i = 0; i < invs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = invs.slice(i, i + 400);
        chunk.forEach((inv) => {
          batch.set(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'invoices');
    }
  }

  // Delete Invoice
  static async syncDeleteInvoice(no: number) {
    const invoices = StorageService.getInvoices().filter((i) => i.no !== no);
    StorageService.saveInvoices(invoices);

    const path = `invoices/${no}`;
    try {
      await deleteDoc(doc(db, 'invoices', String(no)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Delete a single Delivery Challan history entry, restore stock & update invoice status in Firestore
  static async syncDeleteDeliveryChallan(challanId: number) {
    const { deletedChallan, updatedInvoice, updatedProducts } = StorageService.deleteDeliveryChallan(challanId);
    if (!deletedChallan) return;
    StorageService.notifyUpdate();

    const path = `deliveryChallans/${challanId}`;
    try {
      await deleteDoc(doc(db, 'deliveryChallans', String(challanId)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }

    if (updatedInvoice) {
      const invPath = `invoices/${updatedInvoice.no}`;
      try {
        await setDoc(doc(db, 'invoices', String(updatedInvoice.no)), sanitizeForFirestore(updatedInvoice));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, invPath);
      }
    }

    for (const prod of updatedProducts) {
      const prodPath = `products/${prod.id}`;
      try {
        await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, prodPath);
      }
    }
  }

  // Delete all Delivery Challans associated with a deleted Invoice / Pending Challan
  static async syncDeleteDeliveryChallansByInvoice(invoiceNo: number) {
    const allChallans = StorageService.getDeliveryChallans();
    const toDelete = allChallans.filter((ch) => ch.invoiceNo === invoiceNo);
    if (toDelete.length === 0) return;

    const remaining = allChallans.filter((ch) => ch.invoiceNo !== invoiceNo);
    StorageService.saveDeliveryChallans(remaining);
    StorageService.notifyUpdate();

    for (const ch of toDelete) {
      const path = `deliveryChallans/${ch.id}`;
      try {
        await deleteDoc(doc(db, 'deliveryChallans', String(ch.id)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  // Sync Payment (Upsert to avoid duplicate entries)
  static async syncSavePayment(payment: Payment) {
    const payments = StorageService.getPayments();
    const idx = payments.findIndex((p) => p.id === payment.id);
    if (idx >= 0) {
      payments[idx] = payment;
    } else {
      payments.unshift(payment);
    }
    payments.sort((a, b) => b.id - a.id);
    StorageService.savePayments(payments);

    const path = `payments/${payment.id}`;
    try {
      await setDoc(doc(db, 'payments', String(payment.id)), sanitizeForFirestore(payment));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Delete Payment
  static async syncDeletePayment(id: number) {
    const payments = StorageService.getPayments().filter((p) => p.id !== id);
    StorageService.savePayments(payments);

    const path = `payments/${id}`;
    try {
      await deleteDoc(doc(db, 'payments', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync Transaction (Income / Expense) (Upsert to avoid duplicate entries)
  static async syncSaveTxn(t: Txn) {
    const txns = StorageService.getTxns();
    const idx = txns.findIndex((x) => x.id === t.id);
    if (idx >= 0) {
      txns[idx] = t;
    } else {
      txns.unshift(t);
    }
    txns.sort((a, b) => b.id - a.id);
    StorageService.saveTxns(txns);

    const path = `txns/${t.id}`;
    try {
      await setDoc(doc(db, 'txns', String(t.id)), sanitizeForFirestore(t));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Delete Transaction
  static async syncDeleteTxn(id: number) {
    const txns = StorageService.getTxns().filter((t) => t.id !== id);
    StorageService.saveTxns(txns);

    const path = `txns/${id}`;
    try {
      await deleteDoc(doc(db, 'txns', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync Dealer
  static async syncSaveDealers(dealers: DealerDeal[]) {
    StorageService.saveDealers(dealers);
    StorageService.notifyUpdate();
    for (const d of dealers) {
      try {
        await setDoc(doc(db, 'dealers', String(d.id)), sanitizeForFirestore(d));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `dealers/${d.id}`);
      }
    }
  }

  static async syncDeleteDealer(id: number) {
    const dealers = StorageService.getDealers().filter((d) => d.id !== id);
    StorageService.saveDealers(dealers);
    StorageService.notifyUpdate();

    const path = `dealers/${id}`;
    try {
      await deleteDoc(doc(db, 'dealers', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync Users
  static async syncSaveUsers(users: AppUser[]) {
    StorageService.saveUsers(users);
    StorageService.notifyUpdate();
    for (const u of users) {
      try {
        await setDoc(doc(db, 'users', u.id), sanitizeForFirestore(u));
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${u.id}`);
      }
    }
  }

  static async syncDeleteUser(id: string) {
    const users = StorageService.getUsers().filter((u) => u.id !== id);
    StorageService.saveUsers(users);
    StorageService.notifyUpdate();

    const path = `users/${id}`;
    try {
      await deleteDoc(doc(db, 'users', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync Stock In
  static async syncAddStockInRecord(record: StockInRecord) {
    StorageService.addStockInRecord(record);
    StorageService.notifyUpdate();
    const path = `stockInRecords/${record.id}`;
    try {
      await setDoc(doc(db, 'stockInRecords', String(record.id)), sanitizeForFirestore(record));
      // Also update affected products in Firestore
      const products = StorageService.getProducts();
      for (const it of record.items) {
        const prod = products.find((p) => p.id === it.productId);
        if (prod) {
          await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Delivery Challan
  static async syncAddDeliveryChallan(challan: DeliveryChallan) {
    StorageService.addDeliveryChallan(challan);
    StorageService.notifyUpdate();
    const path = `deliveryChallans/${challan.id}`;
    try {
      await setDoc(doc(db, 'deliveryChallans', String(challan.id)), sanitizeForFirestore(challan));
      // Update invoice (if linked to an invoice challan) and product stocks in Firestore
      if (challan.invoiceNo > 0) {
        const invoices = StorageService.getInvoices();
        const inv = invoices.find((i) => i.no === challan.invoiceNo);
        if (inv) {
          await setDoc(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
        }
      }
      const products = StorageService.getProducts();
      for (const it of challan.items) {
        const prod = products.find((p) => p.id === it.productId);
        if (prod) {
          await setDoc(doc(db, 'products', String(prod.id)), sanitizeForFirestore(prod));
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Metadata lists (Categories, Vendors, Staff Permissions, Payment Methods)
  static async syncMetadataLists(
    categories?: string[],
    vendors?: string[],
    staffPerms?: StaffPermissions,
    paymentMethods?: string[]
  ) {
    const currentCats = categories || StorageService.getCategories();
    const currentVendors = vendors || StorageService.getVendors();
    const currentPerms = staffPerms || StorageService.getStaffPermissions();
    const currentPaymentMethods = paymentMethods || StorageService.getPaymentMethods();

    if (categories) StorageService.saveCategories(currentCats);
    if (vendors) StorageService.saveVendors(currentVendors);
    if (staffPerms) StorageService.saveStaffPermissions(currentPerms);
    if (paymentMethods) StorageService.savePaymentMethods(currentPaymentMethods);
    StorageService.notifyUpdate();

    const path = 'metadata/lists';
    try {
      await setDoc(
        doc(db, 'metadata', 'lists'),
        sanitizeForFirestore({
          categories: currentCats,
          vendors: currentVendors,
          paymentMethods: currentPaymentMethods,
          staffPerms: currentPerms,
          bootstrapped: true,
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Global Notice Banner to Firestore (all users receive live updates)
  static async syncNotice(notice: NoticeBanner) {
    StorageService.saveNotice(notice);
    StorageService.notifyUpdate();
    const path = 'metadata/notice';
    try {
      await setDoc(doc(db, 'metadata', 'notice'), sanitizeForFirestore(notice));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Contacts & Service Fee Message to Firestore (visible in Dashboard Contacts for all users)
  static async syncContactsInfo(contacts: ContactsInfo) {
    StorageService.saveContactsInfo(contacts);
    StorageService.notifyUpdate();
    const path = 'metadata/contacts';
    try {
      await setDoc(doc(db, 'metadata', 'contacts'), sanitizeForFirestore(contacts));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Single SMS Log
  static async syncSaveSmsLog(log: SmsLog) {
    const logs = StorageService.getSmsLogs();
    const idx = logs.findIndex((l) => l.id === log.id);
    if (idx >= 0) logs[idx] = log;
    else logs.unshift(log);
    logs.sort((a, b) => b.id - a.id);
    StorageService.saveSmsLogs(logs);
    StorageService.notifyUpdate();

    const path = `smsLogs/${log.id}`;
    try {
      await setDoc(doc(db, 'smsLogs', String(log.id)), sanitizeForFirestore(log));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // Sync Multiple SMS Logs (Bulk SMS batch)
  static async syncSaveSmsLogs(newLogs: SmsLog[]) {
    if (newLogs.length === 0) return;
    const logs = StorageService.getSmsLogs();
    for (const log of newLogs) {
      const idx = logs.findIndex((l) => l.id === log.id);
      if (idx >= 0) logs[idx] = log;
      else logs.unshift(log);
    }
    logs.sort((a, b) => b.id - a.id);
    StorageService.saveSmsLogs(logs);
    StorageService.notifyUpdate();

    try {
      for (let i = 0; i < newLogs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = newLogs.slice(i, i + 400);
        chunk.forEach((l) => {
          batch.set(doc(db, 'smsLogs', String(l.id)), sanitizeForFirestore(l));
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'smsLogs');
    }
  }

  // Delete SMS Log
  static async syncDeleteSmsLog(id: number) {
    const logs = StorageService.getSmsLogs().filter((l) => l.id !== id);
    StorageService.saveSmsLogs(logs);
    StorageService.notifyUpdate();

    const path = `smsLogs/${id}`;
    try {
      await deleteDoc(doc(db, 'smsLogs', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Sync SMS Gateway Settings & Templates
  static async syncSmsSettings(settings: SmsGatewaySettings) {
    StorageService.saveSmsSettings(settings);
    StorageService.notifyUpdate();
    const path = 'metadata/sms_settings';
    try {
      await setDoc(doc(db, 'metadata', 'sms_settings'), sanitizeForFirestore(settings));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  // ================= ACCOUNT MANAGER SYNC =================
  static async syncSaveAccount(account: AccountItem) {
    const accounts = StorageService.getAccounts();
    const idx = accounts.findIndex((a) => a.id === account.id);
    if (idx >= 0) accounts[idx] = account;
    else accounts.push(account);
    StorageService.saveAccounts(accounts);
    StorageService.notifyUpdate();

    const path = `accounts/${account.id}`;
    try {
      await setDoc(doc(db, 'accounts', account.id), sanitizeForFirestore(account));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncDeleteAccount(id: string) {
    const target = StorageService.getAccounts().find((a) => a.id === id);
    if (target?.isSystem) return;
    const remaining = StorageService.getAccounts().filter((a) => a.id !== id);
    StorageService.saveAccounts(remaining);
    StorageService.notifyUpdate();

    const path = `accounts/${id}`;
    try {
      await deleteDoc(doc(db, 'accounts', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  static async syncSaveAccountMovement(movement: AccountMovement) {
    const list = StorageService.getAccountMovements();
    const idx = list.findIndex((m) => m.id === movement.id);
    if (idx >= 0) list[idx] = movement;
    else list.unshift(movement);
    list.sort((a, b) => b.id - a.id);
    StorageService.saveAccountMovements(list);
    StorageService.notifyUpdate();

    const path = `accountMovements/${movement.id}`;
    try {
      await setDoc(doc(db, 'accountMovements', String(movement.id)), sanitizeForFirestore(movement));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncDeleteAccountMovement(id: number) {
    const remaining = StorageService.getAccountMovements().filter((m) => m.id !== id);
    StorageService.saveAccountMovements(remaining);
    StorageService.notifyUpdate();

    const path = `accountMovements/${id}`;
    try {
      await deleteDoc(doc(db, 'accountMovements', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // ================= ROUGH CHALLAN SYNC =================
  static async syncSaveRoughChallan(challan: RoughChallan) {
    const list = StorageService.getRoughChallans();
    const idx = list.findIndex((c) => c.id === challan.id);
    if (idx >= 0) list[idx] = challan;
    else list.unshift(challan);
    list.sort((a, b) => b.id - a.id);
    StorageService.saveRoughChallans(list);
    StorageService.notifyUpdate();

    const path = `roughChallans/${challan.id}`;
    try {
      await setDoc(doc(db, 'roughChallans', String(challan.id)), sanitizeForFirestore(challan));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  static async syncDeleteRoughChallan(id: number) {
    const remaining = StorageService.getRoughChallans().filter((c) => c.id !== id);
    StorageService.saveRoughChallans(remaining);
    StorageService.notifyUpdate();

    const path = `roughChallans/${id}`;
    try {
      await deleteDoc(doc(db, 'roughChallans', String(id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  // Delete all documents inside a Firestore collection in chunks
  private static async deleteCollectionDocs(colName: string) {
    const snap = await getDocs(collection(db, colName));
    if (snap.empty) return;
    const docsList = snap.docs;
    for (let i = 0; i < docsList.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = docsList.slice(i, i + 400);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  // Selective or full data deletion across Local + Cloud Firestore
  static async syncClearCollections(targets: string[]) {
    StorageService.clearSelectiveData(targets);
    StorageService.notifyUpdate();
    const wipeAll = targets.includes('all');
    const allTargets = [
      'invoices',
      'payments',
      'txns',
      'stockInRecords',
      'deliveryChallans',
      'customers',
      'products',
      'dealers',
      'smsLogs',
      'accounts',
      'accountMovements',
      'roughChallans',
    ];
    const toWipe = wipeAll ? allTargets : targets.filter((t) => allTargets.includes(t));

    for (const colName of toWipe) {
      try {
        await this.deleteCollectionDocs(colName);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, colName);
      }
    }
  }

  // Full restore from JSON backup across Local + Cloud Firestore (all devices update live)
  static async syncFullRestoreFromJSON(jsonStr: string): Promise<boolean> {
    const ok = StorageService.importFromJSON(jsonStr);
    if (!ok) return false;
    StorageService.notifyUpdate();

    const data = JSON.parse(jsonStr);
    const writeChunked = async (colName: string, items: any[], getId: (item: any) => string) => {
      await this.deleteCollectionDocs(colName);
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = items.slice(i, i + 400);
        chunk.forEach((item) => {
          batch.set(doc(db, colName, getId(item)), sanitizeForFirestore(item));
        });
        await batch.commit();
      }
    };

    try {
      if (data.shop) await setDoc(doc(db, 'shop', 'config'), sanitizeForFirestore(data.shop));
      if (Array.isArray(data.products)) await writeChunked('products', data.products, (p) => String(p.id));
      if (Array.isArray(data.customers)) await writeChunked('customers', data.customers, (c) => String(c.id));
      if (Array.isArray(data.invoices)) await writeChunked('invoices', data.invoices, (inv) => String(inv.no));
      if (Array.isArray(data.payments)) await writeChunked('payments', data.payments, (p) => String(p.id));
      if (Array.isArray(data.txns)) await writeChunked('txns', data.txns, (t) => String(t.id));
      if (Array.isArray(data.dealers)) await writeChunked('dealers', data.dealers, (d) => String(d.id));
      if (Array.isArray(data.users) && data.users.length > 0) await writeChunked('users', data.users, (u) => String(u.id));
      if (Array.isArray(data.stockInRecords)) await writeChunked('stockInRecords', data.stockInRecords, (r) => String(r.id));
      if (Array.isArray(data.deliveryChallans)) await writeChunked('deliveryChallans', data.deliveryChallans, (ch) => String(ch.id));

      await setDoc(
        doc(db, 'metadata', 'lists'),
        sanitizeForFirestore({
          categories: StorageService.getCategories(),
          vendors: StorageService.getVendors(),
          paymentMethods: StorageService.getPaymentMethods(),
          staffPerms: StorageService.getStaffPermissions(),
          bootstrapped: true,
        })
      );
      if (data.notice) {
        await setDoc(doc(db, 'metadata', 'notice'), sanitizeForFirestore(StorageService.getNotice()));
      }
      if (data.contactsInfo) {
        await setDoc(doc(db, 'metadata', 'contacts'), sanitizeForFirestore(StorageService.getContactsInfo()));
      }
      if (Array.isArray(data.smsLogs)) await writeChunked('smsLogs', data.smsLogs, (l) => String(l.id));
      if (data.smsSettings) {
        await setDoc(doc(db, 'metadata', 'sms_settings'), sanitizeForFirestore(StorageService.getSmsSettings()));
      }
      if (Array.isArray(data.accounts)) await writeChunked('accounts', data.accounts, (a) => String(a.id));
      if (Array.isArray(data.accountMovements)) {
        await writeChunked('accountMovements', data.accountMovements, (m) => String(m.id));
      }
      if (Array.isArray(data.roughChallans)) {
        await writeChunked('roughChallans', data.roughChallans, (c) => String(c.id));
      }
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'restore');
      return false;
    }
  }

  // Bootstrap initial sample / localStorage data only if cloud database has never been initialized
  private static async bootstrapDataIfEmpty() {
    try {
      const metaSnap = await getDoc(doc(db, 'metadata', 'lists'));
      const usersSnap = await getDocs(collection(db, 'users'));
      if (!metaSnap.exists() && usersSnap.empty) {
        console.log('Fresh Firestore detected. Bootstrapping data to Cloud Firestore...');
        const batch = writeBatch(db);

        // Shop config
        const shop = StorageService.getShop();
        batch.set(doc(db, 'shop', 'config'), sanitizeForFirestore(shop));

        // Products
        const products = StorageService.getProducts();
        for (const p of products) {
          batch.set(doc(db, 'products', String(p.id)), sanitizeForFirestore(p));
        }

        // Customers
        const customers = StorageService.getCustomers();
        for (const c of customers) {
          batch.set(doc(db, 'customers', String(c.id)), sanitizeForFirestore(c));
        }

        // Invoices
        const invoices = StorageService.getInvoices();
        for (const inv of invoices) {
          batch.set(doc(db, 'invoices', String(inv.no)), sanitizeForFirestore(inv));
        }

        // Payments
        const payments = StorageService.getPayments();
        for (const pay of payments) {
          batch.set(doc(db, 'payments', String(pay.id)), sanitizeForFirestore(pay));
        }

        // Txns
        const txns = StorageService.getTxns();
        for (const t of txns) {
          batch.set(doc(db, 'txns', String(t.id)), sanitizeForFirestore(t));
        }

        // Dealers
        const dealers = StorageService.getDealers();
        for (const d of dealers) {
          batch.set(doc(db, 'dealers', String(d.id)), sanitizeForFirestore(d));
        }

        // Users
        const users = StorageService.getUsers();
        for (const u of users) {
          batch.set(doc(db, 'users', u.id), sanitizeForFirestore(u));
        }

        // Stock Ins
        const stockIns = StorageService.getStockInRecords();
        for (const s of stockIns) {
          batch.set(doc(db, 'stockInRecords', String(s.id)), sanitizeForFirestore(s));
        }

        // Deliveries
        const deliveries = StorageService.getDeliveryChallans();
        for (const ch of deliveries) {
          batch.set(doc(db, 'deliveryChallans', String(ch.id)), sanitizeForFirestore(ch));
        }

        // Metadata
        batch.set(
          doc(db, 'metadata', 'lists'),
          sanitizeForFirestore({
            categories: StorageService.getCategories(),
            vendors: StorageService.getVendors(),
            paymentMethods: StorageService.getPaymentMethods(),
            staffPerms: StorageService.getStaffPermissions(),
            bootstrapped: true,
          })
        );

        // Default Accounts
        for (const acc of defaultAccounts) {
          batch.set(doc(db, 'accounts', acc.id), sanitizeForFirestore(acc));
        }

        await batch.commit();
        console.log('Bootstrap to Cloud Firestore completed successfully!');
      }
    } catch (err) {
      console.warn('Bootstrap skipped or failed:', err);
    }
  }
}
