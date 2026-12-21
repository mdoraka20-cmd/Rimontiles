import React, { useMemo, useState } from 'react';
import {
  AppUser,
  Customer,
  Product,
  RoughChallan,
  RoughChallanItem,
} from '../types';
import { StorageService } from '../services/storage';
import {
  formatMoney,
  formatQty,
  getNowLocalTimeStr,
  getTodayLocalDateStr,
  parseNum,
} from '../utils/numberWords';
import { ProductSearchSelect } from './ProductSearchSelect';
import {
  Check,
  ClipboardList,
  Dices,
  Edit3,
  FileSpreadsheet,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

interface RoughChallanViewProps {
  products: Product[];
  customers: Customer[];
  roughChallans: RoughChallan[];
  currentUser: AppUser;
  onSaveRoughChallan: (challan: RoughChallan, printAfter?: boolean) => void;
  onDeleteRoughChallan: (id: number) => void;
  onPrintRoughChallan: (challan: RoughChallan) => void;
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

const round2 = (n: number) => Math.round((n || 0) * 100) / 100;

export const RoughChallanView: React.FC<RoughChallanViewProps> = ({
  products,
  customers,
  roughChallans,
  currentUser,
  onSaveRoughChallan,
  onDeleteRoughChallan,
  onPrintRoughChallan,
  onPrintReport,
  onRequireAdminAuth,
}) => {
  // Header state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [roughNo, setRoughNo] = useState<string>(() => StorageService.generateRandomRoughNo());
  const [date, setDate] = useState<string>(() => getTodayLocalDateStr());
  const [custName, setCustName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [items, setItems] = useState<RoughChallanItem[]>([]);

  // Line entry state
  const [selectedProductId, setSelectedProductId] = useState<number | string | null>(null);
  const [itemBox, setItemBox] = useState<string>('');
  const [itemPiece, setItemPiece] = useState<string>('');
  const [itemSft, setItemSft] = useState<string>('');
  const [itemRate, setItemRate] = useState<string>('');
  const [itemTotal, setItemTotal] = useState<string>('');

  // History filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterDateFrom, setFilterDateFrom] = useState<string>('');
  const [filterDateTo, setFilterDateTo] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(selectedProductId)) || null,
    [products, selectedProductId]
  );

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMsg({ text, type });
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const clearEntry = () => {
    setSelectedProductId(null);
    setItemBox('');
    setItemPiece('');
    setItemSft('');
    setItemRate('');
    setItemTotal('');
  };

  const resetChallanForm = () => {
    setEditingId(null);
    setRoughNo(StorageService.generateRandomRoughNo());
    setDate(getTodayLocalDateStr());
    setCustName('');
    setPhone('');
    setAddress('');
    setNote('');
    setItems([]);
    clearEntry();
  };

  const handleSelectCustomerName = (val: string) => {
    setCustName(val);
    const match = customers.find((c) => c.name.trim().toLowerCase() === val.trim().toLowerCase());
    if (match) {
      if (!phone) setPhone(match.phone || '');
      if (!address) setAddress(match.address || '');
    }
  };

  const calculateItemValues = (prod: Product, box: number, piece: number, rate: number) => {
    if (prod.isTile) {
      const sft = round2(
        box * (prod.sftPack || 0) +
          (prod.qtyPack > 0 ? (piece * (prod.sftPack || 0)) / prod.qtyPack : 0)
      );
      const total = round2(sft * rate);
      setItemSft(sft.toFixed(2));
      setItemTotal(total.toFixed(2));
    } else {
      const total = round2(piece * rate);
      setItemSft('0.00');
      setItemTotal(total.toFixed(2));
    }
  };

  const handleProductChange = (prod: Product | null) => {
    if (!prod) {
      clearEntry();
      return;
    }
    setSelectedProductId(prod.id);
    const rateVal = prod.price || prod.rate || 0;
    setItemRate(String(rateVal));
    if (prod.isTile) {
      setItemBox('1');
      setItemPiece('0');
      const sft = round2(prod.sftPack || 0);
      setItemSft(sft.toFixed(2));
      setItemTotal(round2(sft * rateVal).toFixed(2));
    } else {
      setItemBox('0');
      setItemPiece('1');
      setItemSft('0.00');
      setItemTotal(round2(1 * rateVal).toFixed(2));
    }
  };

  const handleBoxPieceChange = (boxStr: string, pieceStr: string) => {
    setItemBox(boxStr);
    setItemPiece(pieceStr);
    if (!selectedProduct) return;
    calculateItemValues(selectedProduct, parseNum(boxStr), parseNum(pieceStr), parseNum(itemRate));
  };

  const handleSftChange = (sftStr: string) => {
    setItemSft(sftStr);
    if (!selectedProduct || !selectedProduct.isTile || selectedProduct.sftPack <= 0 || selectedProduct.qtyPack <= 0) {
      return;
    }
    const sftVal = parseNum(sftStr);
    const rateVal = parseNum(itemRate);
    const perPiece = selectedProduct.sftPack / selectedProduct.qtyPack;
    const pieces = sftVal <= 0 ? 0 : Math.max(0, Math.ceil(sftVal / perPiece - 0.02));
    const box = Math.floor(pieces / selectedProduct.qtyPack);
    const piece = pieces - box * selectedProduct.qtyPack;

    setItemBox(formatQty(box));
    setItemPiece(formatQty(piece));

    const actualSft = round2(box * selectedProduct.sftPack + piece * perPiece);
    setItemTotal(round2(actualSft * rateVal).toFixed(2));
  };

  const handleRateChange = (rateStr: string) => {
    setItemRate(rateStr);
    if (!selectedProduct) return;
    const rateVal = parseNum(rateStr);
    const total = selectedProduct.isTile
      ? round2(parseNum(itemSft) * rateVal)
      : round2(parseNum(itemPiece) * rateVal);
    setItemTotal(total.toFixed(2));
  };

  const handleAddItem = () => {
    if (!selectedProduct) {
      showToast('প্রথমে কোড বা নাম দিয়ে একটি পণ্য নির্বাচন করুন।', 'error');
      return;
    }
    const b = parseNum(itemBox);
    const pc = parseNum(itemPiece);
    const sftVal = selectedProduct.isTile ? parseNum(itemSft) : 0;
    if (b <= 0 && pc <= 0 && sftVal <= 0) {
      showToast('Box, Piece অথবা SFT এর পরিমাণ দিন।', 'error');
      return;
    }

    const rateVal = parseNum(itemRate);
    const totalVal = parseNum(itemTotal);

    const newItem: RoughChallanItem = {
      productId: selectedProduct.id,
      code: selectedProduct.code || '',
      name: selectedProduct.name,
      dim: selectedProduct.isTile
        ? `${selectedProduct.w.toFixed(2)} X ${selectedProduct.h.toFixed(2)}`
        : '0.00 X 0.00',
      box: round2(b),
      piece: round2(pc),
      sft: round2(sftVal),
      unit: round2(rateVal),
      total: round2(totalVal),
      isTile: selectedProduct.isTile,
    };

    const existingIdx = items.findIndex((i) => i.productId === selectedProduct.id);
    if (existingIdx >= 0) {
      // Update existing row instead of duplicating same product code
      const updated = [...items];
      updated[existingIdx] = newItem;
      setItems(updated);
      showToast(`"${selectedProduct.code || selectedProduct.name}" এর পরিমাণ আপডেট করা হয়েছে।`);
    } else {
      setItems((prev) => [...prev, newItem]);
    }
    clearEntry();
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const totals = useMemo(() => {
    return items.reduce(
      (acc, it) => ({
        totalBox: round2(acc.totalBox + (it.box || 0)),
        totalPiece: round2(acc.totalPiece + (it.piece || 0)),
        totalSft: round2(acc.totalSft + (it.isTile ? it.sft || 0 : 0)),
        totalAmount: round2(acc.totalAmount + (it.total || 0)),
      }),
      { totalBox: 0, totalPiece: 0, totalSft: 0, totalAmount: 0 }
    );
  }, [items]);

  const handleSave = (printAfter: boolean) => {
    if (items.length === 0) {
      showToast('অন্তত একটি পণ্য রাফ চালানে যুক্ত করুন।', 'error');
      return;
    }

    const cleanRoughNo = roughNo.trim() || StorageService.generateRandomRoughNo();
    const existing = editingId ? roughChallans.find((c) => c.id === editingId) : undefined;

    const challan: RoughChallan = {
      id: editingId || StorageService.nextRoughChallanId(),
      roughNo: cleanRoughNo,
      date: existing
        ? `${date} ${existing.date.slice(11) || getNowLocalTimeStr()}`
        : `${date} ${getNowLocalTimeStr()}`,
      custName: custName.trim() || 'ক্যাশ / রাফ ক্রেতা',
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
      items,
      totalBox: totals.totalBox,
      totalPiece: totals.totalPiece,
      totalSft: totals.totalSft,
      totalAmount: totals.totalAmount,
      createdBy: existing?.createdBy || currentUser?.name || currentUser?.username || 'User',
    };

    onSaveRoughChallan(challan, printAfter);
    showToast(
      `রাফ চালান ${challan.roughNo} সফলভাবে সংরক্ষিত হয়েছে (লাইভ স্টকে কোনো প্রভাব পড়েনি)।`
    );
    resetChallanForm();
  };

  const handleLoadForEdit = (ch: RoughChallan) => {
    setEditingId(ch.id);
    setRoughNo(ch.roughNo);
    setDate((ch.date || '').slice(0, 10) || getTodayLocalDateStr());
    setCustName(ch.custName || '');
    setPhone(ch.phone || '');
    setAddress(ch.address || '');
    setNote(ch.note || '');
    setItems(ch.items || []);
    clearEntry();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (ch: RoughChallan) => {
    const exec = () => {
      onDeleteRoughChallan(ch.id);
      if (editingId === ch.id) resetChallanForm();
      showToast(`রাফ চালান ${ch.roughNo} মুছে ফেলা হয়েছে।`);
    };
    if (currentUser?.role !== 'admin' && onRequireAdminAuth) {
      onRequireAdminAuth(
        `রাফ চালান ${ch.roughNo} ডিলিট`,
        exec,
        `ক্রেতা: ${ch.custName} | মোট SFT: ${ch.totalSft.toFixed(2)} | মূল্য: ৳ ${formatMoney(ch.totalAmount)}`
      );
    } else {
      exec();
    }
  };

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roughChallans.filter((ch) => {
      const d = (ch.date || '').slice(0, 10);
      if (filterDateFrom && d < filterDateFrom) return false;
      if (filterDateTo && d > filterDateTo) return false;
      if (!q) return true;
      const inItems = (ch.items || []).some(
        (it) =>
          (it.code || '').toLowerCase().includes(q) ||
          (it.name || '').toLowerCase().includes(q)
      );
      return (
        ch.roughNo.toLowerCase().includes(q) ||
        ch.custName.toLowerCase().includes(q) ||
        (ch.phone || '').toLowerCase().includes(q) ||
        inItems
      );
    });
  }, [roughChallans, searchQuery, filterDateFrom, filterDateTo]);

  const historyTotals = useMemo(() => {
    return filteredHistory.reduce(
      (acc, ch) => ({
        box: round2(acc.box + (ch.totalBox || 0)),
        piece: round2(acc.piece + (ch.totalPiece || 0)),
        sft: round2(acc.sft + (ch.totalSft || 0)),
        amount: round2(acc.amount + (ch.totalAmount || 0)),
      }),
      { box: 0, piece: 0, sft: 0, amount: 0 }
    );
  }, [filteredHistory]);

  const handlePrintSummaryReport = () => {
    onPrintReport({
      title: 'ROUGH CHALLAN SUMMARY REPORT (রাফ চালান রিপোর্ট)',
      period: `সময়কাল: ${filterDateFrom || 'শুরু'} থেকে ${filterDateTo || 'আজ'}`,
      info: [
        'নোট: রাফ চালান শুধুমাত্র আনুমানিক হিসাব ও মাপের জন্য — লাইভ স্টক বা বকেয়া হিসাবে যুক্ত নয়।',
        `মোট রাফ চালান: ${filteredHistory.length} টি`,
      ],
      blocks: [
        {
          caption: 'সংরক্ষিত রাফ চালানের তালিকা (Non-Stock Rough Challans)',
          heads: [
            'SL',
            'রাফ নং (Rough No)',
            'তারিখ',
            'ক্রেতা / পার্টি',
            'আইটেম',
            'মোট Box',
            'মোট Piece',
            'মোট SFT',
            'আনুমানিক মূল্য (৳)',
          ],
          rows: filteredHistory.map((ch, idx) => [
            String(idx + 1),
            ch.roughNo,
            (ch.date || '').slice(0, 16),
            ch.custName + (ch.phone ? ` (${ch.phone})` : ''),
            `${(ch.items || []).length} টি`,
            formatQty(ch.totalBox),
            formatQty(ch.totalPiece),
            (ch.totalSft || 0).toFixed(2),
            `৳ ${formatMoney(ch.totalAmount)}`,
          ]),
          total: [
            '',
            'সর্বমোট =',
            '',
            '',
            `${filteredHistory.length} টি`,
            formatQty(historyTotals.box),
            formatQty(historyTotals.piece),
            historyTotals.sft.toFixed(2),
            `৳ ${formatMoney(historyTotals.amount)}`,
          ],
        },
      ],
      summary: [
        ['মোট রাফ চালান সংখ্যা', `${filteredHistory.length} টি`],
        ['সর্বমোট বক্স / পিস', `${formatQty(historyTotals.box)} Box | ${formatQty(historyTotals.piece)} Pcs`],
        ['সর্বমোট SFT', `${historyTotals.sft.toFixed(2)} SFT`],
        ['সর্বমোট আনুমানিক মূল্য', `৳ ${formatMoney(historyTotals.amount)}`],
      ],
    });
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 text-xs">
      {/* Header Banner */}
      <div className="bg-white border border-slate-300 rounded-lg p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-700">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                রাফ চালান তৈরি ও রিপোর্ট (Rough Challan)
              </h2>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                NON-STOCK • স্টকে হিট করবে না
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              পণ্য কোড নির্বাচন করে Box, Piece ও SFT হিসাবসহ র‍্যান্ডম নম্বরে রাফ চালান ও রিপোর্ট প্রিন্ট করুন
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetChallanForm}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            নতুন রাফ চালান
          </button>
          <button
            type="button"
            onClick={handlePrintSummaryReport}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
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

      {/* Rough Challan Builder Card */}
      <div className="bg-white border border-slate-300 rounded-lg p-4 sm:p-5 shadow-2xs space-y-4">
        {/* Challan Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">র‍্যান্ডম রাফ নং (Rough No) :</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={roughNo}
                onChange={(e) => setRoughNo(e.target.value)}
                className="flex-1 bg-amber-50/70 border border-amber-300 rounded px-2.5 py-1.5 font-mono font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => setRoughNo(StorageService.generateRandomRoughNo())}
                title="নতুন র‍্যান্ডম নম্বর তৈরি করুন"
                className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded font-bold cursor-pointer shrink-0 inline-flex items-center gap-1"
              >
                <Dices className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">তারিখ (Date) :</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">ক্রেতা / পার্টির নাম :</label>
            <input
              type="text"
              list="rough-challan-customers"
              value={custName}
              onChange={(e) => handleSelectCustomerName(e.target.value)}
              placeholder="নাম লিখুন বা বাছুন (ঐচ্ছিক)"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-medium"
            />
            <datalist id="rough-challan-customers">
              {customers.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">মোবাইল নম্বর :</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 font-mono text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">ঠিকানা / নোট :</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="সাইট বা ঠিকানা"
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
            />
          </div>
        </div>

        {/* Product Code Selector & Box/Piece/Sft Auto-calc Bar */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800">
              পণ্য কোড সিলেক্ট করে বক্স / পিস / SFT যোগ করুন (স্টক কমবে না):
            </span>
            {selectedProduct && (
              <span className="text-[11px] font-mono text-slate-600">
                প্যাক: {selectedProduct.qtyPack} Pcs / {selectedProduct.sftPack} SFT | বর্তমান স্টক (শুধু তথ্য):{' '}
                <strong>{selectedProduct.stockBox || 0} Box</strong>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
            <div className="lg:col-span-5 space-y-1">
              <label className="block font-semibold text-slate-700">পণ্য কোড / নাম (Code Search) :</label>
              <ProductSearchSelect
                products={products}
                selectedProductId={selectedProductId}
                onSelectProduct={handleProductChange}
                addedProductIds={items.map((i) => i.productId)}
                addedProductCodes={items.map((i) => i.code.toLowerCase()).filter(Boolean)}
                placeholder="পণ্য কোড বা নাম লিখুন..."
              />
            </div>

            <div className="lg:col-span-1 space-y-1">
              <label className="block font-semibold text-slate-700">বক্স (Box)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={itemBox}
                onChange={(e) => handleBoxPieceChange(e.target.value, itemPiece)}
                placeholder="0"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-slate-900 text-center"
              />
            </div>

            <div className="lg:col-span-1 space-y-1">
              <label className="block font-semibold text-slate-700">পিস (Pcs)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={itemPiece}
                onChange={(e) => handleBoxPieceChange(itemBox, e.target.value)}
                placeholder="0"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-slate-900 text-center"
              />
            </div>

            <div className="lg:col-span-1 space-y-1">
              <label className="block font-semibold text-slate-700">SFT</label>
              <input
                type="number"
                step="any"
                min="0"
                value={itemSft}
                disabled={selectedProduct ? !selectedProduct.isTile : false}
                onChange={(e) => handleSftChange(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono font-bold text-blue-800 text-right disabled:bg-slate-100"
              />
            </div>

            <div className="lg:col-span-1 space-y-1">
              <label className="block font-semibold text-slate-700">দর (Rate)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={itemRate}
                onChange={(e) => handleRateChange(e.target.value)}
                placeholder="0"
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 font-mono text-slate-900 text-right"
              />
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label className="block font-semibold text-slate-700">মোট (Total ৳)</label>
              <input
                type="text"
                readOnly
                value={itemTotal}
                placeholder="0.00"
                className="w-full bg-slate-100 border border-slate-300 rounded px-2 py-1 font-mono font-bold text-emerald-800 text-right"
              />
            </div>

            <div className="lg:col-span-1">
              <button
                type="button"
                onClick={handleAddItem}
                className="w-full px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                যোগ
              </button>
            </div>
          </div>
        </div>

        {/* Rough Challan Items Table */}
        <div className="overflow-x-auto border border-slate-300 rounded-lg">
          <table className="w-full min-w-[700px] text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
              <tr>
                <th className="p-2 text-center w-10">SL</th>
                <th className="p-2 w-28">কোড (Code)</th>
                <th className="p-2">পণ্যের নাম (Product)</th>
                <th className="p-2 text-center w-24">মাপ (Dim)</th>
                <th className="p-2 text-center w-20">বক্স (Box)</th>
                <th className="p-2 text-center w-20">পিস (Pcs)</th>
                <th className="p-2 text-right w-24">মোট SFT</th>
                <th className="p-2 text-right w-24">দর (Rate)</th>
                <th className="p-2 text-right w-28">মোট (Total ৳)</th>
                <th className="p-2 text-center w-14">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it, idx) => (
                <tr key={`${it.productId}-${idx}`} className="hover:bg-slate-50">
                  <td className="p-2 text-center font-mono text-slate-600">{idx + 1}</td>
                  <td className="p-2 font-mono font-bold text-slate-800">{it.code || '—'}</td>
                  <td className="p-2 font-semibold text-slate-900">{it.name}</td>
                  <td className="p-2 text-center font-mono text-slate-600">{it.dim}</td>
                  <td className="p-2 text-center font-mono font-bold text-slate-900">{formatQty(it.box)}</td>
                  <td className="p-2 text-center font-mono font-bold text-slate-900">{formatQty(it.piece)}</td>
                  <td className="p-2 text-right font-mono font-bold text-blue-800">
                    {(it.isTile ? it.sft : it.piece).toFixed(2)}
                  </td>
                  <td className="p-2 text-right font-mono text-slate-700">{formatMoney(it.unit)}</td>
                  <td className="p-2 text-right font-mono font-bold text-emerald-800">
                    ৳ {formatMoney(it.total)}
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-1 text-slate-400 hover:text-rose-700 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-slate-400">
                    এখনো কোনো পণ্য যোগ করা হয়নি — উপরের সার্চ বক্স থেকে পণ্য কোড বেছে নিন
                  </td>
                </tr>
              )}
            </tbody>
            {items.length > 0 && (
              <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <tr>
                  <td colSpan={4} className="p-2 text-right">
                    মোট হিসাব =
                  </td>
                  <td className="p-2 text-center font-mono">{formatQty(totals.totalBox)}</td>
                  <td className="p-2 text-center font-mono">{formatQty(totals.totalPiece)}</td>
                  <td className="p-2 text-right font-mono text-blue-900">{totals.totalSft.toFixed(2)}</td>
                  <td className="p-2"></td>
                  <td className="p-2 text-right font-mono text-emerald-900">
                    ৳ {formatMoney(totals.totalAmount)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Note & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="রাফ চালানের নোট / মন্তব্য (ঐচ্ছিক)"
            className="flex-1 min-w-[220px] bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              {editingId ? 'রাফ চালান আপডেট' : 'রাফ চালান সংরক্ষণ'}
            </button>

            <button
              type="button"
              onClick={() => handleSave(true)}
              className="px-5 py-2 bg-teal-800 hover:bg-teal-700 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              সংরক্ষণ ও প্রিন্ট (Save + Print)
            </button>
          </div>
        </div>
      </div>

      {/* Saved Rough Challans History & Report Filter */}
      <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden">
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-slate-800 text-sm">
              সংরক্ষিত রাফ চালান তালিকা ও রিপোর্ট ({filteredHistory.length} টি)
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold">
              <span className="text-slate-700">Box: {formatQty(historyTotals.box)}</span>
              <span className="text-slate-700">Pcs: {formatQty(historyTotals.piece)}</span>
              <span className="text-blue-800">SFT: {historyTotals.sft.toFixed(2)}</span>
              <span className="text-emerald-800">মোট: ৳ {formatMoney(historyTotals.amount)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="রাফ নং (RC-...), ক্রেতা, মোবাইল বা পণ্য কোড দিয়ে খুঁজুন..."
                className="w-full bg-white border border-slate-300 rounded pl-8 pr-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-1 font-mono text-[11px]"
              />
              <span className="text-slate-500">—</span>
              <input
                type="date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-1 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  const t = getTodayLocalDateStr();
                  setFilterDateFrom(t);
                  setFilterDateTo(t);
                }}
                className="px-2 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[11px] font-semibold cursor-pointer"
              >
                আজকের
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilterDateFrom('');
                  setFilterDateTo('');
                  setSearchQuery('');
                }}
                className="px-2 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded text-[11px] font-semibold cursor-pointer"
              >
                সব দেখুন
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full min-w-[760px] text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 sticky top-0">
              <tr>
                <th className="p-2.5 w-28">রাফ নং</th>
                <th className="p-2.5 w-32">তারিখ</th>
                <th className="p-2.5">ক্রেতা / পার্টি</th>
                <th className="p-2.5 text-center w-20">আইটেম</th>
                <th className="p-2.5 text-center w-20">বক্স</th>
                <th className="p-2.5 text-center w-20">পিস</th>
                <th className="p-2.5 text-right w-24">মোট SFT</th>
                <th className="p-2.5 text-right w-28">মূল্য (৳)</th>
                <th className="p-2.5 text-center w-28">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.map((ch) => (
                <tr key={ch.id} className="hover:bg-slate-50 transition">
                  <td className="p-2.5 font-mono font-bold text-amber-800">{ch.roughNo}</td>
                  <td className="p-2.5 font-mono text-slate-600">{(ch.date || '').slice(0, 16)}</td>
                  <td className="p-2.5 font-semibold text-slate-900">
                    {ch.custName}
                    {ch.phone ? <span className="text-slate-500 font-mono font-normal ml-1.5">({ch.phone})</span> : ''}
                  </td>
                  <td className="p-2.5 text-center font-mono text-slate-700">{(ch.items || []).length} টি</td>
                  <td className="p-2.5 text-center font-mono font-bold">{formatQty(ch.totalBox)}</td>
                  <td className="p-2.5 text-center font-mono font-bold">{formatQty(ch.totalPiece)}</td>
                  <td className="p-2.5 text-right font-mono font-bold text-blue-800">
                    {(ch.totalSft || 0).toFixed(2)}
                  </td>
                  <td className="p-2.5 text-right font-mono font-bold text-emerald-800">
                    ৳ {formatMoney(ch.totalAmount)}
                  </td>
                  <td className="p-2.5 text-center">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleLoadForEdit(ch)}
                        title="এডিট করুন"
                        className="p-1 text-slate-500 hover:text-emerald-700 hover:bg-slate-200 rounded cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintRoughChallan(ch)}
                        title="রাফ চালান প্রিন্ট"
                        className="p-1 text-slate-700 hover:text-emerald-700 hover:bg-slate-200 rounded cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ch)}
                        title="ডিলিট করুন"
                        className="p-1 text-slate-400 hover:text-rose-700 hover:bg-rose-100 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredHistory.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    কোনো রাফ চালান রেকর্ড পাওয়া যায়নি
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
