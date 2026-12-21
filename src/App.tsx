import React, { useState, useEffect } from 'react';
import {
  AccountItem,
  AccountMovement,
  ActiveTab,
  AppUser,
  ContactsInfo,
  Customer,
  DealerDeal,
  DeliveryChallan,
  Invoice,
  NoticeBanner,
  Payment,
  Product,
  RoughChallan,
  ShopConfig,
  SmsComposeRequest,
  SmsGatewaySettings,
  SmsLog,
  StockInRecord,
  Txn,
  StaffPermissions,
} from './types';
import { StorageService } from './services/storage';
import { HeaderToolbar } from './components/HeaderToolbar';
import { DashboardView } from './components/DashboardView';
import { OrderView } from './components/OrderView';
import { StockInventoryView } from './components/StockInventoryView';
import { AdminControlView } from './components/AdminControlView';
import { CustomerView } from './components/CustomerView';
import { ProductView } from './components/ProductView';
import { PayReceiptView } from './components/PayReceiptView';
import { DueListView } from './components/DueListView';
import { IncomeExpenseView } from './components/IncomeExpenseView';
import { SalesReportView } from './components/SalesReportView';
import { AccountManagerView } from './components/AccountManagerView';
import { RoughChallanView } from './components/RoughChallanView';
import { SmsCenterView } from './components/SmsCenterView';
import { SmsComposerModal } from './components/SmsComposerModal';
import { SettingsView } from './components/SettingsView';
import { DataBackupView } from './components/DataBackupView';
import { VbCodeModal } from './components/VbCodeModal';
import { DesktopAppHub } from './components/DesktopAppHub';
import { PrintModal } from './components/PrintModal';
import { LoginModal } from './components/LoginModal';
import { LoginPage } from './components/LoginPage';
import { AdminAuthModal } from './components/AdminAuthModal';
import { FirestoreSyncService } from './services/firestoreSync';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  // PWA install prompt state
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => {
      setIsPwaInstalled(true);
      setDeferredPrompt(null);
    });
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const triggerInstallPrompt = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        setIsPwaInstalled(true);
      }
      setDeferredPrompt(null);
    }
  };

  // User Authentication State
  const [currentUser, setCurrentUser] = useState<AppUser>(() => StorageService.getCurrentUser());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => StorageService.isUserLoggedIn());
  const [staffPermissions, setStaffPermissions] = useState<StaffPermissions>(() => StorageService.getStaffPermissions());
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const handleLogout = () => {
    StorageService.setAuthSession(false);
    setIsAuthenticated(false);
  };

  const handleLoginSuccess = (user: AppUser) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    refreshAllData();
    setActiveTab('dashboard');
  };

  // Application Data States
  const [shop, setShop] = useState<ShopConfig>(() => StorageService.getShop());
  const [products, setProducts] = useState<Product[]>(() => StorageService.getProducts());
  const [customers, setCustomers] = useState<Customer[]>(() => StorageService.getCustomers());
  const [invoices, setInvoices] = useState<Invoice[]>(() => StorageService.getInvoices());
  const [payments, setPayments] = useState<Payment[]>(() => StorageService.getPayments());
  const [txns, setTxns] = useState<Txn[]>(() => StorageService.getTxns());
  const [users, setUsers] = useState<AppUser[]>(() => StorageService.getUsers());
  const [dealers, setDealers] = useState<DealerDeal[]>(() => StorageService.getDealers());
  const [paymentMethods, setPaymentMethods] = useState<string[]>(() => StorageService.getPaymentMethods());
  const [notice, setNotice] = useState<NoticeBanner>(() => StorageService.getNotice());
  const [contactsInfo, setContactsInfo] = useState<ContactsInfo>(() => StorageService.getContactsInfo());
  const [smsLogs, setSmsLogs] = useState<SmsLog[]>(() => StorageService.getSmsLogs());
  const [smsSettings, setSmsSettings] = useState<SmsGatewaySettings>(() => StorageService.getSmsSettings());
  const [accounts, setAccounts] = useState<AccountItem[]>(() => StorageService.getAccounts());
  const [accountMovements, setAccountMovements] = useState<AccountMovement[]>(() =>
    StorageService.getAccountMovements()
  );
  const [roughChallans, setRoughChallans] = useState<RoughChallan[]>(() =>
    StorageService.getRoughChallans()
  );
  const [smsComposerState, setSmsComposerState] = useState<{
    isOpen: boolean;
    request: SmsComposeRequest | null;
  }>({
    isOpen: false,
    request: null,
  });

  // Customer modal picker state
  const [isCustomerPickerOpen, setIsCustomerPickerOpen] = useState(false);
  const [selectedPickedCustomer, setSelectedPickedCustomer] = useState<Customer | null>(null);

  // Print modal state
  const [printModal, setPrintModal] = useState<{
    isOpen: boolean;
    type: 'invoice' | 'challan' | 'receipt' | 'report' | 'delivery_challan' | 'stock_in' | 'rough_challan';
    invoice?: Invoice;
    payment?: Payment;
    reportData?: any;
    deliveryChallan?: DeliveryChallan;
    stockInRecord?: StockInRecord;
    roughChallan?: RoughChallan;
  }>({
    isOpen: false,
    type: 'invoice',
  });

  // Admin authorization modal state
  const [adminAuthModal, setAdminAuthModal] = useState<{
    isOpen: boolean;
    actionTitle: string;
    actionDetails?: string;
    onSuccess: () => void;
  }>({
    isOpen: false,
    actionTitle: '',
    onSuccess: () => {},
  });

  const requestAdminAction = (
    actionTitle: string,
    onExecute: () => void,
    actionDetails?: string
  ) => {
    if (currentUser.role === 'admin') {
      // Super Admin deletes/executes directly without window.confirm blocking
      onExecute();
    } else {
      setAdminAuthModal({
        isOpen: true,
        actionTitle,
        actionDetails,
        onSuccess: () => {
          setAdminAuthModal((prev) => ({ ...prev, isOpen: false }));
          onExecute();
        },
      });
    }
  };

  // Current system date
  const [currentDateStr, setCurrentDateStr] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentDateStr(
        now.toLocaleDateString('bn-BD', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);

    // Initialize real-time cross-device sync with Firebase Firestore
    FirestoreSyncService.initRealtimeSync({
      onShopUpdate: (newShop) => setShop(newShop),
      onProductsUpdate: (newProds) => setProducts(newProds),
      onCustomersUpdate: (newCusts) => setCustomers(newCusts),
      onInvoicesUpdate: (newInvs) => setInvoices(newInvs),
      onPaymentsUpdate: (newPays) => setPayments(newPays),
      onTxnsUpdate: (newTxns) => setTxns(newTxns),
      onDealersUpdate: (newDealers) => setDealers(newDealers),
      onUsersUpdate: (newUsers) => {
        setUsers(newUsers);
        if (StorageService.isUserLoggedIn()) {
          const current = StorageService.getCurrentUser();
          const matched = newUsers.find((u) => u.id === current.id);
          if (matched) {
            StorageService.setCurrentUser(matched);
            setCurrentUser(matched);
          } else {
            StorageService.setAuthSession(false);
            setIsAuthenticated(false);
          }
        }
      },
      onStockInUpdate: () => refreshAllData(),
      onDeliveriesUpdate: () => refreshAllData(),
      onCategoriesUpdate: () => refreshAllData(),
      onVendorsUpdate: () => refreshAllData(),
      onPaymentMethodsUpdate: (methods) => setPaymentMethods(methods),
      onStaffPermsUpdate: (perms) => setStaffPermissions(perms),
      onNoticeUpdate: (newNotice) => setNotice(newNotice),
      onContactsUpdate: (newContacts) => setContactsInfo(newContacts),
      onSmsLogsUpdate: (newLogs) => setSmsLogs(newLogs),
      onSmsSettingsUpdate: (newSettings) => setSmsSettings(newSettings),
      onAccountsUpdate: (newAccounts) => setAccounts(newAccounts),
      onAccountMovementsUpdate: (newMovements) => setAccountMovements(newMovements),
      onRoughChallansUpdate: (newRoughs) => setRoughChallans(newRoughs),
    });

    return () => clearInterval(interval);
  }, []);

  const refreshAllData = () => {
    setShop(StorageService.getShop());
    setProducts(StorageService.getProducts());
    setCustomers(StorageService.getCustomers());
    setInvoices(StorageService.getInvoices());
    setPayments(StorageService.getPayments());
    setTxns(StorageService.getTxns());
    setUsers(StorageService.getUsers());
    setDealers(StorageService.getDealers());
    setPaymentMethods(StorageService.getPaymentMethods());
    setNotice(StorageService.getNotice());
    setContactsInfo(StorageService.getContactsInfo());
    setSmsLogs(StorageService.getSmsLogs());
    setSmsSettings(StorageService.getSmsSettings());
    setAccounts(StorageService.getAccounts());
    setAccountMovements(StorageService.getAccountMovements());
    setRoughChallans(StorageService.getRoughChallans());
    if (StorageService.isUserLoggedIn()) {
      setCurrentUser(StorageService.getCurrentUser());
    }
    setStaffPermissions(StorageService.getStaffPermissions());
  };

  // Handlers for Order / Invoices
  const handleSaveInvoice = (inv: Invoice, printKind: 'none' | 'invoice' | 'challan') => {
    const currentInvoices = StorageService.getInvoices();
    const existingIdx = currentInvoices.findIndex((i) => i.no === inv.no);
    let updated: Invoice[];
    if (existingIdx >= 0) {
      updated = [...currentInvoices];
      updated[existingIdx] = inv;
    } else {
      updated = [inv, ...currentInvoices];
    }
    setInvoices(updated);
    StorageService.saveInvoices(updated);
    FirestoreSyncService.syncSaveInvoice(inv).catch(console.error);

    // Refresh customers in state in case new customer was added and sync to Firestore
    const prevCustomers = customers;
    const latestCustomers = StorageService.getCustomers();
    setCustomers(latestCustomers);
    const createdCust = latestCustomers.find((c) => c.id === inv.custId);
    if (createdCust && !prevCustomers.some((c) => c.id === createdCust.id)) {
      FirestoreSyncService.syncSaveCustomer(createdCust).catch(console.error);
    }

    if (printKind === 'invoice') {
      setPrintModal({
        isOpen: true,
        type: 'invoice',
        invoice: inv,
      });
    } else if (printKind === 'challan') {
      setPrintModal({
        isOpen: true,
        type: 'challan',
        invoice: inv,
      });
    }
  };

  const handleDeleteInvoice = (no: number) => {
    const updated = StorageService.getInvoices().filter((i) => i.no !== no);
    setInvoices(updated);
    StorageService.saveInvoices(updated);
    FirestoreSyncService.syncDeleteInvoice(no).catch(console.error);
    FirestoreSyncService.syncDeleteDeliveryChallansByInvoice(no).catch(console.error);
  };

  const handleDeleteDeliveryChallan = (challanId: number) => {
    FirestoreSyncService.syncDeleteDeliveryChallan(challanId).catch(console.error);
    refreshAllData();
  };

  const handleUpdateInvoiceDeal = (invoiceNo: number, _newDeal: string) => {
    const latestInvs = StorageService.getInvoices();
    setInvoices(latestInvs);
    setDealers(StorageService.getDealers());
    const inv = latestInvs.find((i) => i.no === invoiceNo);
    if (inv) {
      FirestoreSyncService.syncSaveInvoice(inv).catch(console.error);
    }
  };

  // Handlers for Customer
  const handleSaveCustomer = (cust: Customer) => {
    const currentCustomers = StorageService.getCustomers();
    const existingIdx = currentCustomers.findIndex((c) => c.id === cust.id);
    let updated: Customer[];
    if (existingIdx >= 0) {
      updated = [...currentCustomers];
      updated[existingIdx] = cust;
    } else {
      updated = [...currentCustomers, cust];
    }
    setCustomers(updated);
    StorageService.saveCustomers(updated);
    FirestoreSyncService.syncSaveCustomer(cust).catch(console.error);
  };

  const handleDeleteCustomer = (id: number) => {
    const updated = StorageService.getCustomers().filter((c) => c.id !== id);
    setCustomers(updated);
    StorageService.saveCustomers(updated);
    FirestoreSyncService.syncDeleteCustomer(id).catch(console.error);
  };

  // Handlers for Products
  const handleSaveProduct = (prod: Product) => {
    const currentProducts = StorageService.getProducts();
    const existingIdx = currentProducts.findIndex((p) => p.id === prod.id);
    let updated: Product[];
    if (existingIdx >= 0) {
      updated = [...currentProducts];
      updated[existingIdx] = prod;
    } else {
      updated = [...currentProducts, prod];
    }
    setProducts(updated);
    StorageService.saveProducts(updated);
    FirestoreSyncService.syncSaveProduct(prod).catch(console.error);
  };

  const handleDeleteProduct = (id: number) => {
    const updated = StorageService.getProducts().filter((p) => p.id !== id);
    setProducts(updated);
    StorageService.saveProducts(updated);
    FirestoreSyncService.syncDeleteProduct(id).catch(console.error);
  };

  // Handlers for Payments
  const handleSavePayment = (payment: Payment, print: boolean) => {
    const currentPayments = StorageService.getPayments();
    const existingIdx = currentPayments.findIndex((p) => p.id === payment.id);
    let updated: Payment[];
    if (existingIdx >= 0) {
      updated = [...currentPayments];
      updated[existingIdx] = payment;
    } else {
      updated = [payment, ...currentPayments];
    }
    setPayments(updated);
    StorageService.savePayments(updated);
    FirestoreSyncService.syncSavePayment(payment).catch(console.error);

    if (print) {
      setPrintModal({
        isOpen: true,
        type: 'receipt',
        payment,
      });
    }
  };

  const handleDeletePayment = (id: number) => {
    const updated = StorageService.getPayments().filter((p) => p.id !== id);
    setPayments(updated);
    StorageService.savePayments(updated);
    FirestoreSyncService.syncDeletePayment(id).catch(console.error);
  };

  // Handlers for Txns
  const handleSaveTxn = (t: Txn) => {
    const currentTxns = StorageService.getTxns();
    const existingIdx = currentTxns.findIndex((x) => x.id === t.id);
    let updated: Txn[];
    if (existingIdx >= 0) {
      updated = [...currentTxns];
      updated[existingIdx] = t;
    } else {
      updated = [t, ...currentTxns];
    }
    setTxns(updated);
    StorageService.saveTxns(updated);
    FirestoreSyncService.syncSaveTxn(t).catch(console.error);
  };

  const handleDeleteTxn = (id: number) => {
    const updated = StorageService.getTxns().filter((t) => t.id !== id);
    setTxns(updated);
    StorageService.saveTxns(updated);
    FirestoreSyncService.syncDeleteTxn(id).catch(console.error);
  };

  // Shop Config
  const handleSaveShop = (updatedShop: ShopConfig) => {
    setShop(updatedShop);
    StorageService.saveShop(updatedShop);
    FirestoreSyncService.syncShop(updatedShop).catch(console.error);
  };

  // Account Manager handlers
  const handleSaveAccount = (account: AccountItem) => {
    const current = StorageService.getAccounts();
    const idx = current.findIndex((a) => a.id === account.id);
    const updated = idx >= 0 ? current.map((a) => (a.id === account.id ? account : a)) : [...current, account];
    const merged = StorageService.mergeWithDefaultAccounts(updated);
    setAccounts(merged);
    StorageService.saveAccounts(merged);
    FirestoreSyncService.syncSaveAccount(account).catch(console.error);
  };

  const handleDeleteAccount = (id: string) => {
    const target = StorageService.getAccounts().find((a) => a.id === id);
    if (target?.isSystem) return;
    const updated = StorageService.getAccounts().filter((a) => a.id !== id);
    setAccounts(updated);
    StorageService.saveAccounts(updated);
    FirestoreSyncService.syncDeleteAccount(id).catch(console.error);
  };

  const handleSaveAccountMovement = (movement: AccountMovement) => {
    const current = StorageService.getAccountMovements();
    const idx = current.findIndex((m) => m.id === movement.id);
    const updated =
      idx >= 0 ? current.map((m) => (m.id === movement.id ? movement : m)) : [movement, ...current];
    updated.sort((a, b) => b.id - a.id);
    setAccountMovements(updated);
    StorageService.saveAccountMovements(updated);
    FirestoreSyncService.syncSaveAccountMovement(movement).catch(console.error);
  };

  const handleDeleteAccountMovement = (id: number) => {
    const updated = StorageService.getAccountMovements().filter((m) => m.id !== id);
    setAccountMovements(updated);
    StorageService.saveAccountMovements(updated);
    FirestoreSyncService.syncDeleteAccountMovement(id).catch(console.error);
  };

  const handleAddPaymentMethodFromAccount = (methodName: string) => {
    const { updated, added } = StorageService.addPaymentMethod(methodName);
    setPaymentMethods(updated);
    if (added) {
      FirestoreSyncService.syncMetadataLists(undefined, undefined, undefined, updated).catch(console.error);
    }
  };

  // Rough Challan handlers (never touches product stock)
  const handleSaveRoughChallan = (challan: RoughChallan, printAfter?: boolean) => {
    const current = StorageService.getRoughChallans();
    const idx = current.findIndex((c) => c.id === challan.id);
    const updated =
      idx >= 0 ? current.map((c) => (c.id === challan.id ? challan : c)) : [challan, ...current];
    updated.sort((a, b) => b.id - a.id);
    setRoughChallans(updated);
    StorageService.saveRoughChallans(updated);
    FirestoreSyncService.syncSaveRoughChallan(challan).catch(console.error);
    if (printAfter) {
      setPrintModal({
        isOpen: true,
        type: 'rough_challan',
        roughChallan: challan,
      });
    }
  };

  const handleDeleteRoughChallan = (id: number) => {
    const updated = StorageService.getRoughChallans().filter((c) => c.id !== id);
    setRoughChallans(updated);
    StorageService.saveRoughChallans(updated);
    FirestoreSyncService.syncDeleteRoughChallan(id).catch(console.error);
  };

  // If not logged in, show the dedicated separate Login Page
  if (!isAuthenticated) {
    return <LoginPage shop={shop} users={users} onLoginSuccess={handleLoginSuccess} />;
  }

  // Handle Tab Navigation with strict Role & Staff Permission checks
  const handleTabChange = (tab: ActiveTab) => {
    if (currentUser.role !== 'admin') {
      if (tab === 'admin_control' || tab === 'data_backup') {
        setActiveTab('dashboard');
        return;
      }
      if (tab === 'rough_challan' && staffPermissions.canAccessRoughChallan === false) return;
      if (tab === 'stock_inventory' && staffPermissions.canAccessStock === false) return;
      if (tab === 'customer' && staffPermissions.canManageCustomers === false) return;
      if (tab === 'products' && staffPermissions.canManageProducts === false) return;
      if (tab === 'payment' && staffPermissions.canRecordPayment === false) return;
      if (tab === 'account_manager' && staffPermissions.canAccessAccounts === false) return;
      if (tab === 'income_expend' && staffPermissions.canManageExpenses === false) return;
      if (tab === 'sales_report' && staffPermissions.canViewReports === false) return;
      if (tab === 'sms_center' && staffPermissions.canSendSms === false) return;
      if (tab === 'settings' && staffPermissions.canAccessSettings === false) return;
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans select-none antialiased">
      {/* Top Header & WinForms Toolstrip */}
      <HeaderToolbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        shop={shop}
        currentDateStr={currentDateStr}
        canInstallPwa={!!deferredPrompt}
        onTriggerInstallPrompt={triggerInstallPrompt}
        currentUser={currentUser}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
        permissions={staffPermissions}
        notice={notice}
      />

      {/* Main View Area */}
      <main className="flex-1 overflow-auto">
        {activeTab === 'dashboard' && (
          <DashboardView
            invoices={invoices}
            customers={customers}
            products={products}
            payments={payments}
            shop={shop}
            contactsInfo={contactsInfo}
            currentUser={currentUser}
            onOpenLoginModal={() => setIsLoginModalOpen(true)}
            onNavigate={(tab) => handleTabChange(tab)}
            onPrintInvoice={(inv, isChallan) => {
              setPrintModal({
                isOpen: true,
                type: isChallan ? 'challan' : 'invoice',
                invoice: inv,
              });
            }}
            onSelectCustomerForPayment={(cust) => {
              setSelectedPickedCustomer(cust);
            }}
          />
        )}

        {activeTab === 'order' && (
          <OrderView
            products={products}
            customers={customers}
            invoices={invoices}
            dealers={dealers}
            shop={shop}
            currentUser={currentUser}
            permissions={staffPermissions}
            onSaveInvoice={handleSaveInvoice}
            onDeleteInvoice={handleDeleteInvoice}
            onOpenCustomerPicker={() => setIsCustomerPickerOpen(true)}
            selectedCustomerFromPicker={selectedPickedCustomer}
            onClearCustomerPicker={() => setSelectedPickedCustomer(null)}
            onPrintDirectInvoice={(inv, isChallan) => {
              setPrintModal({
                isOpen: true,
                type: isChallan ? 'challan' : 'invoice',
                invoice: inv,
              });
            }}
            onUpdateInvoiceDeal={handleUpdateInvoiceDeal}
            onNavigateToStock={() => setActiveTab('stock_inventory')}
            onRequireAdminAuth={requestAdminAction}
            onOpenSmsComposer={(req) => setSmsComposerState({ isOpen: true, request: req })}
          />
        )}

        {activeTab === 'rough_challan' && (
          <RoughChallanView
            products={products}
            customers={customers}
            roughChallans={roughChallans}
            currentUser={currentUser}
            onSaveRoughChallan={handleSaveRoughChallan}
            onDeleteRoughChallan={handleDeleteRoughChallan}
            onPrintRoughChallan={(ch) =>
              setPrintModal({
                isOpen: true,
                type: 'rough_challan',
                roughChallan: ch,
              })
            }
            onPrintReport={(reportData) =>
              setPrintModal({
                isOpen: true,
                type: 'report',
                reportData,
              })
            }
            onRequireAdminAuth={requestAdminAction}
          />
        )}

        {activeTab === 'stock_inventory' && (
          <StockInventoryView
            products={products}
            invoices={invoices}
            shop={shop}
            currentUser={currentUser}
            permissions={staffPermissions}
            onOpenPrintModal={(payload) => setPrintModal(payload)}
            onStockUpdated={refreshAllData}
            onDeletePendingChallan={handleDeleteInvoice}
            onDeleteDeliveryChallan={handleDeleteDeliveryChallan}
            onRequireAdminAuth={requestAdminAction}
          />
        )}

        {activeTab === 'customer' && (
          <CustomerView
            customers={customers}
            invoices={invoices}
            dealers={dealers}
            currentUser={currentUser}
            onSaveCustomer={handleSaveCustomer}
            onDeleteCustomer={handleDeleteCustomer}
            onRequireAdminAuth={requestAdminAction}
          />
        )}

        {activeTab === 'products' && (
          <ProductView
            products={products}
            currentUser={currentUser}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onProductsReload={refreshAllData}
            onRequireAdminAuth={requestAdminAction}
          />
        )}

        {activeTab === 'payment' && (
          <PayReceiptView
            customers={customers}
            payments={payments}
            paymentMethods={paymentMethods}
            onPaymentMethodsChanged={(methods) => setPaymentMethods(methods)}
            currentUser={currentUser}
            onSavePayment={handleSavePayment}
            onDeletePayment={handleDeletePayment}
            onReprintPayment={(p) => {
              setPrintModal({
                isOpen: true,
                type: 'receipt',
                payment: p,
              });
            }}
            onOpenCustomerPicker={() => setIsCustomerPickerOpen(true)}
            selectedCustomerFromPicker={selectedPickedCustomer}
            onClearCustomerPicker={() => setSelectedPickedCustomer(null)}
            onRequireAdminAuth={requestAdminAction}
            permissions={staffPermissions}
            onOpenSmsComposer={(req) => setSmsComposerState({ isOpen: true, request: req })}
          />
        )}

        {activeTab === 'due_list' && (
          <DueListView
            customers={customers}
            invoices={invoices}
            payments={payments}
            currentUser={currentUser}
            permissions={staffPermissions}
            onSelectCustomerForPayment={(cust) => {
              setSelectedPickedCustomer(cust);
            }}
            onNavigateToPayment={() => setActiveTab('payment')}
            onOpenSmsComposer={(req) => setSmsComposerState({ isOpen: true, request: req })}
          />
        )}

        {activeTab === 'account_manager' && (
          <AccountManagerView
            accounts={accounts}
            movements={accountMovements}
            invoices={invoices}
            payments={payments}
            txns={txns}
            paymentMethods={paymentMethods}
            currentUser={currentUser}
            onSaveAccount={handleSaveAccount}
            onDeleteAccount={handleDeleteAccount}
            onSaveMovement={handleSaveAccountMovement}
            onDeleteMovement={handleDeleteAccountMovement}
            onDeleteTxn={handleDeleteTxn}
            onAddPaymentMethod={handleAddPaymentMethodFromAccount}
            onPrintReport={(reportData) =>
              setPrintModal({
                isOpen: true,
                type: 'report',
                reportData,
              })
            }
            onRequireAdminAuth={requestAdminAction}
          />
        )}

        {activeTab === 'income_expend' && (
          <IncomeExpenseView
            txns={txns}
            accounts={accounts}
            currentUser={currentUser}
            onSaveTxn={handleSaveTxn}
            onDeleteTxn={handleDeleteTxn}
            onRequireAdminAuth={requestAdminAction}
          />
        )}

        {activeTab === 'sales_report' && (
          <SalesReportView
            invoices={invoices}
            payments={payments}
            products={products}
            customers={customers}
            txns={txns}
            shop={shop}
            onOpenPrintModal={(reportData) => {
              setPrintModal({
                isOpen: true,
                type: 'report',
                reportData,
              });
            }}
          />
        )}

        {activeTab === 'sms_center' && (
          <SmsCenterView
            customers={customers}
            smsLogs={smsLogs}
            smsSettings={smsSettings}
            shop={shop}
            currentUser={currentUser}
            permissions={staffPermissions}
            onOpenSmsComposer={(req) => setSmsComposerState({ isOpen: true, request: req })}
            onSaveCustomer={handleSaveCustomer}
            onUpdateSmsSettings={(updated) => {
              setSmsSettings(updated);
              StorageService.saveSmsSettings(updated);
              FirestoreSyncService.syncSmsSettings(updated).catch(console.error);
            }}
            onDeleteSmsLog={(id) => {
              const updated = StorageService.getSmsLogs().filter((l) => l.id !== id);
              setSmsLogs(updated);
              StorageService.saveSmsLogs(updated);
              FirestoreSyncService.syncDeleteSmsLog(id).catch(console.error);
            }}
          />
        )}

        {activeTab === 'admin_control' && currentUser.role === 'admin' && (
          <AdminControlView
            currentUser={currentUser}
            invoices={invoices}
            customers={customers}
            users={users}
            dealers={dealers}
            products={products}
            payments={payments}
            txns={txns}
            staffPermissions={staffPermissions}
            notice={notice}
            onUpdateNotice={(updatedNotice) => {
              setNotice(updatedNotice);
              FirestoreSyncService.syncNotice(updatedNotice).catch(console.error);
            }}
            contactsInfo={contactsInfo}
            onUpdateContacts={(updatedContacts) => {
              setContactsInfo(updatedContacts);
              FirestoreSyncService.syncContactsInfo(updatedContacts).catch(console.error);
            }}
            shop={shop}
            smsSettings={smsSettings}
            onUpdateSmsSettings={(updated) => {
              setSmsSettings(updated);
              StorageService.saveSmsSettings(updated);
              FirestoreSyncService.syncSmsSettings(updated).catch(console.error);
            }}
            onOpenSmsCenter={() => setActiveTab('sms_center')}
            onDeletePendingChallan={handleDeleteInvoice}
            onDeleteDeliveryChallan={handleDeleteDeliveryChallan}
            onDataChanged={refreshAllData}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView shop={shop} onSaveShop={handleSaveShop} />
        )}

        {activeTab === 'data_backup' && currentUser.role === 'admin' && (
          <DataBackupView
            products={products}
            customers={customers}
            invoices={invoices}
            payments={payments}
            txns={txns}
            shop={shop}
            currentUser={currentUser}
            onRequireAdminAuth={requestAdminAction}
            onDataReload={refreshAllData}
          />
        )}

        {activeTab === 'desktop_app' && (
          <DesktopAppHub
            onTriggerInstallPrompt={triggerInstallPrompt}
            canInstallPwa={!!deferredPrompt}
            isInstalled={isPwaInstalled}
          />
        )}

        {activeTab === 'vb_code' && <VbCodeModal />}
      </main>

      {/* Customer Picker Modal when clicking "..." */}
      {isCustomerPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-slate-300">
            <CustomerView
              customers={customers}
              invoices={invoices}
              dealers={dealers}
              currentUser={currentUser}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onRequireAdminAuth={requestAdminAction}
              isPickMode={true}
              onPickCustomer={(cust) => {
                setSelectedPickedCustomer(cust);
                setIsCustomerPickerOpen(false);
              }}
              onClosePickModal={() => setIsCustomerPickerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Universal Login & User Switch Modal */}
      {isLoginModalOpen && (
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          currentUser={currentUser}
          users={users}
          onLoginSuccess={(u) => {
            setCurrentUser(u);
            refreshAllData();
            const latestPerms = StorageService.getStaffPermissions();
            if (u.role !== 'admin') {
              if (
                activeTab === 'admin_control' ||
                activeTab === 'data_backup' ||
                (activeTab === 'rough_challan' && latestPerms.canAccessRoughChallan === false) ||
                (activeTab === 'stock_inventory' && latestPerms.canAccessStock === false) ||
                (activeTab === 'customer' && latestPerms.canManageCustomers === false) ||
                (activeTab === 'products' && latestPerms.canManageProducts === false) ||
                (activeTab === 'payment' && latestPerms.canRecordPayment === false) ||
                (activeTab === 'account_manager' && latestPerms.canAccessAccounts === false) ||
                (activeTab === 'income_expend' && latestPerms.canManageExpenses === false) ||
                (activeTab === 'sales_report' && latestPerms.canViewReports === false) ||
                (activeTab === 'sms_center' && latestPerms.canSendSms === false) ||
                (activeTab === 'settings' && latestPerms.canAccessSettings === false)
              ) {
                setActiveTab('dashboard');
              }
            }
          }}
        />
      )}

      {/* Admin Authorization Security Modal */}
      {adminAuthModal.isOpen && (
        <AdminAuthModal
          isOpen={adminAuthModal.isOpen}
          actionTitle={adminAuthModal.actionTitle}
          actionDetails={adminAuthModal.actionDetails}
          onSuccess={adminAuthModal.onSuccess}
          onCancel={() => setAdminAuthModal((prev) => ({ ...prev, isOpen: false }))}
        />
      )}

      {/* Universal Print Modal */}
      {printModal.isOpen && (
        <PrintModal
          type={printModal.type}
          invoice={printModal.invoice}
          payment={printModal.payment}
          reportData={printModal.reportData}
          deliveryChallan={printModal.deliveryChallan}
          stockInRecord={printModal.stockInRecord}
          roughChallan={printModal.roughChallan}
          shop={shop}
          onClose={() => setPrintModal({ isOpen: false, type: 'invoice' })}
        />
      )}

      {/* Universal SMS Composer & Live Preview Modal */}
      {smsComposerState.isOpen && (
        <SmsComposerModal
          isOpen={smsComposerState.isOpen}
          request={smsComposerState.request}
          shop={shop}
          smsLogs={smsLogs}
          smsSettings={smsSettings}
          customers={customers}
          currentUser={currentUser}
          onClose={() => setSmsComposerState({ isOpen: false, request: null })}
          onLogsCreated={() => setSmsLogs(StorageService.getSmsLogs())}
        />
      )}
    </div>
  );
}
