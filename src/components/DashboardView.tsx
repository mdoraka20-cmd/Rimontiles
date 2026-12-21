import React, { useState } from 'react';
import { Customer, Invoice, Payment, Product, ShopConfig, AppUser, ContactsInfo } from '../types';
import { StorageService, defaultContactsInfo } from '../services/storage';
import { formatMoney, getTodayLocalDateStr } from '../utils/numberWords';
import {
  FileText,
  DollarSign,
  CreditCard,
  AlertCircle,
  Users,
  Package,
  PlusCircle,
  ArrowRight,
  Printer,
  Receipt,
  FileSpreadsheet,
  Truck,
  ShieldCheck,
  ArrowDownToLine,
  Briefcase,
  Lock,
  CheckCircle2,
  Sparkles,
  Phone,
  MessageCircle,
  Building2,
  X,
  Search,
  Wallet,
  ClipboardList,
} from 'lucide-react';

interface DashboardViewProps {
  invoices: Invoice[];
  customers: Customer[];
  products: Product[];
  payments: Payment[];
  shop: ShopConfig;
  contactsInfo?: ContactsInfo;
  onNavigate: (tab: any) => void;
  onPrintInvoice: (inv: Invoice, isChallan: boolean) => void;
  onSelectCustomerForPayment: (cust: Customer) => void;
  currentUser?: AppUser;
  onOpenLoginModal?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  invoices,
  customers,
  products,
  payments,
  shop,
  contactsInfo,
  onNavigate,
  onPrintInvoice,
  onSelectCustomerForPayment,
  currentUser,
  onOpenLoginModal,
}) => {
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [showAllStockPreview, setShowAllStockPreview] = useState(false);
  const resolvedContacts = contactsInfo || defaultContactsInfo;
  const today = getTodayLocalDateStr();

  const stockSearchResults = React.useMemo(() => {
    const q = stockSearchQuery.trim().toLowerCase();
    if (!q && !showAllStockPreview) return [];
    const list = q
      ? products.filter((p) => {
          const codeMatch = (p.code || '').toLowerCase().includes(q);
          const nameMatch = (p.name || '').toLowerCase().includes(q);
          const catMatch = (p.category || '').toLowerCase().includes(q);
          const vendorMatch = (p.vendor || '').toLowerCase().includes(q);
          const sizeMatch = p.w && p.h ? `${p.w}x${p.h}`.toLowerCase().includes(q) : false;
          const idMatch = String(p.id).includes(q);
          return codeMatch || nameMatch || catMatch || vendorMatch || sizeMatch || idMatch;
        })
      : products;
    // Prioritize exact code matches first
    if (q) {
      return [...list]
        .sort((a, b) => {
          const aExact = (a.code || '').toLowerCase() === q ? 0 : (a.code || '').toLowerCase().startsWith(q) ? 1 : 2;
          const bExact = (b.code || '').toLowerCase() === q ? 0 : (b.code || '').toLowerCase().startsWith(q) ? 1 : 2;
          return aExact - bExact;
        })
        .slice(0, 30);
    }
    return list.slice(0, 20);
  }, [products, stockSearchQuery, showAllStockPreview]);

  const stockHealthCounts = React.useMemo(() => {
    let available = 0;
    let low = 0;
    let out = 0;
    products.forEach((p) => {
      const avail = StorageService.getAvailableProductStock(p);
      if (!avail.hasStock) out++;
      else if ((p.isTile && avail.stockBox <= 10) || (!p.isTile && avail.totalPieces <= 5)) low++;
      else available++;
    });
    return { available, low, out };
  }, [products]);

  // Daily invoices
  const todayInvoices = invoices.filter((inv) => (inv.date || '').startsWith(today));
  const dailyBillsCount = todayInvoices.length;

  // Daily sales (Sub2 total)
  const dailySalesAmount = todayInvoices.reduce((sum, inv) => {
    const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
    const sub2 = lineSum + (inv.labor || 0) - (inv.discount || 0);
    return sum + sub2;
  }, 0);

  // Daily collections: (cash+bank+bkash from today's invoices) + (today's payment receipts)
  const invoicePaidToday = todayInvoices.reduce(
    (sum, inv) => sum + (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0),
    0
  );
  const paymentReceiptsToday = payments
    .filter((p) => (p.date || '').startsWith(today))
    .reduce((sum, p) => sum + (p.amount || 0), 0);
  const dailyCollection = invoicePaidToday + paymentReceiptsToday;

  // Total Outstanding Due
  let totalDue = 0;
  const customersWithDue = customers
    .map((cust) => {
      let b = cust.openDue || 0;
      for (const inv of invoices) {
        if (inv.custId === cust.id) {
          const lsum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
          const sub2 = lsum + (inv.labor || 0) - (inv.discount || 0);
          const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
          b += sub2 - paid;
        }
      }
      for (const p of payments) {
        if (p.custId === cust.id) {
          b -= (p.amount || 0) + (p.discount || 0);
        }
      }
      if (b > 0) totalDue += b;
      return { ...cust, currentDue: b };
    })
    .filter((c) => c.currentDue > 0)
    .sort((a, b) => b.currentDue - a.currentDue);

  const tiles = [
    {
      title: 'দৈনিক বিল',
      subtitle: 'Daily Invoices Count',
      value: String(dailyBillsCount),
      unit: 'টি বিল',
      bgColor: 'bg-blue-600',
      icon: FileText,
      action: () => onNavigate('order'),
    },
    {
      title: 'দৈনিক বিক্রয়',
      subtitle: 'Today Sales Volume',
      value: `৳ ${formatMoney(dailySalesAmount)}`,
      unit: '',
      bgColor: 'bg-emerald-700',
      icon: DollarSign,
      action: () => onNavigate('order'),
    },
    {
      title: 'দৈনিক জমা',
      subtitle: 'Cash, Bank & bKash Collection',
      value: `৳ ${formatMoney(dailyCollection)}`,
      unit: '',
      bgColor: 'bg-pink-700',
      icon: CreditCard,
      action: () => onNavigate('payment'),
    },
    {
      title: 'মোট বাকি',
      subtitle: 'Total Customer Outstanding',
      value: `৳ ${formatMoney(totalDue)}`,
      unit: `${customersWithDue.length} জন গ্রাহক`,
      bgColor: 'bg-rose-800',
      icon: AlertCircle,
      action: () => onNavigate('due_list'),
    },
    {
      title: 'মোট গ্রাহক',
      subtitle: 'Registered Customers',
      value: String(customers.length),
      unit: 'জন',
      bgColor: 'bg-teal-700',
      icon: Users,
      action: () => onNavigate('customer'),
    },
    {
      title: 'মোট পণ্য',
      subtitle: 'Active Products Catalog',
      value: String(products.length),
      unit: 'আইটেম',
      bgColor: 'bg-indigo-700',
      icon: Package,
      action: () => onNavigate('products'),
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      {/* Top Bar with Contacts option visible to all users */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-700 font-semibold">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-600"></span>
          <span>{shop.name} — ড্যাশবোর্ড</span>
        </div>
        <button
          type="button"
          onClick={() => setShowContactsModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/40 rounded-md text-xs font-bold shadow-xs cursor-pointer transition active:scale-95"
        >
          <Phone className="w-3.5 h-3.5 text-amber-400" />
          <span>Contacts</span>
        </button>
      </div>

      {/* 6 Large Metrics Tiles (Faithful to MainForm in Billing.cs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tiles.map((tile, idx) => {
          const Icon = tile.icon;
          return (
            <div
              key={idx}
              onClick={tile.action}
              className={`${tile.bgColor} text-white rounded-lg p-4 sm:p-5 shadow-sm hover:shadow-md transition cursor-pointer relative overflow-hidden group border border-white/10`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-base sm:text-lg font-bold tracking-tight">{tile.title}</h3>
                  <p className="text-xs text-white/80 font-medium">{tile.subtitle}</p>
                </div>
                <div className="p-2 bg-white/15 rounded-lg">
                  <Icon className="w-5 h-5 text-white" />
                </div>
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-bold font-mono tracking-tight drop-shadow-xs">
                  {tile.value}
                </span>
                {tile.unit && (
                  <span className="text-xs font-semibold text-white/85 bg-black/20 px-2 py-0.5 rounded">
                    {tile.unit}
                  </span>
                )}
              </div>

              <div className="mt-3 pt-2 border-t border-white/20 flex items-center justify-between text-xs text-white/80 group-hover:text-white transition">
                <span>বিস্তারিত দেখুন</span>
                <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            দ্রুত কাজ (Quick Actions):
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate('order')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            নতুন বিল (New Order)
          </button>
          <button
            onClick={() => onNavigate('payment')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-pink-700 hover:bg-pink-600 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <Receipt className="w-3.5 h-3.5" />
            টাকা জমা রশিদ (Pay Receipt)
          </button>
          <button
            onClick={() => onNavigate('customer')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-600 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <Users className="w-3.5 h-3.5" />
            নতুন গ্রাহক (Add Customer)
          </button>
          <button
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-700 hover:bg-indigo-600 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <Package className="w-3.5 h-3.5" />
            নতুন পণ্য (Add Product)
          </button>
          <button
            onClick={() => onNavigate('sales_report')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            রিপোর্ট ও খতিয়ান
          </button>
          <button
            onClick={() => onNavigate('account_manager')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <Wallet className="w-3.5 h-3.5" />
            একাউন্ট ম্যানেজার
          </button>
          <button
            onClick={() => onNavigate('rough_challan')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-semibold transition cursor-pointer shadow-xs"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            রাফ চালান
          </button>
        </div>
      </div>

      {/* Quick Stock Lookup by Code */}
      <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-700" />
            <h4 className="font-bold text-slate-800 text-sm">
              কোড দিয়ে স্টক সার্চ (Quick Stock Lookup)
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
              পর্যাপ্ত: {stockHealthCounts.available}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono">
              কম স্টক: {stockHealthCounts.low}
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-mono">
              স্টক শেষ: {stockHealthCounts.out}
            </span>
          </div>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
              <input
                type="text"
                value={stockSearchQuery}
                onChange={(e) => setStockSearchQuery(e.target.value)}
                placeholder="পণ্যের কোড, নাম, সাইজ বা কোম্পানি লিখে লাইভ স্টক দেখুন (যেমন: PC-51, FL-204, 24x24)..."
                className="w-full bg-white border border-slate-300 focus:border-emerald-600 rounded-md pl-9 pr-8 py-1.5 text-xs text-slate-900 font-medium outline-hidden"
              />
              {stockSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStockSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="সার্চ মুছুন"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAllStockPreview((v) => !v)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {showAllStockPreview ? 'তালিকা লুকান' : 'সব স্টক প্রিভিউ'}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('stock_inventory')}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-md text-xs font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
            >
              স্টক ও চালান <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(stockSearchQuery.trim() || showAllStockPreview) && (
            <div className="overflow-x-auto border border-slate-200 rounded-md max-h-[300px]">
              <table className="w-full min-w-[680px] text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="p-2 w-32">কোড (Code)</th>
                    <th className="p-2">পণ্যের নাম ও ব্র্যান্ড</th>
                    <th className="p-2 text-center w-24">সাইজ / প্যাক</th>
                    <th className="p-2 text-center w-20">Box</th>
                    <th className="p-2 text-center w-20">Piece</th>
                    <th className="p-2 text-right w-24">SFT</th>
                    <th className="p-2 text-right w-24">বিক্রয় দর</th>
                    <th className="p-2 text-center w-24">অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockSearchResults.map((p) => {
                    const avail = StorageService.getAvailableProductStock(p);
                    const isOut = !avail.hasStock;
                    const isLow =
                      avail.hasStock &&
                      ((p.isTile && avail.stockBox <= 10) || (!p.isTile && avail.totalPieces <= 5));
                    return (
                      <tr key={p.id} className="hover:bg-slate-50 transition">
                        <td className="p-2 font-mono font-bold text-emerald-900">
                          {p.code || `#${p.id}`}
                        </td>
                        <td className="p-2">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {p.category}
                            {p.vendor ? ` • ${p.vendor}` : ''}
                            {p.grade ? ` • Grade ${p.grade}` : ''}
                          </div>
                        </td>
                        <td className="p-2 text-center font-mono text-[11px] text-slate-600">
                          {p.isTile ? `${p.w}x${p.h}" (${p.qtyPack} Pcs)` : 'Piece Unit'}
                        </td>
                        <td className="p-2 text-center font-mono tabular-nums font-bold text-slate-900">
                          {avail.stockBox}
                        </td>
                        <td className="p-2 text-center font-mono tabular-nums font-bold text-slate-900">
                          {avail.stockPiece}
                        </td>
                        <td className="p-2 text-right font-mono tabular-nums font-bold text-blue-800">
                          {p.isTile ? avail.stockSft.toFixed(2) : '—'}
                        </td>
                        <td className="p-2 text-right font-mono tabular-nums font-semibold text-slate-800">
                          ৳ {formatMoney(p.price || p.rate)}
                        </td>
                        <td className="p-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              isOut
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : isLow
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {isOut ? 'স্টক শেষ' : isLow ? 'কম স্টক' : 'স্টক আছে'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {stockSearchResults.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-5 text-center text-slate-400">
                        "{stockSearchQuery}" কোড বা নামে কোনো পণ্য পাওয়া যায়নি
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Main Grid: Recent Sales vs Top Due Balances */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 cols): Recent Invoices */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-700" />
              <h4 className="font-bold text-slate-800 text-sm">সাম্প্রতিক বিক্রয় চালান (Recent Invoices)</h4>
            </div>
            <button
              onClick={() => onNavigate('order')}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              সব চালান দেখুন <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full min-w-[580px] text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-2.5 text-center">Invoice No</th>
                  <th className="p-2.5">গ্রাহকের নাম</th>
                  <th className="p-2.5">তারিখ</th>
                  <th className="p-2.5 text-right">বিক্রয় মূল্য</th>
                  <th className="p-2.5 text-right">জমা</th>
                  <th className="p-2.5 text-right">বাকি</th>
                  <th className="p-2.5 text-center">প্রিন্ট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.slice(0, 8).map((inv) => {
                  const lineSum = inv.items.reduce((s, it) => s + (it.total || 0), 0);
                  const sub2 = lineSum + (inv.labor || 0) - (inv.discount || 0);
                  const paid = (inv.cash || 0) + (inv.bank || 0) + (inv.bkash || 0);
                  const due = sub2 - paid;
                  return (
                    <tr key={inv.no} className="hover:bg-slate-50 transition">
                      <td className="p-2.5 text-center font-mono font-bold text-slate-900">
                        #{inv.no}
                      </td>
                      <td className="p-2.5">
                        <div className="font-semibold text-slate-800">{inv.custName}</div>
                        <div className="text-[11px] text-slate-500">{inv.phone || inv.address || '—'}</div>
                      </td>
                      <td className="p-2.5 text-slate-600 text-[11px] whitespace-nowrap">
                        {inv.date?.slice(0, 10)}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-800">
                        ৳ {formatMoney(sub2)}
                      </td>
                      <td className="p-2.5 text-right font-mono font-semibold text-emerald-700">
                        ৳ {formatMoney(paid)}
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold">
                        {due > 0 ? (
                          <span className="text-rose-700">৳ {formatMoney(due)}</span>
                        ) : (
                          <span className="text-slate-500">পরিশোধ</span>
                        )}
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => onPrintInvoice(inv, false)}
                            title="বিল প্রিন্ট (Invoice)"
                            className="p-1 text-slate-700 hover:text-emerald-700 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onPrintInvoice(inv, true)}
                            title="চালান প্রিন্ট (Challan)"
                            className="p-1 text-slate-700 hover:text-teal-700 hover:bg-slate-100 rounded cursor-pointer text-[10px] font-bold"
                          >
                            চ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      কোনো চালান পাওয়া যায়নি। উপরে 'নতুন বিল' বোতামে চাপুন।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right (1 col): Top Due Customers */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-700" />
              <h4 className="font-bold text-slate-800 text-sm">সর্বোচ্চ বাকিদার গ্রাহকগণ</h4>
            </div>
            <button
              onClick={() => onNavigate('due_list')}
              className="text-xs text-rose-700 hover:text-rose-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              বাকির তালিকা <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[380px]">
            {customersWithDue.slice(0, 6).map((c) => (
              <div key={c.id} className="p-3 hover:bg-slate-50 transition flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-xs text-slate-800">{c.name}</h5>
                  <p className="text-[11px] text-slate-500">
                    {c.phone || c.address || `ID: ${c.id}`}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-xs text-rose-700">
                    ৳ {formatMoney(c.currentDue)}
                  </div>
                  <button
                    onClick={() => {
                      onSelectCustomerForPayment(c);
                      onNavigate('payment');
                    }}
                    className="text-[10px] text-emerald-700 hover:text-emerald-800 font-semibold underline cursor-pointer"
                  >
                    জমা নিন &rarr;
                  </button>
                </div>
              </div>
            ))}
            {customersWithDue.length === 0 && (
              <div className="p-6 text-center text-slate-500 text-xs">
                কোনো বাকি অবশিষ্ট নেই! সব পরিশোধিত।
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-slate-100 border border-slate-200 rounded-md p-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">
          ক্লাউড সিঙ্ক ও লোকাল স্টোরেজ সক্রিয়
        </span>
        {currentUser?.role === 'admin' && (
          <button
            onClick={() => onNavigate('data_backup')}
            className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold underline cursor-pointer"
          >
            ব্যাকআপ / রিস্টোর করুন
          </button>
        )}
      </div>

      {/* Contacts & Service Validity Modal (Visible to all users) */}
      {showContactsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowContactsModal(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-300 overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm text-amber-300 tracking-wide">Contacts</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowContactsModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer p-1 rounded hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      সফটওয়্যার ও সার্ভার সাপোর্ট
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900">
                      {resolvedContacts.companyName}
                    </h4>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center gap-2 text-slate-800 font-mono font-bold text-xs sm:text-sm">
                  <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>mobile:{resolvedContacts.phones}</span>
                </div>
              </div>

              {resolvedContacts.serviceMessage && (
                <div className="bg-amber-50 border-2 border-amber-400 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    <span>এডমিন বার্তা (Admin Notice)</span>
                    {resolvedContacts.updatedAt && (
                      <span className="font-normal text-amber-700">{resolvedContacts.updatedAt}</span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-rose-800 leading-relaxed">
                    "{resolvedContacts.serviceMessage}"
                  </p>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowContactsModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-md font-bold cursor-pointer transition"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
