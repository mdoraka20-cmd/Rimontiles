import React, { useId, useRef, useState } from 'react';
import { Customer, DeliveryChallan, Invoice, Payment, RoughChallan, ShopConfig, StockInRecord } from '../types';
import { formatMoney, formatQty, inWords, formatDateBangla, formatDateTimeBangla } from '../utils/numberWords';
import { Printer, X, Truck, CheckCircle2 } from 'lucide-react';
import { StorageService } from '../services/storage';
import { printHtmlContent } from '../utils/printHelper';

interface PrintModalProps {
  type: 'invoice' | 'challan' | 'receipt' | 'report' | 'delivery_challan' | 'stock_in' | 'rough_challan';
  invoice?: Invoice;
  payment?: Payment;
  deliveryChallan?: DeliveryChallan;
  stockInRecord?: StockInRecord;
  roughChallan?: RoughChallan;
  reportData?: {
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
    reportType?: 'stock_report' | 'customer_transaction' | 'dealer_due' | 'standard';
    supplierName?: string;
    stockDate?: string;
    printDate?: string;
    customerHeader?: string;
    totalsRight?: {
      debit: string;
      credit: string;
      due: string;
    };
  };
  shop: ShopConfig;
  onClose: () => void;
}

// MOCCA TILES Logo matching updated user reference images (Update_Challan & Update_Invoice)
const MoccaTilesLogo: React.FC = () => (
  <div className="shrink-0 flex flex-col items-center justify-center">
    <svg width="86" height="72" viewBox="0 0 86 72" className="inline-block rounded shadow-xs">
      <rect width="86" height="72" rx="3" fill="#1c2a38" />
      {/* Golden Diamond with M */}
      <g transform="translate(43, 27)">
        <rect x="-13" y="-13" width="26" height="26" rx="2" transform="rotate(45)" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
        <text x="0" y="5.5" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1c2a38" fontFamily="Arial, Helvetica, sans-serif">
          M
        </text>
      </g>
      {/* MOCCA TILES text */}
      <text x="43" y="60" textAnchor="middle" fontSize="8" fontWeight="bold" fill="#ffffff" letterSpacing="0.8" fontFamily="Arial, sans-serif">
        MOCCA TILES
      </text>
    </svg>
  </div>
);

// Circular DUE / PAID Rubber Seal Stamp matching invoice reference images
const DuePaidStamp: React.FC<{ isPaid: boolean; dueAmount?: number; shopName?: string }> = ({
  isPaid,
  dueAmount = 0,
  shopName,
}) => {
  const uid = useId().replace(/:/g, '');
  const topCurveId = `stamp-top-${uid}`;
  const bottomCurveId = `stamp-bottom-${uid}`;
  const color = isPaid ? '#15803d' : '#b91c1c';
  const displayShopName = (shopName || 'রিমন টাইলস এন্ড স্যানিটারি').trim();
  const hasBengali = /[\u0980-\u09FF]/.test(displayShopName);
  const topFontSize = displayShopName.length > 28 ? 6.4 : displayShopName.length > 20 ? 7.2 : 8;
  const formattedDue = `৳ ${formatAmountCommas(Math.max(0, dueAmount))}`;
  const dueFontSize = formattedDue.length > 13 ? 8.2 : formattedDue.length > 10 ? 9.2 : 10;

  return (
    <div className="select-none pointer-events-none transform -rotate-8 inline-block">
      <svg width="108" height="108" viewBox="0 0 120 120" aria-label={isPaid ? 'PAID Stamp' : 'DUE Stamp'}>
        <defs>
          <path id={topCurveId} d="M 19,60 A 41,41 0 0,1 101,60" fill="none" />
          <path id={bottomCurveId} d="M 101,60 A 41,41 0 0,1 19,60" fill="none" />
        </defs>

        {/* Concentric stamp rings */}
        <circle cx="60" cy="60" r="56" fill="none" stroke={color} strokeWidth="3.2" strokeDasharray="2.5 2" opacity="0.9" />
        <circle cx="60" cy="60" r="50.5" fill="none" stroke={color} strokeWidth="1.6" />
        <circle cx="60" cy="60" r="33.5" fill="none" stroke={color} strokeWidth="1.2" />

        {/* Curved Shop Name (top) & Thank You (bottom) */}
        <text
          fontSize={topFontSize}
          fontWeight="bold"
          fill={color}
          letterSpacing={hasBengali ? '0' : '0.4'}
          fontFamily={hasBengali ? "'Hind Siliguri', sans-serif" : 'Arial, sans-serif'}
        >
          <textPath href={`#${topCurveId}`} startOffset="50%" textAnchor="middle">
            {displayShopName}
          </textPath>
        </text>
        <text fontSize="8" fontWeight="bold" fill={color} letterSpacing="0.8" fontFamily="Arial, sans-serif">
          <textPath href={`#${bottomCurveId}`} startOffset="50%" textAnchor="middle">
            ★ Thank You ★
          </textPath>
        </text>

        {/* Center Banner */}
        {isPaid ? (
          <>
            <rect x="17" y="47" width="86" height="26" rx="4" fill={color} stroke="#ffffff" strokeWidth="1.5" />
            <text
              x="60"
              y="65.5"
              textAnchor="middle"
              fontSize="16"
              fontWeight="900"
              fill="#ffffff"
              fontFamily="Arial, Helvetica, sans-serif"
              letterSpacing="1.8"
            >
              PAID
            </text>
          </>
        ) : (
          <>
            <rect x="17" y="41" width="86" height="38" rx="4" fill={color} stroke="#ffffff" strokeWidth="1.5" />
            <text
              x="60"
              y="57.5"
              textAnchor="middle"
              fontSize="15"
              fontWeight="900"
              fill="#ffffff"
              fontFamily="Arial, Helvetica, sans-serif"
              letterSpacing="1.5"
            >
              DUE
            </text>
            <text
              x="60"
              y="72"
              textAnchor="middle"
              fontSize={dueFontSize}
              fontWeight="800"
              fill="#ffffff"
              fontFamily="'Hind Siliguri', Arial, sans-serif"
            >
              {formattedDue}
            </text>
          </>
        )}
      </svg>
    </div>
  );
};

// Formats dimensions like "10x16" into "10.00 X 16.00"
const formatDimension = (dim?: string): string => {
  if (!dim || dim === '—') return '';
  const match = dim.match(/^(\d+(?:\.\d+)?)\s*[*xX×]\s*(\d+(?:\.\d+)?)/);
  if (match) {
    const w = parseFloat(match[1]).toFixed(2);
    const h = parseFloat(match[2]).toFixed(2);
    return `${w} X ${h}`;
  }
  return dim;
};

// Formats sales date and time e.g. "10/11/2026 08:14:53 PM"
const formatSalesDateTime = (dateStr?: string): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = String(hours).padStart(2, '0');
  return `${day}/${month}/${year}  ${strHours}:${minutes}:${seconds} ${ampm}`;
};

// Formats currency with commas and 2 decimals
const formatAmountCommas = (val: number): string => {
  return (val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const PrintModal: React.FC<PrintModalProps> = ({
  type,
  invoice,
  payment,
  deliveryChallan,
  stockInRecord,
  roughChallan,
  reportData,
  shop,
  onClose,
}) => {
  const printableRef = useRef<HTMLDivElement>(null);
  const [printNotice, setPrintNotice] = useState<string>('');

  const getDocTitle = () => {
    return type === 'invoice'
      ? `Invoice_${invoice?.no || ''}`
      : type === 'challan'
      ? `Challan_${invoice?.no || ''}`
      : type === 'delivery_challan'
      ? `DeliveryChallan_${deliveryChallan?.challanNo || ''}`
      : type === 'rough_challan'
      ? `RoughChallan_${roughChallan?.roughNo || ''}`
      : type === 'stock_in'
      ? `StockIn_${stockInRecord?.id || ''}`
      : type === 'receipt'
      ? `MoneyReceipt_${payment?.id || ''}`
      : `Report_${reportData?.title?.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_') || 'Print'}`;
  };

  // Native print-only handler (no file download, no PDF button)
  const handlePrint = () => {
    if (!printableRef.current) return;
    printHtmlContent(printableRef.current.innerHTML, getDocTitle());
    setPrintNotice('প্রিন্ট ডায়ালগ চালু করা হয়েছে।');
  };

  const totals = invoice ? StorageService.getInvoiceTotals(invoice) : null;
  const isPaid = totals
    ? totals.due <= 0.005 && (totals.lineSum > 0 || totals.net > 0 || totals.paid > 0)
    : false;

  // If type is delivery_challan or challan for a specific invoice, find split delivery info
  const deliveryStatus = invoice ? StorageService.getInvoiceDeliveryStatus(invoice.no) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-1.5 sm:p-4 backdrop-blur-xs">
      <div className="flex flex-col bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[96vh] overflow-hidden border border-slate-300">
        {/* Top Control Bar (Hidden on print) */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-800 text-white border-b border-slate-700">
          <div className="flex items-center gap-2 font-medium text-xs sm:text-sm min-w-0">
            <Printer className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold truncate">
              {type === 'invoice' && `বিক্রয় চালান / ইনভয়েস প্রিভিউ (Invoice #${invoice?.no})`}
              {type === 'challan' && `ডেলিভারি চালান প্রিভিউ (Challan #${invoice?.no})`}
              {type === 'delivery_challan' &&
                (deliveryChallan?.outType === 'manual' || deliveryChallan?.invoiceNo === 0
                  ? `ম্যানুয়াল স্টক আউট স্লিপ (${deliveryChallan?.manualRefNo || deliveryChallan?.challanNo})`
                  : `ডেলিভারি ট্রিপ চালান (${deliveryChallan?.challanNo})`)}
              {type === 'rough_challan' && `রাফ চালান প্রিভিউ (${roughChallan?.roughNo || ''})`}
              {type === 'stock_in' && `স্টক ইন / ভেন্ডর চালান রিসিট (#${stockInRecord?.id})`}
              {type === 'receipt' && `টাকা জমার রশিদ প্রিভিউ (Money Receipt #${payment?.id})`}
              {type === 'report' && `রিপোর্ট প্রিন্ট প্রিভিউ (${reportData?.title})`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrint}
              title="সরাসরি প্রিন্ট করুন"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold cursor-pointer shadow-sm transition active:scale-95"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট করুন (Print)
            </button>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-slate-700 rounded text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Action feedback banner */}
        {printNotice && (
          <div className="print:hidden bg-emerald-700 text-white px-4 py-2 text-xs font-medium flex items-center justify-between border-b border-emerald-800 shadow-inner">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{printNotice}</span>
            </div>
            <button
              onClick={() => setPrintNotice('')}
              className="text-emerald-200 hover:text-white font-bold ml-3 text-xs cursor-pointer px-1.5 py-0.5 rounded hover:bg-emerald-800"
            >
              ✕ বন্ধ করুন
            </button>
          </div>
        )}

        {/* Printable Paper Canvas */}
        <div className="overflow-auto p-2 sm:p-8 bg-slate-200 flex justify-start sm:justify-center flex-1">
          <div
            ref={printableRef}
            id="printable-area"
            className="bg-white p-6 sm:p-8 w-full max-w-[800px] min-h-[950px] shadow-md border border-slate-300 text-slate-900 font-sans print:shadow-none print:border-none print:p-0 print:m-0"
            style={{ fontFamily: "'Hind Siliguri', 'Nirmala UI', sans-serif" }}
          >
            {/* Header with Shop Details for non-invoice/challan/report types */}
            {type !== 'report' && type !== 'invoice' && type !== 'challan' && (
              <div className="border-b-2 border-slate-900 pb-3 mb-4 text-center relative">
                {shop.logoUrl && (
                  <img
                    src={shop.logoUrl}
                    alt="Shop Logo"
                    className="absolute left-0 top-0 h-16 w-16 object-contain rounded"
                  />
                )}
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-snug">
                  {shop.name || 'NOOR TILES & FITTINGS'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-700 mt-0.5 font-medium">{shop.address}</p>
                <p className="text-xs text-slate-600 font-medium">মোবাইল: {shop.phones}</p>
                {shop.web && <p className="text-xs text-slate-500">{shop.web}</p>}
              </div>
            )}

            {/* ========== EXACT INVOICE & CHALLAN VIEW (Matching Update_Challan and Update_Invoice images) ========== */}
            {(type === 'invoice' || type === 'challan') && invoice && totals && (
              <div>
                {/* 1. Header with Shop Logo on Left and Centered Shop Info */}
                <div className="flex items-center justify-between pb-1">
                  {shop.logoUrl ? (
                    <img src={shop.logoUrl} alt="Logo" className="w-[86px] h-[72px] object-contain rounded shrink-0" />
                  ) : (
                    <MoccaTilesLogo />
                  )}
                  <div className="text-center grow pr-14 sm:pr-20">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 uppercase" style={{ letterSpacing: '0.5px' }}>
                      {shop.name || 'MOCCA TILES & FITTINGS'}
                    </h1>
                    <p className="text-xs text-slate-800 font-medium mt-0.5">
                      {shop.address || 'Abu Taher Plaza, Puniout Bypass, Brahmanbaria'}
                    </p>
                    <p className="text-xs text-slate-800 font-medium">
                      {shop.phones || '01748-293 800 (BKash) , 01996-701 702 , 01996-701 707'}
                    </p>
                    {shop.web && (
                      <p className="text-[11px] text-slate-700">
                        {shop.web}
                      </p>
                    )}
                  </div>
                </div>

                {/* Horizontal dividing line */}
                <hr className="border-t border-slate-900 my-2" />

                {/* 2. Metadata Section (Customer Underlined Lines on Left, Clean Right-aligned Metadata) */}
                <div className="flex justify-between items-start gap-4 mb-3 text-xs">
                  {/* Left: 4 underlined lines */}
                  <div className="grow space-y-1.5 pr-4">
                    <div className="flex border-b border-slate-900 pb-0.5">
                      <span className="font-bold shrink-0 w-28 text-slate-900">To Customer :</span>
                      <span className="font-semibold text-slate-950 uppercase">{invoice.custName}</span>
                    </div>
                    <div className="flex border-b border-slate-900 pb-0.5">
                      <span className="font-bold shrink-0 w-28 text-slate-900">Address :</span>
                      <span className="text-slate-800 uppercase">{invoice.address || ''}</span>
                    </div>
                    <div className="flex border-b border-slate-900 pb-0.5">
                      <span className="font-bold shrink-0 w-28 text-slate-900">Contact No :</span>
                      <span className="font-mono text-slate-800">{invoice.phone ? `${invoice.phone} #` : '#'}</span>
                    </div>
                    <div className="flex border-b border-slate-900 pb-0.5">
                      <span className="font-bold shrink-0 w-28 text-slate-900">Coustomer Deal :</span>
                      <span className="text-slate-800">
                        {invoice.deal ? `${invoice.deal} (যে কোনো প্রয়োজনে)` : '(যে কোনো প্রয়োজনে)'}
                      </span>
                    </div>
                  </div>

                  {/* Right: Clean 3 Lines Metadata (Matching Update_Challan & Update_Invoice images) */}
                  <div className="shrink-0 w-64 text-right flex flex-col justify-end text-xs space-y-1 text-slate-900">
                    <div>
                      <span className="font-bold">Invoice No : </span>
                      <span className="font-mono font-semibold ml-2">{invoice.no}</span>
                    </div>
                    <div>
                      <span className="font-bold">Sales Date : </span>
                      <span className="font-mono text-[11px] ml-2">{formatSalesDateTime(invoice.date)}</span>
                    </div>
                    <div>
                      <span className="font-bold">Customer id : </span>
                      <span className="font-mono font-semibold ml-2">{invoice.custId || '4216523'}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Items Table */}
                {type === 'challan' ? (
                  /* ================= CHALLAN TABLE (Matching Update_Challan_1b702a16.jpg) ================= */
                  <div className="mb-4">
                    <table className="w-full text-xs border-collapse border border-slate-900">
                      <thead>
                        <tr className="border border-slate-900 bg-white text-slate-900 font-bold">
                          <th rowSpan={2} className="border border-slate-900 px-1 py-1 text-center w-8">SL</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center">Product Name</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-24">Dimension</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-16">Sft</th>
                          <th colSpan={2} className="border border-slate-900 px-1 py-0.5 text-center">Delivery note</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-14">Remark</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-14">Remark</th>
                        </tr>
                        <tr className="border border-slate-900 bg-white text-slate-900 font-bold">
                          <th className="border border-slate-900 px-1 py-0.5 text-center w-12">Box</th>
                          <th className="border border-slate-900 px-1 py-0.5 text-center w-12">Piece</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoice.items.map((it, idx) => (
                          <tr key={idx} className="border-b border-slate-900">
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{idx + 1}</td>
                            <td className="border border-slate-900 px-2 py-1 font-medium italic">{it.name}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{formatDimension(it.dim)}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic font-semibold text-blue-600 underline" style={{ color: '#2563eb' }}>
                              {(it.isTile ? it.sft : it.piece).toFixed(2)}
                            </td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{it.box || 0}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{it.piece || 0}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center"></td>
                            <td className="border border-slate-900 px-1 py-1 text-center"></td>
                          </tr>
                        ))}
                        {/* Total row ending at Piece */}
                        <tr className="border-t-2 border-slate-900 font-bold">
                          <td colSpan={3} className="text-right px-2 py-1 border border-slate-900">
                            Total =
                          </td>
                          <td className="text-center px-1 py-1 border border-slate-900 font-mono italic font-bold">
                            {invoice.items.reduce((s, i) => s + (i.isTile ? i.sft : i.piece), 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="text-center px-1 py-1 border border-slate-900 font-mono italic">
                            {invoice.items.reduce((s, i) => s + (i.box || 0), 0)}
                          </td>
                          <td className="text-center px-1 py-1 border border-slate-900 font-mono italic">
                            {invoice.items.reduce((s, i) => s + (i.piece || 0), 0)}
                          </td>
                          <td className="border-none"></td>
                          <td className="border-none"></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* ================= INVOICE TABLE (Matching Update_Invoice_cdc173bf.jpg) ================= */
                  <div className="mb-3">
                    <table className="w-full text-xs border-collapse border border-slate-900">
                      <thead>
                        <tr className="border border-slate-900 bg-white text-slate-900 font-bold">
                          <th rowSpan={2} className="border border-slate-900 px-1 py-1 text-center w-8">SL</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center">Product Name</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-24">Dimension</th>
                          <th colSpan={2} className="border border-slate-900 px-1 py-0.5 text-center">Delivery note</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-14">Sft</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-18">Unit Price</th>
                          <th rowSpan={2} className="border border-slate-900 px-2 py-1 text-center w-22">Line Total</th>
                        </tr>
                        <tr className="border border-slate-900 bg-white text-slate-900 font-bold">
                          <th className="border border-slate-900 px-1 py-0.5 text-center w-12">Box</th>
                          <th className="border border-slate-900 px-1 py-0.5 text-center w-12">Piece</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoice.items.map((it, idx) => (
                          <tr key={idx} className="border-b border-slate-900">
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{idx + 1}</td>
                            <td className="border border-slate-900 px-2 py-1 font-medium italic">{it.name}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{formatDimension(it.dim)}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{it.box || 0}</td>
                            <td className="border border-slate-900 px-1 py-1 text-center font-mono italic">{it.piece || 0}</td>
                            <td className="border border-slate-900 px-1 py-1 text-right font-mono italic">
                              {(it.isTile ? it.sft : it.piece).toFixed(2)}
                            </td>
                            <td className="border border-slate-900 px-1 py-1 text-right font-mono italic">
                              {it.unit.toFixed(2)}
                            </td>
                            <td className="border border-slate-900 px-1 py-1 text-right font-mono italic">
                              {it.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* 4. Bottom Section for Invoice: Rounded Memo Box, Inword, Warning & Rounded Calculation Box */}
                {type === 'invoice' && (
                  <div className="flex justify-between items-start gap-4 mt-2">
                    {/* Left: Rounded Memo Box, Inword, Special notice */}
                    <div className="w-[58%] flex flex-col justify-between min-h-[200px]">
                      <div>
                        {/* Rounded Memo box */}
                        <div className="border border-slate-400 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 mb-3 w-full min-h-[38px]">
                          {invoice.comment || ''}
                        </div>

                        {/* Inword with Title Case and "Only" */}
                        <div className="text-xs mb-3">
                          <div className="font-bold text-slate-900">Inword</div>
                          <div className="font-semibold text-slate-800 italic">
                            {totals.paid > 0 ? `${inWords(totals.paid)} Only` : `${inWords(totals.net)} Only`}
                          </div>
                        </div>

                        {/* Special Bengali Notice + DUE / PAID Seal Stamp */}
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <div className="text-xs text-slate-900 leading-snug font-medium flex-1">
                            <div className="font-bold">বিশেষ দ্র:</div>
                            <div className="whitespace-pre-line">
                              {shop.note || 'চায়না, ভেজা, সিমেন্ট লাগানো টাইলস ফেরত যোগ্য নয়।\nঅবশ্যই ২ মাসের ভিতর টাইলস ফেরত দিতে হবে।'}
                            </div>
                          </div>
                          {(totals.lineSum > 0 || totals.net > 0 || totals.paid > 0 || totals.due > 0) && (
                            <div className="shrink-0 pr-1">
                              <DuePaidStamp isPaid={isPaid} dueAmount={totals.due} shopName={shop.name} />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Rounded Calculation Box (Matching Update_Invoice_cdc173bf.jpg) */}
                    <div className="w-[38%] border-[1.5px] border-slate-950 rounded-3xl p-3.5 text-xs font-mono shadow-xs">
                      <div className="space-y-1">
                        <div className="flex justify-between text-slate-900">
                          <span className="font-bold">Total :</span>
                          <span className="font-bold">{formatAmountCommas(totals.lineSum)}</span>
                        </div>
                        <div className="flex justify-between text-slate-800">
                          <span className="font-bold">Labor Cost :</span>
                          <span>{formatAmountCommas(invoice.labor || 0)}</span>
                        </div>

                        <div className="border-t border-slate-900 pt-1 flex justify-between text-slate-900">
                          <span className="font-bold">Sub Total :</span>
                          <span className="font-semibold">{formatAmountCommas(totals.sub1)}</span>
                        </div>

                        <div className="flex justify-between text-slate-800">
                          <span className="font-bold">Discount :</span>
                          <span>{formatAmountCommas(invoice.discount || 0)}</span>
                        </div>

                        <div className="border-t border-slate-900 pt-1 flex justify-between text-slate-900">
                          <span className="font-bold">Sub Total :</span>
                          <span className="font-semibold">{formatAmountCommas(totals.sub2)}</span>
                        </div>

                        <div className="flex justify-between text-slate-800">
                          <span className="font-bold">Previous Due :</span>
                          <span>{formatAmountCommas(invoice.prevDue || 0)}</span>
                        </div>

                        <div className="border-t border-slate-900 pt-1 flex justify-between text-slate-900">
                          <span className="font-bold">Net Payable :</span>
                          <span className="font-bold">{formatAmountCommas(totals.net)}</span>
                        </div>

                        {/* Paid Breakdown matching the screenshot */}
                        {invoice.cash > 0 && (
                          <>
                            <div className="flex justify-between text-slate-800">
                              <span className="font-bold">Cash :</span>
                              <span>{formatAmountCommas(invoice.cash)}</span>
                            </div>
                            <div className="border-t border-slate-900 pt-1 flex justify-between text-slate-900">
                              <span className="font-bold">Net Payable :</span>
                              <span className="font-bold">{formatAmountCommas(totals.net - invoice.cash)}</span>
                            </div>
                          </>
                        )}

                        {invoice.bank > 0 && (
                          <div className="flex justify-between text-slate-800">
                            <span className="font-bold">Bank :</span>
                            <span>{formatAmountCommas(invoice.bank)}</span>
                          </div>
                        )}

                        {invoice.bkash > 0 && (
                          <div className="flex justify-between text-slate-800">
                            <span className="font-bold">bKash :</span>
                            <span>{formatAmountCommas(invoice.bkash)}</span>
                          </div>
                        )}

                        <div className="border-t border-slate-900 pt-1 flex justify-between text-sm font-black text-slate-950">
                          <span>Due :</span>
                          <span>{formatAmountCommas(totals.due)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. Four Dotted Signature Lines at Bottom & Footer note */}
                <div className="mt-20 pt-4">
                  <div className="grid grid-cols-4 gap-4 text-center text-xs font-medium text-slate-900 items-end">
                    <div>
                      <div className="border-b border-dotted border-slate-900 mb-1 mx-2"></div>
                      <span className="capitalize">{type === 'invoice' ? 'customer signature' : 'Customer Signature'}</span>
                    </div>
                    <div>
                      {shop.preparedBy ? (
                        <div className="text-[11px] font-bold text-slate-900 font-mono mb-0.5">
                          #{shop.preparedBy}#
                        </div>
                      ) : (
                        <div className="h-4"></div>
                      )}
                      <div className="border-b border-dotted border-slate-900 mb-1 mx-2"></div>
                      <span>Prepared by</span>
                    </div>
                    <div>
                      <div className="border-b border-dotted border-slate-900 mb-1 mx-2"></div>
                      <span>Store incharge</span>
                    </div>
                    <div>
                      <div className="border-b border-dotted border-slate-900 mb-1 mx-2"></div>
                      <span>Authorised by</span>
                    </div>
                  </div>
                  {/* Software developer line / footer text from shop config */}
                  <div className="text-center text-[10px] text-slate-600 mt-2 font-sans">
                    {shop.footerText || 'Software developed by ORS IT- 01732970999'}
                  </div>
                </div>
              </div>
            )}

            {/* ========== SPECIFIC SPLIT DELIVERY CHALLAN OR MANUAL STOCK OUT ========== */}
            {type === 'delivery_challan' && deliveryChallan && (() => {
              const isManualOut = deliveryChallan.outType === 'manual' || deliveryChallan.invoiceNo === 0;
              return (
              <div>
                <div className="flex justify-between items-start gap-4 mb-4 text-xs">
                  <div className="space-y-1 border border-slate-300 rounded p-2.5 w-1/2 bg-slate-50/50">
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                      {isManualOut ? 'প্রাপক / স্টক আউট বিবরণ (Issued To)' : 'মাল ডেলিভারি গ্রহীতা (Delivery To)'}
                    </p>
                    <p className="font-bold text-slate-900 text-sm">{deliveryChallan.custName}</p>
                    {deliveryChallan.address && <p className="text-slate-700">ঠিকানা: {deliveryChallan.address}</p>}
                    {deliveryChallan.phone && <p className="text-slate-700">মোবাইল: {deliveryChallan.phone}</p>}
                    {deliveryChallan.deal && (
                      <p className="text-slate-800 font-semibold bg-amber-50 px-1 py-0.5 rounded border border-amber-200 inline-block mt-0.5">
                        Cust. Deal: {deliveryChallan.deal}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 border border-slate-300 rounded p-2.5 w-1/2 text-right bg-slate-50/50">
                    <div
                      className={`inline-block text-white font-bold text-base px-3 py-0.5 rounded uppercase tracking-wider ${
                        isManualOut ? 'bg-amber-700' : 'bg-emerald-800'
                      }`}
                    >
                      {isManualOut ? 'MANUAL STOCK OUT (ম্যানুয়াল আউট)' : 'DELIVERY SLIP (ডেলিভারি চালান)'}
                    </div>
                    <p className="font-semibold text-slate-800">
                      {isManualOut ? 'ম্যানুয়াল নম্বর: ' : 'Challan No: '}
                      <span className="font-mono font-bold text-base text-emerald-900">
                        {isManualOut ? deliveryChallan.manualRefNo || deliveryChallan.challanNo : deliveryChallan.challanNo}
                      </span>
                    </p>
                    {!isManualOut ? (
                      <p className="text-slate-700">
                        Invoice Ref: <span className="font-mono font-bold">#{deliveryChallan.invoiceNo}</span>
                      </p>
                    ) : (
                      <p className="text-amber-800 font-semibold text-[11px]">
                        রেফারেন্স: চালানবিহীন ম্যানুয়াল স্টক আউট ({deliveryChallan.challanNo})
                      </p>
                    )}
                    <p className="text-slate-600 font-medium">
                      {isManualOut ? 'স্টক আউট তারিখ: ' : 'ডেলিভারি তারিখ: '}
                      {formatDateTimeBangla(deliveryChallan.date)}
                    </p>
                    {deliveryChallan.vehicleNo && deliveryChallan.vehicleNo !== '—' && (
                      <p className="text-slate-700 font-semibold">
                        গাড়ি / মাধ্যম: {deliveryChallan.vehicleNo}
                      </p>
                    )}
                    {deliveryChallan.driverName && deliveryChallan.driverName !== '—' && (
                      <p className="text-slate-600">
                        ড্রাইভার: {deliveryChallan.driverName} {deliveryChallan.driverPhone && deliveryChallan.driverPhone !== '—' ? `(${deliveryChallan.driverPhone})` : ''}
                      </p>
                    )}
                  </div>
                </div>

                {/* Items in this specific delivery */}
                <h4 className="font-bold text-slate-800 text-xs mb-1.5 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-emerald-700" />
                  {isManualOut
                    ? 'ম্যানুয়াল স্টক আউটকৃত মালের বিবরণ (Manual Stock Out Items):'
                    : 'বর্তমান ট্রিপে পাঠানো মালের বিবরণ (Items Dispatched in this Trip):'}
                </h4>
                <table className="w-full text-xs border-collapse border border-slate-400 mb-4">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-400 font-bold">
                      <th className="border border-slate-400 p-1.5 w-8 text-center">SL</th>
                      <th className="border border-slate-400 p-1.5 text-left">পণ্যের বিবরণ (Product)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-20">মাপ (Dim)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-16">বক্স (Box)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-16">পিস (Piece)</th>
                      <th className="border border-slate-400 p-1.5 text-right w-20">মোট SFT</th>
                      <th className="border border-slate-400 p-1.5 text-center w-24">মন্তব্য</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryChallan.items.map((it, idx) => (
                      <tr key={idx} className="border-b border-slate-300">
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{idx + 1}</td>
                        <td className="border border-slate-300 p-1.5 font-medium">{it.name}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono text-[11px]">{it.dim}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-emerald-800">
                          {formatQty(it.box)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-emerald-800">
                          {formatQty(it.piece)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono font-semibold">
                          {(it.isTile ? it.sft : it.piece).toFixed(2)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center text-slate-400 italic"></td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                      <td colSpan={3} className="border border-slate-400 p-1.5 text-right">
                        বর্তমান চালানে মোট =
                      </td>
                      <td className="border border-slate-400 p-1.5 text-center font-mono">
                        {formatQty(deliveryChallan.items.reduce((s, i) => s + (i.box || 0), 0))}
                      </td>
                      <td className="border border-slate-400 p-1.5 text-center font-mono">
                        {formatQty(deliveryChallan.items.reduce((s, i) => s + (i.piece || 0), 0))}
                      </td>
                      <td className="border border-slate-400 p-1.5 text-right font-mono">
                        {deliveryChallan.items
                          .reduce((s, i) => s + (i.isTile ? i.sft : i.piece), 0)
                          .toFixed(2)}
                      </td>
                      <td className="border border-slate-400 p-1.5"></td>
                    </tr>
                  </tbody>
                </table>

                {deliveryChallan.note && (
                  <div className="border border-slate-300 rounded p-2 text-xs bg-slate-50 mb-4">
                    <span className="font-bold text-slate-700">ডেলিভারি নোট: </span>
                    <span className="text-slate-800">{deliveryChallan.note}</span>
                  </div>
                )}

                <div className="border border-slate-300 rounded p-2 text-[10px] text-slate-600 bg-amber-50/40 mb-10 whitespace-pre-line">
                  {shop.note}
                </div>

                {/* 4 Signatures */}
                <div className="grid grid-cols-4 gap-4 mt-16 pt-3 text-center text-xs font-semibold text-slate-700">
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    মাল বুঝিয়া পাইলাম (গ্রহীতা)
                  </div>
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    ডেলিভারিম্যান / ড্রাইভার
                  </div>
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    স্টোর ইনচার্জ
                  </div>
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    অনুমোদিত স্বাক্ষর
                  </div>
                </div>
              </div>
              );
            })()}

            {/* ========== STOCK IN / VENDOR PURCHASE RECEIPT ========== */}
            {type === 'stock_in' && stockInRecord && (
              <div>
                <div className="text-center mb-4">
                  <h2 className="text-lg font-bold uppercase tracking-wider text-slate-800 border-b-2 border-slate-800 inline-block px-4 pb-1">
                    STOCK IN / VENDOR PURCHASE RECEIPT (স্টক ইন রশিদ)
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4 text-xs border border-slate-300 rounded p-3 bg-slate-50/50">
                  <div>
                    <span className="text-slate-500 block">ভেন্ডর / সরবরাহকারী:</span>
                    <span className="font-bold text-slate-900 text-sm">{stockInRecord.vendorName}</span>
                    <p className="text-slate-600 mt-1">ভেন্ডর চালান নং: <strong className="font-mono text-slate-800">{stockInRecord.vendorChallanNo || '—'}</strong></p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-600">রেফারেন্স / PO: <strong className="font-mono text-slate-900">{stockInRecord.referenceNo || '—'}</strong></p>
                    <p className="text-slate-600">তারিখ: <strong className="font-mono">{formatDateTimeBangla(stockInRecord.date)}</strong></p>
                    <p className="text-slate-600">রিসিভ করেছেন: <strong>{stockInRecord.receivedBy}</strong></p>
                  </div>
                </div>

                <table className="w-full text-xs border-collapse border border-slate-400 mb-4">
                  <thead>
                    <tr className="bg-slate-100 font-bold text-slate-800">
                      <th className="border border-slate-400 p-1.5 text-center w-8">SL</th>
                      <th className="border border-slate-400 p-1.5 text-left">পণ্য (Product)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-20">মাপ (Dim)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-14">Box</th>
                      <th className="border border-slate-400 p-1.5 text-center w-14">Piece</th>
                      <th className="border border-slate-400 p-1.5 text-right w-16">SFT</th>
                      <th className="border border-slate-400 p-1.5 text-right w-20">ক্রয় দর</th>
                      <th className="border border-slate-400 p-1.5 text-right w-24">মোট মূল্য</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockInRecord.items.map((it, idx) => (
                      <tr key={idx} className="border-b border-slate-300">
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{idx + 1}</td>
                        <td className="border border-slate-300 p-1.5 font-medium">{it.name}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono text-[11px]">{it.dim}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{formatQty(it.box)}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{formatQty(it.piece)}</td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono">{(it.isTile ? it.sft : it.piece).toFixed(2)}</td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono">{formatMoney(it.rate)}</td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono font-bold">{formatMoney(it.total)}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                      <td colSpan={3} className="border border-slate-400 p-1.5 text-right">সর্বমোট =</td>
                      <td className="border border-slate-400 p-1.5 text-center font-mono">{formatQty(stockInRecord.items.reduce((s, i) => s + (i.box || 0), 0))}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-mono">{formatQty(stockInRecord.items.reduce((s, i) => s + (i.piece || 0), 0))}</td>
                      <td className="border border-slate-400 p-1.5 text-right font-mono">{stockInRecord.items.reduce((s, i) => s + (i.isTile ? i.sft : i.piece), 0).toFixed(2)}</td>
                      <td className="border border-slate-400 p-1.5"></td>
                      <td className="border border-slate-400 p-1.5 text-right font-mono font-bold text-emerald-900">৳ {formatMoney(stockInRecord.totalAmount)}</td>
                    </tr>
                  </tbody>
                </table>

                {stockInRecord.note && (
                  <div className="border border-slate-300 rounded p-2 text-xs bg-slate-50 mb-6">
                    <span className="font-bold text-slate-700">নোট: </span>
                    <span className="text-slate-800">{stockInRecord.note}</span>
                  </div>
                )}

                <div className="flex justify-between mt-16 pt-3 text-xs font-semibold text-slate-700">
                  <div className="border-t border-dashed border-slate-400 w-44 text-center pt-1.5">
                    রিসিভ করেছেন (Store Incharge)
                  </div>
                  <div className="border-t border-dashed border-slate-400 w-44 text-center pt-1.5">
                    অনুমোদিত স্বাক্ষর (Authorised)
                  </div>
                </div>
              </div>
            )}

            {/* ========== ROUGH CHALLAN (NON-STOCK ESTIMATE) ========== */}
            {type === 'rough_challan' && roughChallan && (
              <div>
                <div className="flex justify-between items-start gap-4 mb-4 text-xs">
                  <div className="space-y-1 border border-slate-300 rounded p-2.5 w-1/2 bg-slate-50/50">
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                      ক্রেতা / পার্টি (Rough Estimate For)
                    </p>
                    <p className="font-bold text-slate-900 text-sm">{roughChallan.custName}</p>
                    {roughChallan.address && <p className="text-slate-700">ঠিকানা: {roughChallan.address}</p>}
                    {roughChallan.phone && <p className="text-slate-700">মোবাইল: {roughChallan.phone}</p>}
                  </div>

                  <div className="space-y-1 border border-slate-300 rounded p-2.5 w-1/2 text-right bg-slate-50/50">
                    <div className="inline-block bg-amber-700 text-white font-bold text-base px-3 py-0.5 rounded uppercase tracking-wider">
                      ROUGH CHALLAN (রাফ চালান)
                    </div>
                    <p className="font-semibold text-slate-800">
                      Rough No:{' '}
                      <span className="font-mono font-bold text-base text-amber-900">
                        {roughChallan.roughNo}
                      </span>
                    </p>
                    <p className="text-slate-600 font-medium">
                      তারিখ: {formatDateTimeBangla(roughChallan.date)}
                    </p>
                    <p className="text-[11px] font-semibold text-amber-800">
                      * আনুমানিক রাফ হিসাব (স্টক ও বকেয়ায় প্রভাব নেই)
                    </p>
                  </div>
                </div>

                <table className="w-full text-xs border-collapse border border-slate-400 mb-4">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-400 font-bold">
                      <th className="border border-slate-400 p-1.5 w-8 text-center">SL</th>
                      <th className="border border-slate-400 p-1.5 w-24 text-left">কোড</th>
                      <th className="border border-slate-400 p-1.5 text-left">পণ্যের নাম (Product)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-20">মাপ (Dim)</th>
                      <th className="border border-slate-400 p-1.5 text-center w-14">Box</th>
                      <th className="border border-slate-400 p-1.5 text-center w-14">Piece</th>
                      <th className="border border-slate-400 p-1.5 text-right w-18">SFT</th>
                      <th className="border border-slate-400 p-1.5 text-right w-20">দর</th>
                      <th className="border border-slate-400 p-1.5 text-right w-24">মোট (৳)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roughChallan.items.map((it, idx) => (
                      <tr key={idx} className="border-b border-slate-300">
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{idx + 1}</td>
                        <td className="border border-slate-300 p-1.5 font-mono font-semibold">{it.code || '—'}</td>
                        <td className="border border-slate-300 p-1.5 font-medium">{it.name}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono text-[11px]">{it.dim}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono font-bold">
                          {formatQty(it.box)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono font-bold">
                          {formatQty(it.piece)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono font-semibold text-blue-800">
                          {(it.isTile ? it.sft : it.piece).toFixed(2)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono">
                          {formatMoney(it.unit)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono font-bold text-emerald-900">
                          {formatMoney(it.total)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                      <td colSpan={4} className="border border-slate-400 p-1.5 text-right">
                        সর্বমোট (Total) =
                      </td>
                      <td className="border border-slate-400 p-1.5 text-center font-mono">
                        {formatQty(roughChallan.totalBox)}
                      </td>
                      <td className="border border-slate-400 p-1.5 text-center font-mono">
                        {formatQty(roughChallan.totalPiece)}
                      </td>
                      <td className="border border-slate-400 p-1.5 text-right font-mono text-blue-900">
                        {(roughChallan.totalSft || 0).toFixed(2)}
                      </td>
                      <td className="border border-slate-400 p-1.5"></td>
                      <td className="border border-slate-400 p-1.5 text-right font-mono text-emerald-900">
                        ৳ {formatMoney(roughChallan.totalAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {roughChallan.note && (
                  <div className="border border-slate-300 rounded p-2 text-xs bg-slate-50 mb-4">
                    <span className="font-bold text-slate-700">নোট: </span>
                    <span className="text-slate-800">{roughChallan.note}</span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4 mt-16 pt-3 text-center text-xs font-semibold text-slate-700">
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    ক্রেতার স্বাক্ষর
                  </div>
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    প্রস্তুতকারী ({roughChallan.createdBy})
                  </div>
                  <div className="border-t border-dashed border-slate-400 pt-1.5">
                    অনুমোদিত স্বাক্ষর
                  </div>
                </div>
              </div>
            )}

            {/* ========== MONEY RECEIPT ========== */}
            {type === 'receipt' && payment && (
              <div className="max-w-xl mx-auto py-4">
                <div className="text-center mb-6">
                  <h2 className="text-xl font-bold uppercase tracking-wider text-slate-800 border-b-2 border-slate-800 inline-block px-4 pb-1">
                    MONEY RECEIPT (টাকা জমার রশিদ)
                  </h2>
                </div>

                <div className="border border-slate-300 rounded-lg p-5 bg-slate-50/50 space-y-3.5 text-sm font-medium">
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-600">Receipt No:</span>
                    <span className="font-mono font-bold text-slate-900 text-base">#{payment.id}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-600">তারিখ ও সময়:</span>
                    <span className="font-semibold text-slate-800">{formatDateTimeBangla(payment.date)}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-600">গ্রাহকের নাম:</span>
                    <span className="font-bold text-slate-900 text-base">{payment.custName}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-600">জমার মাধ্যম:</span>
                    <span className="font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                      {payment.method}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2 text-base">
                    <span className="text-slate-800 font-bold">প্রাপ্ত টাকা (Received Amount):</span>
                    <span className="font-mono font-bold text-emerald-800 text-lg">
                      ৳ {formatMoney(payment.amount)}
                    </span>
                  </div>
                  {(payment.discount || 0) > 0 && (
                    <>
                      <div className="flex justify-between border-b border-slate-200 pb-2 text-sm">
                        <span className="text-amber-800 font-bold">ডিসকাউন্ট / ছাড় (Discount):</span>
                        <span className="font-mono font-bold text-amber-800">
                          ৳ {formatMoney(payment.discount || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between border-b-2 border-slate-400 pb-2 text-sm bg-emerald-50/70 px-2 py-1 rounded">
                        <span className="text-slate-900 font-bold">মোট সমন্বয় (Total Settled):</span>
                        <span className="font-mono font-bold text-slate-900">
                          ৳ {formatMoney((payment.amount || 0) + (payment.discount || 0))}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="border-b border-slate-200 pb-2 text-xs">
                    <span className="text-slate-600 block mb-0.5">কথায় (In Word):</span>
                    <span className="font-semibold text-slate-800 italic">
                      {(payment.amount || 0) > 0
                        ? inWords(payment.amount)
                        : 'শূন্য টাকা মাত্র (ডিসকাউন্ট দ্বারা সমন্বিত)'}
                    </span>
                  </div>
                  {payment.remark && (
                    <div className="border-b border-slate-200 pb-2 text-xs">
                      <span className="text-slate-600">মন্তব্য: </span>
                      <span className="text-slate-800">{payment.remark}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 text-sm">
                    <span className="text-rose-700 font-semibold">বর্তমান অবশিষ্ট বাকি (Current Balance):</span>
                    <span className="font-mono font-bold text-rose-800">
                      ৳ {formatMoney(StorageService.getCustomerBalance(payment.custId))}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between mt-16 pt-4 text-xs font-semibold text-slate-700">
                  <div className="border-t border-dashed border-slate-400 w-44 text-center pt-1.5">
                    Customer Signature
                  </div>
                  <div className="border-t border-dashed border-slate-400 w-44 text-center pt-1.5">
                    Authorised Signature
                  </div>
                </div>
              </div>
            )}

            {/* ========== REPORT PRINT VIEW ========== */}
            {type === 'report' && reportData && (
              <div>
                {/* 1. CUSTOMER TRANSACTION DETAIL PRINT (Matching transaction.jpg) */}
                {reportData.reportType === 'customer_transaction' ? (
                  <div>
                    <div className="flex items-center justify-between pb-2">
                      {shop.logoUrl ? (
                        <img src={shop.logoUrl} alt="Logo" className="w-16 h-14 object-contain rounded shrink-0" />
                      ) : (
                        <div className="w-16 shrink-0"></div>
                      )}
                      <div className="text-center grow">
                        <h1 className="text-2xl font-black uppercase tracking-wider text-slate-900">{shop.name || 'MOCCA TILES & FITTINGS'}</h1>
                        <p className="text-xs font-semibold text-slate-700 mt-0.5">{shop.address}</p>
                        <p className="text-xs font-semibold text-slate-700">{shop.phones}</p>
                        {shop.web && <p className="text-[11px] text-slate-600">{shop.web}</p>}
                      </div>
                      <div className="w-16 shrink-0"></div>
                    </div>

                    <div className="my-2 flex justify-center">
                      <div className="border border-slate-900 px-6 py-1 text-sm font-bold text-slate-900">
                        ক্রেতা (Customer) Transaction Detail
                      </div>
                    </div>

                    <div className="text-xs font-bold text-slate-900 mb-2 font-mono">
                      {reportData.customerHeader}
                    </div>

                    {reportData.blocks.map((block, bIdx) => (
                      <div key={bIdx} className="mb-4">
                        <table className="w-full text-xs border-collapse border border-slate-900">
                          <thead className="bg-white text-slate-900 font-bold border-b border-slate-900">
                            <tr>
                              {block.heads.map((h, hIdx) => (
                                <th
                                  key={hIdx}
                                  className={`border border-slate-900 p-1.5 ${
                                    h === 'SL'
                                      ? 'text-center w-10'
                                      : h === 'Debit' || h === 'Credit'
                                      ? 'text-right'
                                      : 'text-left'
                                  }`}
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-slate-400">
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`border border-slate-400 p-1.5 ${
                                      cIdx === 0
                                        ? 'text-center font-mono w-10'
                                        : cIdx === 5 || cIdx === 6
                                        ? 'text-right font-mono'
                                        : 'text-left'
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}

                    {/* Right Bottom Summary matching transaction.jpg */}
                    {reportData.totalsRight && (
                      <div className="flex justify-end mt-4">
                        <div className="w-64 font-mono text-xs">
                          <div className="flex justify-between py-1 font-bold text-slate-800">
                            <span>সর্বমোট ডে.</span>
                            <span>{reportData.totalsRight.debit}</span>
                          </div>
                          <div className="flex justify-between py-1 font-bold text-slate-800">
                            <span>সর্বমোট ক্রে.</span>
                            <span>{reportData.totalsRight.credit}</span>
                          </div>
                          <div className="border-t border-slate-900 my-1"></div>
                          <div className="flex justify-between py-1 font-black text-sm text-red-600">
                            <span>মোট বকেয়া</span>
                            <span>{reportData.totalsRight.due}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : reportData.reportType === 'stock_report' ? (
                  /* 2. STOCK REPORT PRINT (Matching stock report.jpg) */
                  <div>
                    <div className="flex items-center justify-between pb-1">
                      {shop.logoUrl ? (
                        <img src={shop.logoUrl} alt="Logo" className="w-16 h-14 object-contain rounded shrink-0" />
                      ) : (
                        <div className="w-16 shrink-0"></div>
                      )}
                      <div className="text-center grow">
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{shop.name || 'MOCCA TILES & FITTINGS'}</h1>
                        <p className="text-xs font-semibold text-slate-700 mt-0.5">{shop.address}</p>
                        {shop.phones && <p className="text-xs font-semibold text-slate-700">{shop.phones}</p>}
                        {shop.web && <p className="text-[11px] text-slate-600">{shop.web}</p>}
                        <h2 className="text-base font-bold text-slate-900 mt-2">{reportData.supplierName}</h2>
                        <p className="text-xs text-slate-600">Stock Date: {reportData.stockDate}</p>
                      </div>
                      <div className="w-16 shrink-0"></div>
                    </div>

                    <div className="flex justify-end text-[11px] text-slate-700 font-mono mb-1">
                      | Print Date : {reportData.printDate}
                    </div>

                    {reportData.blocks.map((block, bIdx) => (
                      <div key={bIdx} className="mb-4">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b-2 border-slate-800 text-slate-900 font-bold text-left">
                              {block.heads.map((h, hIdx) => (
                                <th
                                  key={hIdx}
                                  className={`py-1.5 px-2 ${
                                    h === 'GradeName'
                                      ? 'text-center'
                                      : h === 'Closing Cartoon|Pcs' || h === 'Stock(Sft)'
                                      ? 'text-left'
                                      : 'text-left'
                                  }`}
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`py-1.5 px-2 ${
                                      cIdx === 0
                                        ? 'text-left font-mono font-medium text-slate-800'
                                        : cIdx === 3
                                        ? 'text-center font-bold text-slate-800'
                                        : 'text-left'
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                            {block.total && (
                              <tr className="font-bold border-t-2 border-slate-800 bg-slate-50">
                                {block.total.map((tCell, tIdx) => (
                                  <td
                                    key={tIdx}
                                    className={`py-1.5 px-2 ${tIdx === 3 ? 'text-center' : 'text-left'}`}
                                  >
                                    {tCell}
                                  </td>
                                ))}
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    ))}

                    {/* Stock Summary Box */}
                    {reportData.summary && (
                      <div className="flex justify-end mt-4">
                        <div className="w-80 border border-slate-400 rounded p-2.5 bg-slate-50 text-xs font-mono space-y-1">
                          {reportData.summary.map(([label, val], sIdx) => (
                            <div key={sIdx} className="flex justify-between border-b border-slate-200 pb-1">
                              <span className="font-medium text-slate-600">{label}:</span>
                              <span className="font-bold text-slate-900">{val}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* 3. STANDARD REPORT VIEW */
                  <div>
                    <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-300">
                      {shop.logoUrl ? (
                        <img src={shop.logoUrl} alt="Logo" className="w-16 h-14 object-contain rounded shrink-0" />
                      ) : (
                        <div className="w-16 shrink-0"></div>
                      )}
                      <div className="text-center grow">
                        <h1 className="text-xl sm:text-2xl font-black uppercase text-slate-900">{shop.name || 'MOCCA TILES & FITTINGS'}</h1>
                        <p className="text-xs text-slate-700">{shop.address}</p>
                        <p className="text-xs text-slate-700">{shop.phones}</p>
                        {shop.web && <p className="text-[11px] text-slate-600">{shop.web}</p>}
                      </div>
                      <div className="w-16 shrink-0"></div>
                    </div>

                    <div className="text-center mb-4">
                      <h2 className="text-xl font-bold uppercase tracking-wider text-slate-800 border-b-2 border-slate-700 inline-block px-4 pb-1">
                        {reportData.title}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1 font-semibold">{reportData.period}</p>
                    </div>

                    {reportData.info && reportData.info.length > 0 && (
                      <div className="mb-3 text-xs font-semibold text-slate-800 space-y-0.5 bg-slate-50 p-2 rounded border border-slate-200">
                        {reportData.info.map((inf, i) => (
                          <p key={i}>{inf}</p>
                        ))}
                      </div>
                    )}

                    {/* Report Data Blocks */}
                    {reportData.blocks.map((block, bIdx) => (
                      <div key={bIdx} className="mb-6">
                        {block.caption && (
                          <h3 className="text-sm font-bold text-slate-800 bg-slate-200 px-2 py-1 rounded-t border-t border-x border-slate-300 inline-block">
                            {block.caption}
                          </h3>
                        )}
                        <table className="w-full text-xs border-collapse border border-slate-400">
                          <thead>
                            <tr className="bg-slate-100 font-bold text-slate-800 border-b border-slate-400">
                              {block.heads.map((h, hIdx) => (
                                <th key={hIdx} className="border border-slate-400 p-1.5 text-center">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-slate-300">
                                {row.map((cell, cIdx) => {
                                  const isDealerDue = reportData.reportType === 'dealer_due';
                                  const cellAlignClass = isDealerDue
                                    ? cIdx === 0
                                      ? 'text-center font-mono w-28'
                                      : cIdx === 1
                                      ? 'text-left font-semibold text-slate-900'
                                      : 'text-right font-mono font-bold text-rose-800 w-32'
                                    : cIdx === 0
                                    ? 'text-center font-mono w-10'
                                    : cIdx >= row.length - 2
                                    ? 'text-right font-mono font-medium'
                                    : 'text-left';
                                  return (
                                    <td
                                      key={cIdx}
                                      className={`border border-slate-300 p-1.5 ${cellAlignClass}`}
                                    >
                                      {cell}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                            {block.total && (
                              <tr className="bg-slate-100 font-bold border-t-2 border-slate-500">
                                {block.total.map((tCell, tIdx) => {
                                  const isDealerDue = reportData.reportType === 'dealer_due';
                                  const totalAlignClass = isDealerDue
                                    ? tIdx === block.total!.length - 1
                                      ? 'text-right font-mono text-rose-800'
                                      : 'text-right'
                                    : tIdx >= block.total!.length - 2
                                    ? 'text-right font-mono'
                                    : 'text-left';
                                  return (
                                    <td
                                      key={tIdx}
                                      className={`border border-slate-400 p-1.5 ${totalAlignClass}`}
                                    >
                                      {tCell}
                                    </td>
                                  );
                                })}
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    ))}

                    {/* Summary Box */}
                    {reportData.summary && reportData.summary.length > 0 && (
                      <div className="flex justify-end mt-4">
                        <div className="w-72 border-2 border-slate-700 rounded p-3 bg-slate-50 text-xs font-mono space-y-1.5 shadow-sm">
                          {reportData.summary.map(([label, val], sIdx) => (
                            <div key={sIdx} className="flex justify-between border-b border-slate-200 pb-1">
                              <span className="font-semibold text-slate-700">{label}:</span>
                              <span className="font-bold text-slate-900">{val}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Report Signatures & Shop Footer Note */}
                <div className="mt-12 pt-4">
                  <div className="grid grid-cols-3 gap-4 text-center text-xs font-medium text-slate-900 items-end">
                    <div>
                      <div className="border-b border-dotted border-slate-800 mb-1 mx-4"></div>
                      <span>Customer / Checker</span>
                    </div>
                    <div>
                      {shop.preparedBy ? (
                        <div className="text-[11px] font-bold text-slate-900 font-mono mb-0.5">
                          #{shop.preparedBy}#
                        </div>
                      ) : (
                        <div className="h-4"></div>
                      )}
                      <div className="border-b border-dotted border-slate-800 mb-1 mx-4"></div>
                      <span>Prepared by</span>
                    </div>
                    <div>
                      <div className="border-b border-dotted border-slate-800 mb-1 mx-4"></div>
                      <span>Authorised by</span>
                    </div>
                  </div>
                  <div className="text-center text-[10px] text-slate-600 mt-3 font-sans">
                    {shop.footerText || 'Software developed by ORS IT- 01732970999'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
