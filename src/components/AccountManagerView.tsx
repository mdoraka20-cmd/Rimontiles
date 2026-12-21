import React, { useMemo, useState } from 'react';
import {
  AccountItem,
  AccountMovement,
  AccountMovementType,
  AccountType,
  AppUser,
  Invoice,
  Payment,
  Txn,
} from '../types';
import { StorageService } from '../services/storage';
import {
  ACCOUNT_TYPE_LABELS,
  buildUnifiedAccountLedger,
  computeAccountBalances,
  UnifiedAccountLedgerRow,
} from '../utils/accountUtils';
import {
  formatMoney,
  getNowLocalTimeStr,
  getTodayLocalDateStr,
  parseNum,
} from '../utils/numberWords';
import {
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownLeft,
  Building2,
  Edit3,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Wallet,
  X,
  Check,
  Smartphone,
  Banknote,
} from 'lucide-react';

interface AccountManagerViewProps {
  accounts: AccountItem[];
  movements: AccountMovement[];
  invoices: Invoice[];
  payments: Payment[];
  txns: Txn[];
  paymentMethods: string[];
  currentUser: AppUser;
  onSaveAccount: (account: AccountItem) => void;
  onDeleteAccount: (id: string) => void;
  onSaveMovement: (movement: AccountMovement) => void;
  onDeleteMovement: (id: number) => void;
  onDeleteTxn?: (id: number) => void;
  onAddPaymentMethod?: (methodName: string) => void;
  onPrintReport: (reportData: {
    title: string;
    period: string;
    info?: string[];
    blocks: Array<{
      caption?: string;
      heads: string[];
      rows: string[][];
      total?: string[];
    }>;
    summary?: Array<[string, string]>;
  }) => void;
  onRequireAdminAuth?: (
    actionTitle: string,
    onExecute: () => void,
    actionDetails?: string
  ) => void;
}

type SubTab = 'transfer' | 'accounts' | 'report';

const getTypeIcon = (type: AccountType) => {
  switch (type) {
    case 'cash':
      return <Banknote className="w-4 h-4 text-emerald-700" />;
    case 'bank':
      return <Building2 className="w-4 h-4 text-sky-700" />;
    case 'mobile_banking':
      return <Smartphone className="w-4 h-4 text-pink-700" />;
    case 'owner':
      return <UserCheck className="w-4 h-4 text-amber-700" />;
    default:
      return <Wallet className="w-4 h-4 text-slate-700" />;
  }
};

export const AccountManagerView: React.FC<AccountManagerViewProps> = ({
  accounts,
  movements,
  invoices,
  payments,
  txns,
  paymentMethods,
  currentUser,
  onSaveAccount,
  onDeleteAccount,
  onSaveMovement,
  onDeleteMovement,
  onDeleteTxn,
  onAddPaymentMethod,
  onPrintReport,
  onRequireAdminAuth,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('transfer');
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  // Compute live account balances across invoices, payments, txns, and movements
  const { summaries, unassignedPaymentsTotal, unassignedMethods } = useMemo(
    () =>
      computeAccountBalances({
        accounts,
        invoices,
        payments,
        txns,
        accountMovements: movements,
      }),
    [accounts, invoices, payments, txns, movements]
  );

  const summaryMap = useMemo(() => {
    const m = new Map<string, (typeof summaries)[number]>();
    summaries.forEach((s) => m.set(s.account.id, s));
    return m;
  }, [summaries]);

  // Totals by bucket
  const totalBalance = useMemo(
    () => summaries.reduce((s, item) => s + item.currentBalance, 0),
    [summaries]
  );
  const cashAndMobileBalance = useMemo(
    () =>
      summaries
        .filter((s) => s.account.type === 'cash' || s.account.type === 'mobile_banking')
        .reduce((sum, s) => sum + s.currentBalance, 0),
    [summaries]
  );
  const bankBalance = useMemo(
    () =>
      summaries
        .filter((s) => s.account.type === 'bank')
        .reduce((sum, s) => sum + s.currentBalance, 0),
    [summaries]
  );
  const ownerAndOtherBalance = useMemo(
    () =>
      summaries
        .filter((s) => s.account.type === 'owner' || s.account.type === 'other')
        .reduce((sum, s) => sum + s.currentBalance, 0),
    [summaries]
  );

  // ================= TRANSFER / DEPOSIT / WITHDRAW STATE =================
  const [movType, setMovType] = useState<AccountMovementType>('transfer');
  const [movDate, setMovDate] = useState<string>(() => getTodayLocalDateStr());
  const [fromAccId, setFromAccId] = useState<string>('acc_cash');
  const [toAccId, setToAccId] = useState<string>('acc_bank');
  const [movAmount, setMovAmount] = useState<string>('');
  const [movRef, setMovRef] = useState<string>('');
  const [movNote, setMovNote] = useState<string>('');
  const [editingMovementId, setEditingMovementId] = useState<number | null>(null);

  // ================= ADD / EDIT ACCOUNT STATE =================
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accName, setAccName] = useState<string>('');
  const [accType, setAccType] = useState<AccountType>('owner');
  const [accHolder, setAccHolder] = useState<string>('');
  const [accNumber, setAccNumber] = useState<string>('');
  const [accLinkedMethod, setAccLinkedMethod] = useState<string>('');
  const [accOpeningBal, setAccOpeningBal] = useState<string>('0');
  const [accNote, setAccNote] = useState<string>('');
  const [alsoAddPaymentMethod, setAlsoAddPaymentMethod] = useState<boolean>(false);

  // ================= LEDGER & REPORT FILTERS =================
  const [filterAccountId, setFilterAccountId] = useState<string>('ALL');
  const [filterSource, setFilterSource] = useState<string>('ALL');
  const [filterFromDate, setFilterFromDate] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  });
  const [filterToDate, setFilterToDate] = useState<string>(() => getTodayLocalDateStr());
  const [ledgerSearch, setLedgerSearch] = useState<string>('');

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMsg({ text, type });
    setTimeout(() => setStatusMsg(null), 4500);
  };

  const resetMovementForm = () => {
    setEditingMovementId(null);
    setMovType('transfer');
    setMovDate(getTodayLocalDateStr());
    setFromAccId(accounts[0]?.id || 'acc_cash');
    setToAccId(accounts[1]?.id || accounts[0]?.id || 'acc_bank');
    setMovAmount('');
    setMovRef('');
    setMovNote('');
  };

  const handleSaveMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseNum(movAmount);
    if (amt <= 0) {
      showToast('সঠিক টাকার পরিমাণ লিখুন (০ এর বেশি হতে হবে)।', 'error');
      return;
    }

    if (movType === 'transfer') {
      if (!fromAccId || !toAccId) {
        showToast('প্রেরক এবং প্রাপক উভয় একাউন্ট নির্বাচন করুন।', 'error');
        return;
      }
      if (fromAccId === toAccId) {
        showToast('একই একাউন্টে ট্রান্সফার করা যাবে না — ভিন্ন একাউন্ট বাছাই করুন।', 'error');
        return;
      }
    } else if (movType === 'deposit' && !toAccId) {
      showToast('যে একাউন্টে টাকা জমা হবে সেটি নির্বাচন করুন।', 'error');
      return;
    } else if (movType === 'withdraw' && !fromAccId) {
      showToast('যে একাউন্ট থেকে টাকা উত্তোলন হবে সেটি নির্বাচন করুন।', 'error');
      return;
    }

    const fromAcc = accounts.find((a) => a.id === fromAccId);
    const toAcc = accounts.find((a) => a.id === toAccId);
    const existingMov = editingMovementId
      ? movements.find((m) => m.id === editingMovementId)
      : undefined;

    const movement: AccountMovement = {
      id: editingMovementId || StorageService.nextAccountMovementId(),
      date: existingMov ? `${movDate} ${existingMov.date.slice(11) || getNowLocalTimeStr()}` : `${movDate} ${getNowLocalTimeStr()}`,
      type: movType,
      fromAccountId: movType === 'transfer' || movType === 'withdraw' ? fromAccId : undefined,
      fromAccountName: movType === 'transfer' || movType === 'withdraw' ? fromAcc?.name || '' : undefined,
      toAccountId: movType === 'transfer' || movType === 'deposit' ? toAccId : undefined,
      toAccountName: movType === 'transfer' || movType === 'deposit' ? toAcc?.name || '' : undefined,
      amount: Math.round(amt * 100) / 100,
      reference: movRef.trim(),
      note: movNote.trim(),
      createdBy: existingMov?.createdBy || currentUser?.name || currentUser?.username || 'User',
      updatedBy: existingMov ? currentUser?.name || currentUser?.username : undefined,
      updatedAt: existingMov ? `${getTodayLocalDateStr()} ${getNowLocalTimeStr()}` : undefined,
    };

    const executeSave = () => {
      onSaveMovement(movement);
      resetMovementForm();
      showToast(
        existingMov
          ? `লেনদেন #${movement.id} সফলভাবে আপডেট করা হয়েছে।`
          : movType === 'transfer'
          ? `৳ ${formatMoney(movement.amount)} সফলভাবে ট্রান্সফার হয়েছে (${fromAcc?.name} → ${toAcc?.name})।`
          : movType === 'deposit'
          ? `৳ ${formatMoney(movement.amount)} সফলভাবে ${toAcc?.name} একাউন্টে জমা হয়েছে।`
          : `৳ ${formatMoney(movement.amount)} সফলভাবে ${fromAcc?.name} থেকে উত্তোলন হয়েছে।`
      );
    };

    // Updating an existing movement requires Admin approval
    if (existingMov && !isAdmin && onRequireAdminAuth) {
      onRequireAdminAuth(
        `একাউন্ট লেনদেন #${existingMov.id} পরিবর্তন`,
        executeSave,
        `পূর্বের পরিমাণ: ৳ ${formatMoney(existingMov.amount)} → নতুন পরিমাণ: ৳ ${formatMoney(movement.amount)}`
      );
    } else {
      executeSave();
    }
  };

  const resetAccountForm = () => {
    setEditingAccId(null);
    setAccName('');
    setAccType('owner');
    setAccHolder('');
    setAccNumber('');
    setAccLinkedMethod('');
    setAccOpeningBal('0');
    setAccNote('');
    setAlsoAddPaymentMethod(false);
  };

  const handleLoadAccountForEdit = (acc: AccountItem) => {
    setActiveSubTab('accounts');
    setEditingAccId(acc.id);
    setAccName(acc.name);
    setAccType(acc.type);
    setAccHolder(acc.holderName || '');
    setAccNumber(acc.accountNumber || '');
    setAccLinkedMethod(acc.linkedMethod || '');
    setAccOpeningBal(String(acc.openingBalance || 0));
    setAccNote(acc.note || '');
    setAlsoAddPaymentMethod(false);
  };

  const handleSaveAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = accName.trim();
    if (!cleanName) {
      showToast('একাউন্টের নাম লিখুন (যেমন: মালিক রিমন ক্যাশ / ইসলামী ব্যাংক)।', 'error');
      return;
    }

    const existingAcc = editingAccId ? accounts.find((a) => a.id === editingAccId) : undefined;
    const duplicateName = accounts.find(
      (a) => a.name.trim().toLowerCase() === cleanName.toLowerCase() && a.id !== editingAccId
    );
    if (duplicateName) {
      showToast(`"${cleanName}" নামে ইতিমধ্যে একটি একাউন্ট আছে।`, 'error');
      return;
    }

    const nowStr = `${getTodayLocalDateStr()} ${getNowLocalTimeStr()}`;
    const newAcc: AccountItem = {
      id: existingAcc ? existingAcc.id : `acc_custom_${Date.now()}`,
      name: cleanName,
      type: existingAcc?.isSystem ? existingAcc.type : accType,
      holderName: accHolder.trim(),
      accountNumber: accNumber.trim(),
      linkedMethod: existingAcc?.isSystem ? existingAcc.linkedMethod : accLinkedMethod.trim(),
      openingBalance: Math.round(parseNum(accOpeningBal) * 100) / 100,
      note: accNote.trim(),
      isSystem: existingAcc?.isSystem || false,
      createdAt: existingAcc?.createdAt || nowStr,
      updatedAt: nowStr,
    };

    const executeSave = () => {
      onSaveAccount(newAcc);
      if (!existingAcc && alsoAddPaymentMethod && newAcc.linkedMethod && onAddPaymentMethod) {
        onAddPaymentMethod(newAcc.linkedMethod);
      }
      resetAccountForm();
      showToast(
        existingAcc
          ? `একাউন্ট "${newAcc.name}" আপডেট করা হয়েছে।`
          : `নতুন একাউন্ট "${newAcc.name}" সফলভাবে যুক্ত হয়েছে!`
      );
    };

    const isMajorChange =
      Boolean(existingAcc) || Math.abs(newAcc.openingBalance) > 0;
    if (isMajorChange && !isAdmin && onRequireAdminAuth) {
      onRequireAdminAuth(
        existingAcc ? `একাউন্ট "${existingAcc.name}" পরিবর্তন` : `নতুন একাউন্ট "${newAcc.name}" (ওপেনিং ব্যালেন্সসহ) তৈরি`,
        executeSave,
        `ওপেনিং ব্যালেন্স: ৳ ${formatMoney(newAcc.openingBalance)} | হোল্ডার: ${newAcc.holderName || '—'}`
      );
    } else {
      executeSave();
    }
  };

  const handleRequestDeleteAccount = (acc: AccountItem) => {
    if (acc.isSystem) {
      showToast('মূল সিস্টেম একাউন্ট (Cash, Bank, bKash) ডিলিট করা যাবে না।', 'error');
      return;
    }
    const bal = summaryMap.get(acc.id)?.currentBalance || 0;
    const exec = () => {
      onDeleteAccount(acc.id);
      if (editingAccId === acc.id) resetAccountForm();
      showToast(`একাউন্ট "${acc.name}" ডিলিট করা হয়েছে।`);
    };
    if (onRequireAdminAuth) {
      onRequireAdminAuth(
        `একাউন্ট "${acc.name}" ডিলিট করা`,
        exec,
        `বর্তমান ব্যালেন্স: ৳ ${formatMoney(bal)} | হোল্ডার: ${acc.holderName || '—'}`
      );
    } else {
      exec();
    }
  };

  const handleRequestEditMovement = (m: AccountMovement) => {
    const exec = () => {
      setActiveSubTab('transfer');
      setEditingMovementId(m.id);
      setMovType(m.type);
      setMovDate((m.date || '').slice(0, 10) || getTodayLocalDateStr());
      if (m.fromAccountId) setFromAccId(m.fromAccountId);
      if (m.toAccountId) setToAccId(m.toAccountId);
      setMovAmount(String(m.amount));
      setMovRef(m.reference || '');
      setMovNote(m.note || '');
    };
    if (!isAdmin && onRequireAdminAuth) {
      onRequireAdminAuth(
        `ট্রান্সফার/লেনদেন #${m.id} এডিট`,
        exec,
        `পরিমাণ: ৳ ${formatMoney(m.amount)} | তারিখ: ${m.date}`
      );
    } else {
      exec();
    }
  };

  const handleRequestDeleteMovement = (m: AccountMovement) => {
    const exec = () => {
      onDeleteMovement(m.id);
      if (editingMovementId === m.id) resetMovementForm();
      showToast(`লেনদেন #${m.id} মুছে ফেলা হয়েছে।`);
    };
    if (onRequireAdminAuth) {
      onRequireAdminAuth(
        `একাউন্ট লেনদেন #${m.id} মুছে ফেলা`,
        exec,
        `ধরন: ${m.type.toUpperCase()} | পরিমাণ: ৳ ${formatMoney(m.amount)} | তারিখ: ${m.date}`
      );
    } else {
      exec();
    }
  };

  const handleQuickCreateUnmatchedAccount = (methodName: string) => {
    const nowStr = `${getTodayLocalDateStr()} ${getNowLocalTimeStr()}`;
    const newAcc: AccountItem = {
      id: `acc_method_${Date.now()}`,
      name: `${methodName} একাউন্ট`,
      type: 'other',
      holderName: methodName,
      accountNumber: '',
      linkedMethod: methodName,
      openingBalance: 0,
      note: `"${methodName}" পেমেন্ট মেথডের সাথে সংযুক্ত একাউন্ট`,
      isSystem: false,
      createdAt: nowStr,
    };
    onSaveAccount(newAcc);
    showToast(`"${methodName}" মেথডের জন্য নতুন একাউন্ট তৈরি ও সংযুক্ত করা হয়েছে।`);
  };

  // Unified ledger rows
  const unifiedRows = useMemo(
    () =>
      buildUnifiedAccountLedger({
        accounts,
        invoices,
        payments,
        txns,
        accountMovements: movements,
      }),
    [accounts, invoices, payments, txns, movements]
  );

  const filteredLedgerRows = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (filterAccountId !== 'ALL' && row.accountId !== filterAccountId) return false;
      if (filterSource === 'MOVEMENTS') {
        if (!['transfer_in', 'transfer_out', 'deposit', 'withdraw'].includes(row.sourceType)) {
          return false;
        }
      } else if (filterSource === 'SALES_RECEIPTS') {
        if (!['invoice_sale', 'payment_receipt'].includes(row.sourceType)) return false;
      } else if (filterSource === 'TXNS') {
        if (!['txn_income', 'txn_expense'].includes(row.sourceType)) return false;
      }

      if (filterFromDate && row.dateOnly < filterFromDate) return false;
      if (filterToDate && row.dateOnly > filterToDate) return false;

      if (q) {
        const hay = `${row.accountName} ${row.description} ${row.reference} ${row.actor}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedRows, filterAccountId, filterSource, filterFromDate, filterToDate, ledgerSearch]);

  const filteredInflowTotal = useMemo(
    () =>
      filteredLedgerRows
        .filter((r) => r.direction === 'in')
        .reduce((s, r) => s + r.amount, 0),
    [filteredLedgerRows]
  );

  const filteredOutflowTotal = useMemo(
    () =>
      filteredLedgerRows
        .filter((r) => r.direction === 'out')
        .reduce((s, r) => s + r.amount, 0),
    [filteredLedgerRows]
  );

  const handlePrintAccountReport = () => {
    const accountLabel =
      filterAccountId === 'ALL'
        ? 'সকল একাউন্ট (All Accounts)'
        : accounts.find((a) => a.id === filterAccountId)?.name || filterAccountId;

    onPrintReport({
      title: 'ACCOUNT MANAGER & FUND REPORT (একাউন্টস ও লেনদেন রিপোর্ট)',
      period: `সময়কাল: ${filterFromDate || 'শুরু'} থেকে ${filterToDate || 'আজ'}`,
      info: [
        `একাউন্ট ফিল্টার: ${accountLabel}`,
        `প্রস্তুতকারী: ${currentUser?.name || currentUser?.username || 'Admin'}`,
      ],
      blocks: [
        {
          caption: 'সকল একাউন্টের বর্তমান স্থিতি (Live Account Balances — কার কাছে কত টাকা)',
          heads: [
            'ক্রমিক',
            'একাউন্টের নাম',
            'ধরন',
            'হোল্ডার / মালিক',
            'শুরু ব্যালেন্স',
            'মোট জমা (+)',
            'মোট ব্যয়/প্রেরণ (-)',
            'বর্তমান স্থিতি (৳)',
          ],
          rows: summaries.map((s, idx) => [
            String(idx + 1),
            s.account.name,
            ACCOUNT_TYPE_LABELS[s.account.type] || s.account.type,
            s.account.holderName || '—',
            `৳ ${formatMoney(s.openingBalance)}`,
            `৳ ${formatMoney(s.totalInflow)}`,
            `৳ ${formatMoney(s.totalOutflow)}`,
            `৳ ${formatMoney(s.currentBalance)}`,
          ]),
          total: [
            '',
            'সর্বমোট সব একাউন্ট',
            `${summaries.length} টি`,
            '',
            `৳ ${formatMoney(summaries.reduce((sum, s) => sum + s.openingBalance, 0))}`,
            `৳ ${formatMoney(summaries.reduce((sum, s) => sum + s.totalInflow, 0))}`,
            `৳ ${formatMoney(summaries.reduce((sum, s) => sum + s.totalOutflow, 0))}`,
            `৳ ${formatMoney(totalBalance)}`,
          ],
        },
        {
          caption: `ফিল্টারকৃত লেনদেন ও ট্রান্সফার বিবরণী (${filteredLedgerRows.length} টি এন্ট্রি)`,
          heads: ['তারিখ', 'একাউন্ট', 'রেফারেন্স', 'বিবরণ', 'জমা (+৳)', 'খরচ/প্রেরণ (-৳)'],
          rows: filteredLedgerRows.slice(0, 250).map((r) => [
            r.date?.slice(0, 16) || r.dateOnly,
            r.accountName,
            r.reference,
            r.description,
            r.direction === 'in' ? `৳ ${formatMoney(r.amount)}` : '—',
            r.direction === 'out' ? `৳ ${formatMoney(r.amount)}` : '—',
          ]),
          total: [
            '',
            '',
            '',
            'ফিল্টারকৃত মোট =',
            `৳ ${formatMoney(filteredInflowTotal)}`,
            `৳ ${formatMoney(filteredOutflowTotal)}`,
          ],
        },
      ],
      summary: [
        ['মোট তহবিল (সব একাউন্ট)', `৳ ${formatMoney(totalBalance)}`],
        ['ক্যাশ ও মোবাইল ব্যাংকিং', `৳ ${formatMoney(cashAndMobileBalance)}`],
        ['ব্যাংক স্থিতি', `৳ ${formatMoney(bankBalance)}`],
        ['মালিক ও অন্যান্য একাউন্ট', `৳ ${formatMoney(ownerAndOtherBalance)}`],
      ],
    });
  };

  const selectedFromSummary = summaryMap.get(fromAccId);
  const selectedToSummary = summaryMap.get(toAccId);

  const renderLedgerSourceBadge = (row: UnifiedAccountLedgerRow) => {
    switch (row.sourceType) {
      case 'transfer_in':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <ArrowDownLeft className="w-3 h-3" /> ট্রান্সফার প্রাপ্তি
          </span>
        );
      case 'transfer_out':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <ArrowUpRight className="w-3 h-3" /> ট্রান্সফার প্রেরণ
          </span>
        );
      case 'deposit':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
            সরাসরি জমা
          </span>
        );
      case 'withdraw':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
            উত্তোলন
          </span>
        );
      case 'invoice_sale':
        return (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            বিক্রয় মেমো
          </span>
        );
      case 'payment_receipt':
        return (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
            পে রিসিট
          </span>
        );
      case 'txn_income':
        return (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            বিবিধ আয়
          </span>
        );
      case 'txn_expense':
        return (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            খরচ
          </span>
        );
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 text-xs">
      {/* Header & Top Action */}
      <div className="bg-white border border-slate-300 rounded-lg p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              একাউন্ট ম্যানেজার ও ফান্ড ট্রান্সফার (Account Manager)
            </h2>
            <p className="text-[11px] text-slate-600">
              ক্যাশ, ব্যাংক, বিকাশ এবং মালিক/পার্টনার একাউন্টের লাইভ হিসাব, ট্রান্সফার ও রিপোর্ট
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAdmin && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
              <Lock className="w-3.5 h-3.5" />
              লেনদেন ডিলিট বা বড় পরিবর্তন এডমিন দ্বারা অনুমোদিত হবে
            </span>
          )}
          <button
            type="button"
            onClick={handlePrintAccountReport}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold cursor-pointer transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            রিপোর্ট প্রিন্ট করুন
          </button>
        </div>
      </div>

      {/* Status Toast */}
      {statusMsg && (
        <div
          className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
            statusMsg.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-800'
              : 'bg-emerald-50 border-emerald-300 text-emerald-800'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">সর্বমোট তহবিল (All Accounts)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            ৳ {formatMoney(totalBalance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{accounts.length} টি সক্রিয় একাউন্ট</div>
        </div>

        <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">ক্যাশ + মোবাইল ব্যাংকিং</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
            ৳ {formatMoney(cashAndMobileBalance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">নগদ ক্যাশ, বিকাশ/নগদ</div>
        </div>

        <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">ব্যাংক স্থিতি (Banks)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-sky-800 mt-1">
            ৳ {formatMoney(bankBalance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">ব্যাংক একাউন্টসমূহ</div>
        </div>

        <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500">মালিক / অন্যান্য একাউন্ট</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-800 mt-1">
            ৳ {formatMoney(ownerAndOtherBalance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">কার কাছে কত টাকা আছে</div>
        </div>
      </div>

      {/* Unassigned Custom Payment Methods Alert (if any) */}
      {unassignedPaymentsTotal > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-amber-900">
            <span className="font-bold">সতর্কতা:</span> পে রিসিটে ব্যবহৃত কিছু কাস্টম মাধ্যম এখনো কোনো একাউন্টের সাথে সংযুক্ত নয় (মোট{' '}
            <strong className="font-mono">৳ {formatMoney(unassignedPaymentsTotal)}</strong>):
            <span className="ml-1.5 font-mono font-semibold">
              {Object.entries(unassignedMethods)
                .map(([m, amt]) => `${m}: ৳${formatMoney(amt)}`)
                .join(', ')}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(unassignedMethods).map((mName) => (
              <button
                key={mName}
                type="button"
                onClick={() => handleQuickCreateUnmatchedAccount(mName)}
                className="px-2.5 py-1 bg-amber-700 hover:bg-amber-600 text-white rounded font-bold cursor-pointer text-[11px]"
              >
                + "{mName}" একাউন্ট তৈরি করুন
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Account Balance Cards Grid ("কার কাছে কত টাকা আছে") */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-sm">
            একাউন্টভিত্তিক বর্তমান ব্যালেন্স (কার কাছে কত টাকা আছে)
          </h3>
          <button
            type="button"
            onClick={() => {
              resetAccountForm();
              setActiveSubTab('accounts');
            }}
            className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            নতুন একাউন্ট যোগ করুন
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {summaries.map((s) => {
            const acc = s.account;
            const isNegative = s.currentBalance < 0;
            return (
              <div
                key={acc.id}
                className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="p-1.5 rounded bg-slate-100 border border-slate-200 shrink-0 mt-0.5">
                      {getTypeIcon(acc.type)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm truncate">{acc.name}</div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {acc.holderName || ACCOUNT_TYPE_LABELS[acc.type]}
                        {acc.accountNumber ? ` • ${acc.accountNumber}` : ''}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold">
                          {ACCOUNT_TYPE_LABELS[acc.type]}
                        </span>
                        {acc.linkedMethod && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-semibold">
                            মেথড: {acc.linkedMethod}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadAccountForEdit(acc)}
                      title="একাউন্ট / ওপেনিং ব্যালেন্স এডিট করুন"
                      className="p-1 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {!acc.isSystem && (
                      <button
                        type="button"
                        onClick={() => handleRequestDeleteAccount(acc)}
                        title="একাউন্ট ডিলিট করুন (Admin অনুমোদন প্রয়োজন)"
                        className="p-1 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">বর্তমান ব্যালেন্স:</span>
                  <span
                    className={`text-lg font-bold font-mono tabular-nums ${
                      isNegative ? 'text-rose-700' : 'text-emerald-800'
                    }`}
                  >
                    ৳ {formatMoney(s.currentBalance)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 text-[10px] text-slate-600 font-mono">
                  <div>
                    <span className="block font-sans text-slate-400">শুরু / জমা (+)</span>
                    <span className="font-semibold text-emerald-700">
                      ৳ {formatMoney(s.openingBalance + s.invoiceSalesIn + s.paymentReceiptsIn + s.otherIncomeIn + s.depositIn)}
                    </span>
                  </div>
                  <div>
                    <span className="block font-sans text-slate-400">ট্রান্সফার (In/Out)</span>
                    <span className="font-semibold text-slate-700">
                      +{formatMoney(s.transferIn)} / -{formatMoney(s.transferOut)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block font-sans text-slate-400">ব্যয়/উত্তোলন (-)</span>
                    <span className="font-semibold text-rose-700">
                      ৳ {formatMoney(s.expenseOut + s.withdrawOut)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSubTab('transfer');
                      setMovType('transfer');
                      setFromAccId(acc.id);
                    }}
                    className="flex-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-semibold cursor-pointer text-[11px]"
                  >
                    ট্রান্সফার করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSubTab('report');
                      setFilterAccountId(acc.id);
                    }}
                    className="flex-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded font-semibold cursor-pointer text-[11px]"
                  >
                    লেজার দেখুন
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="bg-white border border-slate-300 rounded-lg overflow-hidden shadow-2xs">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50 px-3 pt-2 gap-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('transfer')}
            className={`px-4 py-2 rounded-t font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 border-b-2 transition whitespace-nowrap ${
              activeSubTab === 'transfer'
                ? 'bg-white text-emerald-800 border-emerald-700'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            ফান্ড ট্রান্সফার ও জমা/উত্তোলন
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('accounts')}
            className={`px-4 py-2 rounded-t font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 border-b-2 transition whitespace-nowrap ${
              activeSubTab === 'accounts'
                ? 'bg-white text-emerald-800 border-emerald-700'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            {editingAccId ? 'একাউন্ট এডিট' : 'নতুন একাউন্ট তৈরি'}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('report')}
            className={`px-4 py-2 rounded-t font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 border-b-2 transition whitespace-nowrap ${
              activeSubTab === 'report'
                ? 'bg-white text-emerald-800 border-emerald-700'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            একাউন্ট রিপোর্ট ও লেনদেন হিস্ট্রি ({unifiedRows.length})
          </button>
        </div>

        {/* SUB-TAB 1: FUND TRANSFER / DEPOSIT / WITHDRAW */}
        {activeSubTab === 'transfer' && (
          <form onSubmit={handleSaveMovementSubmit} className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <h4 className="font-bold text-sm text-slate-900">
                  {editingMovementId
                    ? `লেনদেন #${editingMovementId} সংশোধন (Edit Transaction)`
                    : 'নতুন ফান্ড ট্রান্সফার / জমা / উত্তোলন'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  এক একাউন্ট থেকে অন্য একাউন্টে টাকা স্থানান্তর করুন (যেমন: ক্যাশ → মালিক, বিকাশ → ব্যাংক)
                </p>
              </div>
              {editingMovementId && (
                <button
                  type="button"
                  onClick={resetMovementForm}
                  className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer"
                >
                  এডিট বাতিল করুন
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">লেনদেনের ধরন (Type) :</label>
                <select
                  value={movType}
                  onChange={(e) => setMovType(e.target.value as AccountMovementType)}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-900"
                >
                  <option value="transfer">একাউন্ট টু একাউন্ট ট্রান্সফার (Transfer)</option>
                  <option value="deposit">সরাসরি মূলধন / টাকা জমা (Deposit)</option>
                  <option value="withdraw">মালিক উত্তোলন / ব্যাংক উত্তোলন (Withdraw)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">তারিখ (Date) :</label>
                <input
                  type="date"
                  value={movDate}
                  onChange={(e) => setMovDate(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">টাকার পরিমাণ (Amount ৳) : *</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={movAmount}
                  onChange={(e) => setMovAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-emerald-800 text-sm"
                />
              </div>

              {(movType === 'transfer' || movType === 'withdraw') && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-slate-700">
                      {movType === 'transfer' ? 'কোন একাউন্ট থেকে (From) : *' : 'যে একাউন্ট থেকে উত্তোলন : *'}
                    </label>
                    {selectedFromSummary && (
                      <span className="text-[11px] font-mono font-bold text-slate-600">
                        স্থিতি: ৳ {formatMoney(selectedFromSummary.currentBalance)}
                      </span>
                    )}
                  </div>
                  <select
                    value={fromAccId}
                    onChange={(e) => setFromAccId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-900"
                  >
                    {accounts.map((acc) => {
                      const bal = summaryMap.get(acc.id)?.currentBalance ?? 0;
                      return (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} — ৳ {formatMoney(bal)}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {(movType === 'transfer' || movType === 'deposit') && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-slate-700">
                      {movType === 'transfer' ? 'কোন একাউন্টে যাবে (To) : *' : 'যে একাউন্টে জমা হবে : *'}
                    </label>
                    {selectedToSummary && (
                      <span className="text-[11px] font-mono font-bold text-emerald-700">
                        স্থিতি: ৳ {formatMoney(selectedToSummary.currentBalance)}
                      </span>
                    )}
                  </div>
                  <select
                    value={toAccId}
                    onChange={(e) => setToAccId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-900"
                  >
                    {accounts.map((acc) => {
                      const bal = summaryMap.get(acc.id)?.currentBalance ?? 0;
                      return (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} — ৳ {formatMoney(bal)}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">রেফারেন্স / ভাউচার নং :</label>
                <input
                  type="text"
                  value={movRef}
                  onChange={(e) => setMovRef(e.target.value)}
                  placeholder="যেমন: TR-101 / Cheque / Slip No"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-slate-700">নোট / বিবরণ (Note) :</label>
                <input
                  type="text"
                  value={movNote}
                  onChange={(e) => setMovNote(e.target.value)}
                  placeholder="লেনদেনের কারণ বা বিস্তারিত নোট"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer transition inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {editingMovementId ? 'পরিবর্তন সংরক্ষণ করুন' : 'লেনদেন সম্পন্ন করুন'}
              </button>
              {editingMovementId && (
                <button
                  type="button"
                  onClick={resetMovementForm}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-bold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>
        )}

        {/* SUB-TAB 2: ADD / EDIT CUSTOM ACCOUNT */}
        {activeSubTab === 'accounts' && (
          <form onSubmit={handleSaveAccountSubmit} className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <h4 className="font-bold text-sm text-slate-900">
                  {editingAccId
                    ? `একাউন্ট এডিট করুন: ${accName}`
                    : 'নতুন একাউন্ট যোগ করুন (মালিক / ব্যাংক / মোবাইল ব্যাংকিং)'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  দোকানের মালিকদের ব্যক্তিগত হিসাব, আলাদা ব্যাংক বা মোবাইল ওয়ালেট একাউন্ট তৈরি করুন
                </p>
              </div>
              {editingAccId && (
                <button
                  type="button"
                  onClick={resetAccountForm}
                  className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-semibold cursor-pointer"
                >
                  নতুন একাউন্ট মোড
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">একাউন্টের নাম (Account Name) : *</label>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="যেমন: মালিক রিমন একাউন্ট / ইসলামী ব্যাংক"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">একাউন্টের ধরন (Type) :</label>
                <select
                  value={accType}
                  disabled={Boolean(editingAccId && accounts.find((a) => a.id === editingAccId)?.isSystem)}
                  onChange={(e) => setAccType(e.target.value as AccountType)}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-900 disabled:bg-slate-100"
                >
                  <option value="owner">মালিক / পার্টনার (Owner)</option>
                  <option value="bank">ব্যাংক একাউন্ট (Bank)</option>
                  <option value="mobile_banking">মোবাইল ব্যাংকিং (bKash / Nagad / Rocket)</option>
                  <option value="cash">ক্যাশ / কাউন্টার (Cash)</option>
                  <option value="other">অন্যান্য (Other)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">মালিক / দায়িত্বপ্রাপ্ত ব্যক্তির নাম :</label>
                <input
                  type="text"
                  value={accHolder}
                  onChange={(e) => setAccHolder(e.target.value)}
                  placeholder="যেমন: মোঃ রিমন মিয়া / পার্টনার আনোয়ার"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">একাউন্ট / মোবাইল নম্বর :</label>
                <input
                  type="text"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder="যেমন: 017XXXXXXXX বা A/C No"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  শুরুর ব্যালেন্স (Opening Balance ৳) :
                </label>
                <input
                  type="number"
                  step="any"
                  value={accOpeningBal}
                  onChange={(e) => setAccOpeningBal(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono font-bold text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  পেমেন্ট মেথড লিংক (Pay Receipt Sync) :
                </label>
                <input
                  type="text"
                  list="existing-payment-methods-list"
                  disabled={Boolean(editingAccId && accounts.find((a) => a.id === editingAccId)?.isSystem)}
                  value={accLinkedMethod}
                  onChange={(e) => setAccLinkedMethod(e.target.value)}
                  placeholder="যেমন: Nagad, Rocket, DBBL (ঐচ্ছিক)"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 disabled:bg-slate-100"
                />
                <datalist id="existing-payment-methods-list">
                  {paymentMethods.map((pm) => (
                    <option key={pm} value={pm} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-slate-700">বিস্তারিত নোট :</label>
                <input
                  type="text"
                  value={accNote}
                  onChange={(e) => setAccNote(e.target.value)}
                  placeholder="একাউন্ট সম্পর্কে সংক্ষিপ্ত নোট"
                  className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
                />
              </div>

              {!editingAccId && accLinkedMethod.trim() && onAddPaymentMethod && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 font-semibold">
                    <input
                      type="checkbox"
                      checked={alsoAddPaymentMethod}
                      onChange={(e) => setAlsoAddPaymentMethod(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700"
                    />
                    "{accLinkedMethod.trim()}" কে পে রিসিট (Pay Receipt) পেমেন্ট মেথড তালিকাতেও যোগ করুন
                  </label>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer transition inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {editingAccId ? 'একাউন্ট আপডেট করুন' : 'নতুন একাউন্ট সংরক্ষণ করুন'}
              </button>
              {editingAccId && (
                <button
                  type="button"
                  onClick={resetAccountForm}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded font-bold cursor-pointer"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>
        )}

        {/* SUB-TAB 3: ACCOUNT REPORT & TRANSACTION HISTORY */}
        {activeSubTab === 'report' && (
          <div className="p-4 space-y-3">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="রেফারেন্স, বিবরণ বা একাউন্ট দিয়ে খুঁজুন..."
                  className="w-full bg-white border border-slate-300 rounded pl-8 pr-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>

              <select
                value={filterAccountId}
                onChange={(e) => setFilterAccountId(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-800"
              >
                <option value="ALL">সকল একাউন্ট (All)</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>

              <select
                value={filterSource}
                onChange={(e) => setFilterSource(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2.5 py-1.5 font-semibold text-slate-800"
              >
                <option value="ALL">সকল লেনদেন</option>
                <option value="MOVEMENTS">শুধু ট্রান্সফার / জমা / উত্তোলন</option>
                <option value="SALES_RECEIPTS">শুধু বিক্রয় ও পে রিসিট</option>
                <option value="TXNS">শুধু আয়-ব্যয় এন্ট্রি</option>
              </select>

              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={filterFromDate}
                  onChange={(e) => setFilterFromDate(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2 py-1 font-mono text-[11px]"
                />
                <span className="text-slate-500 font-semibold">—</span>
                <input
                  type="date"
                  value={filterToDate}
                  onChange={(e) => setFilterToDate(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2 py-1 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const today = getTodayLocalDateStr();
                    setFilterFromDate(today);
                    setFilterToDate(today);
                  }}
                  className="px-2 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[11px] font-semibold cursor-pointer"
                >
                  আজকের
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterFromDate('');
                    setFilterToDate('');
                  }}
                  className="px-2 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[11px] font-semibold cursor-pointer"
                >
                  সব সময়
                </button>
              </div>
            </div>

            {/* Filtered Totals Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <div className="text-slate-600 font-semibold">
                মোট রেকর্ড: <strong className="font-mono text-slate-900">{filteredLedgerRows.length}</strong> টি
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono font-bold">
                <span className="text-emerald-800">
                  মোট জমা (+): ৳ {formatMoney(filteredInflowTotal)}
                </span>
                <span className="text-rose-800">
                  মোট প্রেরণ/ব্যয় (-): ৳ {formatMoney(filteredOutflowTotal)}
                </span>
                <span className="text-slate-900">
                  নেট পরিবর্তন: ৳ {formatMoney(filteredInflowTotal - filteredOutflowTotal)}
                </span>
              </div>
            </div>

            {/* Unified Ledger Table */}
            <div className="overflow-x-auto max-h-[460px] border border-slate-200 rounded-lg">
              <table className="w-full min-w-[780px] text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
                  <tr>
                    <th className="p-2.5 w-32">তারিখ</th>
                    <th className="p-2.5 w-40">একাউন্ট</th>
                    <th className="p-2.5 w-32">ধরন</th>
                    <th className="p-2.5 w-24">রেফারেন্স</th>
                    <th className="p-2.5">বিবরণ</th>
                    <th className="p-2.5 text-right w-28">জমা (+৳)</th>
                    <th className="p-2.5 text-right w-28">ব্যয়/প্রেরণ (-৳)</th>
                    <th className="p-2.5 text-center w-24">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLedgerRows.map((row) => (
                    <tr key={row.rowKey} className="hover:bg-slate-50 transition">
                      <td className="p-2 font-mono text-slate-600">{row.date?.slice(0, 16) || row.dateOnly}</td>
                      <td className="p-2 font-semibold text-slate-900">{row.accountName}</td>
                      <td className="p-2">{renderLedgerSourceBadge(row)}</td>
                      <td className="p-2 font-mono font-semibold text-slate-700">{row.reference}</td>
                      <td className="p-2 text-slate-800">{row.description}</td>
                      <td className="p-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {row.direction === 'in' ? `৳ ${formatMoney(row.amount)}` : '—'}
                      </td>
                      <td className="p-2 text-right font-mono tabular-nums font-bold text-rose-700">
                        {row.direction === 'out' ? `৳ ${formatMoney(row.amount)}` : '—'}
                      </td>
                      <td className="p-2 text-center">
                        {row.movement ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleRequestEditMovement(row.movement!)}
                              title="এডিট (এডমিন অনুমোদন প্রয়োজন)"
                              className="p-1 text-slate-500 hover:text-emerald-700 hover:bg-slate-200 rounded cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestDeleteMovement(row.movement!)}
                              title="ডিলিট (এডমিন অনুমোদন প্রয়োজন)"
                              className="p-1 text-slate-400 hover:text-rose-700 hover:bg-rose-100 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : row.txn && onDeleteTxn ? (
                          <button
                            type="button"
                            onClick={() => {
                              const t = row.txn!;
                              const exec = () => {
                                onDeleteTxn(t.id);
                                showToast(`আয়-ব্যয় এন্ট্রি #${t.id} মুছে ফেলা হয়েছে।`);
                              };
                              if (onRequireAdminAuth) {
                                onRequireAdminAuth(
                                  `আয়-ব্যয় এন্ট্রি #${t.id} মুছে ফেলা`,
                                  exec,
                                  `${t.head} | ৳ ${formatMoney(t.amount)}`
                                );
                              } else {
                                exec();
                              }
                            }}
                            title="আয়-ব্যয় এন্ট্রি ডিলিট (এডমিন অনুমোদন প্রয়োজন)"
                            className="p-1 text-slate-400 hover:text-rose-700 hover:bg-rose-100 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">স্বয়ংক্রিয়</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredLedgerRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        নির্বাচিত ফিল্টারে কোনো লেনদেন পাওয়া যায়নি
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
