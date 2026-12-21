import {
  AccountItem,
  AccountMovement,
  AccountType,
  Invoice,
  Payment,
  Txn,
} from '../types';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'নগদ ক্যাশ (Cash)',
  bank: 'ব্যাংক (Bank)',
  mobile_banking: 'মোবাইল ব্যাংকিং (bKash/Nagad)',
  owner: 'মালিক / পার্টনার (Owner)',
  other: 'অন্যান্য একাউন্ট (Custom)',
};

export const defaultAccounts: AccountItem[] = [
  {
    id: 'acc_cash',
    name: 'Cash (ক্যাশ)',
    type: 'cash',
    holderName: 'দোকান ক্যাশ বক্স',
    accountNumber: '',
    linkedMethod: 'Cash',
    openingBalance: 0,
    note: 'নগদ বিক্রয়, পে রিসিট (Cash) ও দৈনিক আয়-ব্যয় এই একাউন্টে হিসাব হয়।',
    isSystem: true,
    createdAt: '2026-01-01 00:00:00',
  },
  {
    id: 'acc_bank',
    name: 'Bank (ব্যাংক)',
    type: 'bank',
    holderName: 'দোকান ব্যাংক একাউন্ট',
    accountNumber: '',
    linkedMethod: 'Bank',
    openingBalance: 0,
    note: 'ব্যাংক পেমেন্ট ও মেমোর ব্যাংক জমা এখানে হিসাব হয়।',
    isSystem: true,
    createdAt: '2026-01-01 00:00:00',
  },
  {
    id: 'acc_bkash',
    name: 'bKash (বিকাশ)',
    type: 'mobile_banking',
    holderName: 'বিকাশ একাউন্ট',
    accountNumber: '',
    linkedMethod: 'Bkash',
    openingBalance: 0,
    note: 'বিকাশ পেমেন্ট ও মেমোর বিকাশ জমা এখানে হিসাব হয়।',
    isSystem: true,
    createdAt: '2026-01-01 00:00:00',
  },
];

export interface AccountBalanceSummary {
  account: AccountItem;
  openingBalance: number;
  invoiceSalesIn: number;
  paymentReceiptsIn: number;
  otherIncomeIn: number;
  depositIn: number;
  transferIn: number;
  expenseOut: number;
  withdrawOut: number;
  transferOut: number;
  totalInflow: number;
  totalOutflow: number;
  currentBalance: number;
}

export type UnifiedAccountLedgerSource =
  | 'invoice_sale'
  | 'payment_receipt'
  | 'txn_income'
  | 'txn_expense'
  | 'transfer_in'
  | 'transfer_out'
  | 'deposit'
  | 'withdraw';

export interface UnifiedAccountLedgerRow {
  rowKey: string;
  date: string;
  dateOnly: string;
  accountId: string;
  accountName: string;
  sourceType: UnifiedAccountLedgerSource;
  direction: 'in' | 'out';
  amount: number;
  description: string;
  reference: string;
  actor: string;
  counterpartyAccountName?: string;
  movement?: AccountMovement;
  txn?: Txn;
}

const round2 = (n: number) => Math.round((n || 0) * 100) / 100;

export function resolveAccountIdForMethod(
  method: string | undefined,
  accounts: AccountItem[]
): string | null {
  const clean = String(method || 'Cash').trim().toLowerCase();
  if (!clean) return 'acc_cash';

  const byLinked = accounts.find(
    (a) => a.linkedMethod && a.linkedMethod.trim().toLowerCase() === clean
  );
  if (byLinked) return byLinked.id;

  const byName = accounts.find((a) => a.name.trim().toLowerCase() === clean);
  if (byName) return byName.id;

  if (clean === 'cash' || clean === 'নগদ') {
    return accounts.find((a) => a.id === 'acc_cash')?.id || null;
  }
  if (clean === 'bank' || clean === 'ব্যাংক') {
    return accounts.find((a) => a.id === 'acc_bank')?.id || null;
  }
  if (clean === 'bkash' || clean === 'b-kash' || clean === 'বিকাশ') {
    return accounts.find((a) => a.id === 'acc_bkash')?.id || null;
  }
  return null;
}

export function computeAccountBalances(params: {
  accounts: AccountItem[];
  invoices: Invoice[];
  payments: Payment[];
  txns: Txn[];
  accountMovements: AccountMovement[];
}): {
  summaries: AccountBalanceSummary[];
  unassignedPaymentsTotal: number;
  unassignedMethods: Record<string, number>;
} {
  const { accounts, invoices, payments, txns, accountMovements } = params;
  const map = new Map<string, AccountBalanceSummary>();

  accounts.forEach((acc) => {
    map.set(acc.id, {
      account: acc,
      openingBalance: round2(acc.openingBalance || 0),
      invoiceSalesIn: 0,
      paymentReceiptsIn: 0,
      otherIncomeIn: 0,
      depositIn: 0,
      transferIn: 0,
      expenseOut: 0,
      withdrawOut: 0,
      transferOut: 0,
      totalInflow: 0,
      totalOutflow: 0,
      currentBalance: 0,
    });
  });

  const cashAccId = resolveAccountIdForMethod('Cash', accounts) || 'acc_cash';
  const bankAccId = resolveAccountIdForMethod('Bank', accounts) || 'acc_bank';
  const bkashAccId = resolveAccountIdForMethod('Bkash', accounts) || 'acc_bkash';

  // 1. Invoice direct collections (Cash / Bank / Bkash)
  invoices.forEach((inv) => {
    if ((inv.cash || 0) > 0 && map.has(cashAccId)) {
      map.get(cashAccId)!.invoiceSalesIn += inv.cash || 0;
    }
    if ((inv.bank || 0) > 0 && map.has(bankAccId)) {
      map.get(bankAccId)!.invoiceSalesIn += inv.bank || 0;
    }
    if ((inv.bkash || 0) > 0 && map.has(bkashAccId)) {
      map.get(bkashAccId)!.invoiceSalesIn += inv.bkash || 0;
    }
  });

  // 2. Pay Receipt collections routed to matching Account
  let unassignedPaymentsTotal = 0;
  const unassignedMethods: Record<string, number> = {};
  payments.forEach((p) => {
    const amt = p.amount || 0;
    if (amt <= 0) return;
    const targetAccId = resolveAccountIdForMethod(p.method, accounts);
    if (targetAccId && map.has(targetAccId)) {
      map.get(targetAccId)!.paymentReceiptsIn += amt;
    } else {
      unassignedPaymentsTotal += amt;
      const mName = p.method || 'Unknown';
      unassignedMethods[mName] = round2((unassignedMethods[mName] || 0) + amt);
    }
  });

  // 3. Income / Expense txns (defaulting legacy txns without accountId to Cash)
  txns.forEach((t) => {
    const amt = t.amount || 0;
    if (amt <= 0) return;
    const targetAccId = t.accountId && map.has(t.accountId) ? t.accountId : cashAccId;
    const entry = map.get(targetAccId);
    if (!entry) return;
    if (t.isIncome) {
      entry.otherIncomeIn += amt;
    } else {
      entry.expenseOut += amt;
    }
  });

  // 4. Account Movements (Transfers, Deposits, Withdrawals)
  accountMovements.forEach((m) => {
    const amt = m.amount || 0;
    if (amt <= 0) return;
    if (m.type === 'transfer') {
      if (m.fromAccountId && map.has(m.fromAccountId)) {
        map.get(m.fromAccountId)!.transferOut += amt;
      }
      if (m.toAccountId && map.has(m.toAccountId)) {
        map.get(m.toAccountId)!.transferIn += amt;
      }
    } else if (m.type === 'deposit') {
      if (m.toAccountId && map.has(m.toAccountId)) {
        map.get(m.toAccountId)!.depositIn += amt;
      }
    } else if (m.type === 'withdraw') {
      if (m.fromAccountId && map.has(m.fromAccountId)) {
        map.get(m.fromAccountId)!.withdrawOut += amt;
      }
    }
  });

  const summaries: AccountBalanceSummary[] = [];
  map.forEach((s) => {
    s.invoiceSalesIn = round2(s.invoiceSalesIn);
    s.paymentReceiptsIn = round2(s.paymentReceiptsIn);
    s.otherIncomeIn = round2(s.otherIncomeIn);
    s.depositIn = round2(s.depositIn);
    s.transferIn = round2(s.transferIn);
    s.expenseOut = round2(s.expenseOut);
    s.withdrawOut = round2(s.withdrawOut);
    s.transferOut = round2(s.transferOut);
    s.totalInflow = round2(
      s.invoiceSalesIn + s.paymentReceiptsIn + s.otherIncomeIn + s.depositIn + s.transferIn
    );
    s.totalOutflow = round2(s.expenseOut + s.withdrawOut + s.transferOut);
    s.currentBalance = round2(s.openingBalance + s.totalInflow - s.totalOutflow);
    summaries.push(s);
  });

  return {
    summaries,
    unassignedPaymentsTotal: round2(unassignedPaymentsTotal),
    unassignedMethods,
  };
}

export function buildUnifiedAccountLedger(params: {
  accounts: AccountItem[];
  invoices: Invoice[];
  payments: Payment[];
  txns: Txn[];
  accountMovements: AccountMovement[];
}): UnifiedAccountLedgerRow[] {
  const { accounts, invoices, payments, txns, accountMovements } = params;
  const accMap = new Map<string, AccountItem>();
  accounts.forEach((a) => accMap.set(a.id, a));

  const getAccName = (id: string) => accMap.get(id)?.name || id;
  const cashAccId = resolveAccountIdForMethod('Cash', accounts) || 'acc_cash';
  const bankAccId = resolveAccountIdForMethod('Bank', accounts) || 'acc_bank';
  const bkashAccId = resolveAccountIdForMethod('Bkash', accounts) || 'acc_bkash';

  const rows: UnifiedAccountLedgerRow[] = [];

  // Invoices
  invoices.forEach((inv) => {
    const dOnly = (inv.date || '').slice(0, 10);
    if ((inv.cash || 0) > 0 && accMap.has(cashAccId)) {
      rows.push({
        rowKey: `inv-${inv.no}-cash`,
        date: inv.date || '',
        dateOnly: dOnly,
        accountId: cashAccId,
        accountName: getAccName(cashAccId),
        sourceType: 'invoice_sale',
        direction: 'in',
        amount: inv.cash,
        description: `বিক্রয় মেমো (Cash) — ${inv.custName}`,
        reference: `Inv #${inv.no}`,
        actor: 'Sales',
      });
    }
    if ((inv.bank || 0) > 0 && accMap.has(bankAccId)) {
      rows.push({
        rowKey: `inv-${inv.no}-bank`,
        date: inv.date || '',
        dateOnly: dOnly,
        accountId: bankAccId,
        accountName: getAccName(bankAccId),
        sourceType: 'invoice_sale',
        direction: 'in',
        amount: inv.bank,
        description: `বিক্রয় মেমো (Bank) — ${inv.custName}`,
        reference: `Inv #${inv.no}`,
        actor: 'Sales',
      });
    }
    if ((inv.bkash || 0) > 0 && accMap.has(bkashAccId)) {
      rows.push({
        rowKey: `inv-${inv.no}-bkash`,
        date: inv.date || '',
        dateOnly: dOnly,
        accountId: bkashAccId,
        accountName: getAccName(bkashAccId),
        sourceType: 'invoice_sale',
        direction: 'in',
        amount: inv.bkash,
        description: `বিক্রয় মেমো (bKash) — ${inv.custName}`,
        reference: `Inv #${inv.no}`,
        actor: 'Sales',
      });
    }
  });

  // Payments
  payments.forEach((p) => {
    if ((p.amount || 0) <= 0) return;
    const targetId = resolveAccountIdForMethod(p.method, accounts);
    if (!targetId || !accMap.has(targetId)) return;
    rows.push({
      rowKey: `pay-${p.id}`,
      date: p.date || '',
      dateOnly: (p.date || '').slice(0, 10),
      accountId: targetId,
      accountName: getAccName(targetId),
      sourceType: 'payment_receipt',
      direction: 'in',
      amount: p.amount,
      description: `পে রিসিট (${p.method || 'Cash'}) — ${p.custName}${p.remark ? ` (${p.remark})` : ''}`,
      reference: `Rec #${p.id}`,
      actor: 'Receipt',
    });
  });

  // Income / Expenses
  txns.forEach((t) => {
    if ((t.amount || 0) <= 0) return;
    const targetId = t.accountId && accMap.has(t.accountId) ? t.accountId : cashAccId;
    if (!accMap.has(targetId)) return;
    rows.push({
      rowKey: `txn-${t.id}`,
      date: `${t.date} 00:00:00`,
      dateOnly: (t.date || '').slice(0, 10),
      accountId: targetId,
      accountName: getAccName(targetId),
      sourceType: t.isIncome ? 'txn_income' : 'txn_expense',
      direction: t.isIncome ? 'in' : 'out',
      amount: t.amount,
      description: `${t.isIncome ? 'বিবিধ আয়' : 'দৈনিক খরচ'}: ${t.head}`,
      reference: `Txn #${t.id}`,
      actor: 'Ledger',
      txn: t,
    });
  });

  // Transfers / Deposits / Withdrawals
  accountMovements.forEach((m) => {
    const dOnly = (m.date || '').slice(0, 10);
    if (m.type === 'transfer') {
      if (m.fromAccountId && accMap.has(m.fromAccountId)) {
        rows.push({
          rowKey: `mov-${m.id}-out`,
          date: m.date || '',
          dateOnly: dOnly,
          accountId: m.fromAccountId,
          accountName: getAccName(m.fromAccountId),
          sourceType: 'transfer_out',
          direction: 'out',
          amount: m.amount,
          description: `ট্রান্সফার (প্রেরণ) → ${m.toAccountName || getAccName(m.toAccountId || '')}${m.note ? ` — ${m.note}` : ''}`,
          reference: m.reference || `TR-${m.id}`,
          actor: m.createdBy,
          counterpartyAccountName: m.toAccountName || getAccName(m.toAccountId || ''),
          movement: m,
        });
      }
      if (m.toAccountId && accMap.has(m.toAccountId)) {
        rows.push({
          rowKey: `mov-${m.id}-in`,
          date: m.date || '',
          dateOnly: dOnly,
          accountId: m.toAccountId,
          accountName: getAccName(m.toAccountId),
          sourceType: 'transfer_in',
          direction: 'in',
          amount: m.amount,
          description: `ট্রান্সফার (প্রাপ্তি) ← ${m.fromAccountName || getAccName(m.fromAccountId || '')}${m.note ? ` — ${m.note}` : ''}`,
          reference: m.reference || `TR-${m.id}`,
          actor: m.createdBy,
          counterpartyAccountName: m.fromAccountName || getAccName(m.fromAccountId || ''),
          movement: m,
        });
      }
    } else if (m.type === 'deposit' && m.toAccountId && accMap.has(m.toAccountId)) {
      rows.push({
        rowKey: `mov-${m.id}-dep`,
        date: m.date || '',
        dateOnly: dOnly,
        accountId: m.toAccountId,
        accountName: getAccName(m.toAccountId),
        sourceType: 'deposit',
        direction: 'in',
        amount: m.amount,
        description: `সরাসরি জমা (Deposit)${m.note ? ` — ${m.note}` : ''}`,
        reference: m.reference || `DEP-${m.id}`,
        actor: m.createdBy,
        movement: m,
      });
    } else if (m.type === 'withdraw' && m.fromAccountId && accMap.has(m.fromAccountId)) {
      rows.push({
        rowKey: `mov-${m.id}-wd`,
        date: m.date || '',
        dateOnly: dOnly,
        accountId: m.fromAccountId,
        accountName: getAccName(m.fromAccountId),
        sourceType: 'withdraw',
        direction: 'out',
        amount: m.amount,
        description: `উত্তোলন (Withdraw)${m.note ? ` — ${m.note}` : ''}`,
        reference: m.reference || `WD-${m.id}`,
        actor: m.createdBy,
        movement: m,
      });
    }
  });

  rows.sort((a, b) => b.date.localeCompare(a.date));
  return rows;
}
