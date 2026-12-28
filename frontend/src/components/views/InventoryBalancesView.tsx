'use client';

import React, { useState, useEffect } from 'react';
import { 
  Boxes, 
  ArrowLeftRight, 
  SlidersHorizontal, 
  AlertTriangle, 
  Package, 
  MapPin, 
  History, 
  Plus, 
  Search,
  CheckCircle2,
  TrendingDown,
  Warehouse,
  Truck,
  RotateCcw,
  Minus,
  Loader2,
  Check,
  Send
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { InventoryBalance, Part, StockLocation, StockTransfer, User } from '@/lib/types';
import { api } from '@/lib/api';
import { showToast } from '@/components/Toast';

interface InventoryBalancesViewProps {
  initialTab?: 'balances' | 'transfers';
  initialLowStockOnly?: boolean;
  lang: Language;
  currentUser: User | null;
  onDataChanged?: () => void;
}

interface DispatchItem {
  part_id: number;
  part_name: string;
  part_code: string;
  available: number;
  quantity: number;
}

export const InventoryBalancesView: React.FC<InventoryBalancesViewProps> = ({ initialTab = 'balances', initialLowStockOnly = false, lang, currentUser, onDataChanged }) => {
  const t = translations[lang];

  const canTransfer = !!(currentUser?.is_super_admin || currentUser?.role === 'super_admin' || currentUser?.permissions?.includes('inventory.transfer'));

  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [allBalances, setAllBalances] = useState<InventoryBalance[]>([]);
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [balanceSearch, setBalanceSearch] = useState<string>('');
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(initialLowStockOnly);
  const [activeTab, setActiveTab] = useState<'balances' | 'transfers'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setLowStockOnly(initialLowStockOnly);
  }, [initialLowStockOnly]);

  // Single Transfer Modal
  const [transferModalOpen, setTransferModalOpen] = useState<boolean>(false);
  const [transferForm, setTransferForm] = useState({
    from_location_id: '',
    to_location_id: '',
    part_id: '',
    quantity: 1,
    notes: '',
  });

  // Adjust Modal (supports intuitive "+ Add Qty" mode as default!)
  const [adjustModalOpen, setAdjustModalOpen] = useState<boolean>(false);
  const [adjustMode, setAdjustMode] = useState<'add' | 'exact'>('add');
  const [adjustDelta, setAdjustDelta] = useState<number>(10);
  const [adjustForm, setAdjustForm] = useState({
    stock_location_id: '',
    part_id: '',
    new_on_hand: 0,
    reason: 'purchase_in',
    notes: '',
  });

  // TECHNICIAN DISPATCH MODAL (Issue 5-6 parts out to technician trunk)
  const [dispatchModalOpen, setDispatchModalOpen] = useState<boolean>(false);
  const [dispatchTechTrunkId, setDispatchTechTrunkId] = useState<string>('');
  const [dispatchItems, setDispatchItems] = useState<Record<number, number>>({}); // partId -> quantity
  const [dispatchNotes, setDispatchNotes] = useState<string>('Field service technician parts kit dispatch');
  const [dispatchLoading, setDispatchLoading] = useState<boolean>(false);
  const [dispatchSearch, setDispatchSearch] = useState<string>('');

  // TECHNICIAN RETURN MODAL (Return unused parts from tech trunk back to warehouse)
  const [returnModalOpen, setReturnModalOpen] = useState<boolean>(false);
  const [returnTechTrunkId, setReturnTechTrunkId] = useState<string>('');
  const [techTrunkBalances, setTechTrunkBalances] = useState<InventoryBalance[]>([]);
  const [returnItems, setReturnItems] = useState<Record<number, number>>({}); // partId -> return quantity
  const [returnNotes, setReturnNotes] = useState<string>('Unused spare parts returned to central warehouse');
  const [returnLoading, setReturnLoading] = useState<boolean>(false);
  const [loadingTrunkBalances, setLoadingTrunkBalances] = useState<boolean>(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bals, fullBals, locs, prts, trfs] = await Promise.all([
        api.getInventoryBalances(selectedLocationId ? Number(selectedLocationId) : undefined),
        api.getInventoryBalances(),
        api.getStockLocations(),
        api.getParts(),
        api.getStockTransfers(),
      ]);
      setBalances(bals);
      setAllBalances(fullBals);
      setLocations(locs);
      setParts(prts);
      setTransfers(trfs.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedLocationId]);

  // Load tech trunk balances when tech trunk changes in Return Modal
  useEffect(() => {
    if (!returnTechTrunkId) {
      setTechTrunkBalances([]);
      setReturnItems({});
      return;
    }

    async function fetchTechBalances() {
      try {
        setLoadingTrunkBalances(true);
        const bals = await api.getInventoryBalances(Number(returnTechTrunkId));
        const onHandBals = bals.filter(b => Number(b.on_hand_quantity) > 0);
        setTechTrunkBalances(onHandBals);
        // Pre-fill return items with 0
        const initialMap: Record<number, number> = {};
        onHandBals.forEach(b => {
          initialMap[b.part_id] = 0;
        });
        setReturnItems(initialMap);
      } catch (err) {
        console.error('Failed to load technician trunk balances', err);
      } finally {
        setLoadingTrunkBalances(false);
      }
    }

    fetchTechBalances();
  }, [returnTechTrunkId]);

  // Get Central Warehouse
  const centralWarehouse = locations.find(l => l.type === 'central_warehouse') || locations[0];
  // Get all technician trunk locations
  const technicianTrunkLocations = locations.filter(l => l.type === 'technician_trunk');

  // Single Transfer Submit
  const handleCreateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createStockTransfer({
        from_location_id: Number(transferForm.from_location_id),
        to_location_id: Number(transferForm.to_location_id),
        part_id: Number(transferForm.part_id),
        quantity: Number(transferForm.quantity),
        notes: transferForm.notes,
      });
      showToast('Stock transfer completed successfully.', 'success');
      setTransferModalOpen(false);
      loadData();
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      showToast(err.message || 'Transfer failed.', 'error');
    }
  };

  // Helper to lookup current on-hand for selected location + part
  const currentAdjustBalance = allBalances.find(
    (b) =>
      b.stock_location_id === Number(adjustForm.stock_location_id) &&
      b.part_id === Number(adjustForm.part_id)
  );
  const currentAdjustOnHand = currentAdjustBalance ? Number(currentAdjustBalance.on_hand_quantity) : 0;

  // Adjust Stock Submit
  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetQty =
        adjustMode === 'add'
          ? Math.max(0, currentAdjustOnHand + Number(adjustDelta || 0))
          : Math.max(0, Number(adjustForm.new_on_hand || 0));

      await api.adjustStock({
        stock_location_id: Number(adjustForm.stock_location_id),
        part_id: Number(adjustForm.part_id),
        new_on_hand: targetQty,
        reason: adjustForm.reason,
        notes: adjustForm.notes,
      });
      showToast(
        adjustMode === 'add'
          ? `Added +${adjustDelta} units! New total: ${targetQty}.`
          : `Stock updated to ${targetQty}.`,
        'success'
      );
      setAdjustModalOpen(false);
      loadData();
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      showToast(err.message || 'Adjustment failed.', 'error');
    }
  };

  const openQuickRestockForRow = (b: InventoryBalance) => {
    setAdjustMode('add');
    setAdjustDelta(10);
    setAdjustForm({
      stock_location_id: String(b.stock_location_id),
      part_id: String(b.part_id),
      new_on_hand: Number(b.on_hand_quantity) + 10,
      reason: 'purchase_in',
      notes: '',
    });
    setAdjustModalOpen(true);
  };

  // Technician Batch Dispatch Submit (Requirement 5)
  const handleDispatchToTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchTechTrunkId) {
      showToast(lang === 'bn' ? 'অনুগ্রহ করে টেকনিশিয়ান নির্বাচন করুন।' : 'Please select a technician.', 'error');
      return;
    }

    const itemsToTransfer = Object.entries(dispatchItems)
      .filter(([_, qty]) => qty > 0)
      .map(([partId, qty]) => ({
        part_id: Number(partId),
        quantity: qty,
      }));

    if (itemsToTransfer.length === 0) {
      showToast(lang === 'bn' ? 'কমপক্ষে ১টি পার্টসের পরিমাণ প্রদান করুন।' : 'Please specify quantity for at least 1 part.', 'error');
      return;
    }

    try {
      setDispatchLoading(true);
      await api.createBatchTransfer({
        from_location_id: centralWarehouse.id,
        to_location_id: Number(dispatchTechTrunkId),
        items: itemsToTransfer,
        notes: dispatchNotes,
      });

      showToast(
        lang === 'bn'
          ? `সফলভাবে ${itemsToTransfer.length}টি পার্টস টেকনিশিয়ানকে ইস্যু (স্টক আউট) করা হয়েছে!`
          : `Successfully dispatched ${itemsToTransfer.length} parts to technician trunk!`,
        'success'
      );
      setDispatchModalOpen(false);
      setDispatchItems({});
      loadData();
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      showToast(err.message || 'Failed to dispatch parts.', 'error');
    } finally {
      setDispatchLoading(false);
    }
  };

  // Technician Batch Return Submit (Requirement 5)
  const handleReturnFromTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTechTrunkId) {
      showToast(lang === 'bn' ? 'অনুগ্রহ করে টেকনিশিয়ান নির্বাচন করুন।' : 'Please select a technician.', 'error');
      return;
    }

    const itemsToReturn = Object.entries(returnItems)
      .filter(([_, qty]) => qty > 0)
      .map(([partId, qty]) => ({
        part_id: Number(partId),
        quantity: qty,
      }));

    if (itemsToReturn.length === 0) {
      showToast(lang === 'bn' ? 'ফেরত দেওয়ার জন্য কোনো পার্টসের পরিমাণ প্রদান করেননি।' : 'No return quantity specified.', 'error');
      return;
    }

    try {
      setReturnLoading(true);
      await api.createBatchTransfer({
        from_location_id: Number(returnTechTrunkId),
        to_location_id: centralWarehouse.id,
        items: itemsToReturn,
        notes: returnNotes,
      });

      showToast(
        lang === 'bn'
          ? `সফলভাবে ${itemsToReturn.length}টি পার্টস কেন্দ্রীয় গুদামে ফেরত গ্রহণ (স্টক ইন) করা হয়েছে!`
          : `Successfully returned ${itemsToReturn.length} parts back to central warehouse!`,
        'success'
      );
      setReturnModalOpen(false);
      setReturnItems({});
      loadData();
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      showToast(err.message || 'Failed to return parts.', 'error');
    } finally {
      setReturnLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Boxes className="w-5 h-5 text-blue-600" />
            <span>Inventory & Stock Governance</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'bn' 
              ? 'কেন্দ্রীয় গুদাম, ফিল্ড টেকনিশিয়ান ট্রাঙ্ক কিট এবং পার্টস ইস্যু/ফেরত ব্যবস্থাপনা।'
              : 'Central warehouse, technician vehicle trunk stocks, and mobile field kit management.'}
          </p>
        </div>

        {/* Action Buttons: Technician Dispatch & Return (gated by inventory.transfer) */}
        {canTransfer && (
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. DISPATCH TO TECH BUTTON */}
            <button
              onClick={() => {
                setDispatchModalOpen(true);
                setDispatchItems({});
              }}
              className="px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all hover:scale-105 active:scale-95"
            >
              <Truck className="w-4 h-4" />
              <span>{lang === 'bn' ? 'টেকনিশিয়ানকে পার্টস ইস্যু (স্টক আউট)' : 'Dispatch to Technician (Out)'}</span>
            </button>

            {/* 2. RETURN FROM TECH BUTTON */}
            <button
              onClick={() => {
                setReturnModalOpen(true);
                setReturnItems({});
              }}
              className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all hover:scale-105 active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'bn' ? 'টেকনিশিয়ান থেকে ফেরত (স্টক ইন)' : 'Return from Technician (In)'}</span>
            </button>

            {/* 3. STOCK ADJUSTMENT */}
            <button
              onClick={() => setAdjustModalOpen(true)}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Adjustment</span>
            </button>
          </div>
        )}
      </div>

      {/* Tabs & Location Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('balances')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'balances' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Stock Balances</span>
          </button>
          <button
            onClick={() => setActiveTab('transfers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'transfers' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Stock Transfers ({transfers.length})</span>
          </button>
        </div>

        {activeTab === 'balances' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={lang === 'bn' ? 'পার্টস বা SKU খুঁজুন...' : 'Search part or SKU...'}
                value={balanceSearch}
                onChange={(e) => setBalanceSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-blue-500 w-44 sm:w-52"
              />
            </div>

            <button
              type="button"
              onClick={() => setLowStockOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${
                lowStockOnly
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-rose-300 hover:text-rose-700'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'শুধু লো-স্টক' : 'Low Stock Only'}</span>
            </button>

            <select
              value={selectedLocationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
              className="text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none"
            >
              <option value="">All Warehouses & Trunk Stocks</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.type})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: BALANCES */}
      {activeTab === 'balances' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">Part SKU</th>
                  <th className="py-3 px-4">Part Description</th>
                  <th className="py-3 px-4">Storage Location</th>
                  <th className="py-3 px-4 text-center">On-Hand</th>
                  <th className="py-3 px-4 text-center">Reserved</th>
                  <th className="py-3 px-4 text-center">Net Available</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  {canTransfer && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={canTransfer ? 8 : 7} className="py-8 text-center text-slate-400">Loading balances...</td>
                  </tr>
                ) : balances.filter((b) => {
                  if (lowStockOnly && !b.is_low_stock) return false;
                  if (balanceSearch.trim()) {
                    const q = balanceSearch.toLowerCase();
                    return (
                      (b.part?.part_name || '').toLowerCase().includes(q) ||
                      (b.part?.part_code || '').toLowerCase().includes(q)
                    );
                  }
                  return true;
                }).length === 0 ? (
                  <tr>
                    <td colSpan={canTransfer ? 8 : 7} className="py-8 text-center text-slate-400">No inventory balances matched your filters.</td>
                  </tr>
                ) : (
                  balances
                    .filter((b) => {
                      if (lowStockOnly && !b.is_low_stock) return false;
                      if (balanceSearch.trim()) {
                        const q = balanceSearch.toLowerCase();
                        return (
                          (b.part?.part_name || '').toLowerCase().includes(q) ||
                          (b.part?.part_code || '').toLowerCase().includes(q)
                        );
                      }
                      return true;
                    })
                    .map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{b.part?.part_code}</td>
                      <td className="py-3 px-4">
                        <strong className="text-slate-800">{b.part?.part_name}</strong>
                        <div className="text-[11px] text-slate-400">{b.part?.category?.name}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-700">{(b.stockLocation || b.stock_location)?.name}</span>
                        <span className="text-[10px] ml-1.5 px-1.5 py-0.2 rounded bg-slate-100 text-slate-500">
                          {(b.stockLocation || b.stock_location)?.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-800">{b.on_hand_quantity}</td>
                      <td className="py-3 px-4 text-center font-medium text-amber-600">{b.reserved_quantity}</td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-sm text-emerald-600">
                        {b.available_quantity ?? (b.on_hand_quantity - b.reserved_quantity)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {b.is_low_stock ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                            <TrendingDown className="w-3 h-3" />
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Normal
                          </span>
                        )}
                      </td>
                      {canTransfer && (
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => openQuickRestockForRow(b)}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Restock</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSFERS AUDIT LOG */}
      {activeTab === 'transfers' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">Transfer #</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Source (From)</th>
                  <th className="py-3 px-4">Destination (To)</th>
                  <th className="py-3 px-4">Part Transferred</th>
                  <th className="py-3 px-4 text-center">Quantity</th>
                  <th className="py-3 px-4">Transferred By / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">No stock transfers recorded yet.</td>
                  </tr>
                ) : (
                  transfers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono font-bold text-blue-600">{t.transfer_number}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(t.created_at).toLocaleDateString()} {new Date(t.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">{(t.fromLocation || t.from_location)?.name}</td>
                      <td className="py-3 px-4 font-medium text-slate-700">{(t.toLocation || t.to_location)?.name}</td>
                      <td className="py-3 px-4">
                        <strong className="text-slate-800">{t.part?.part_name}</strong>
                        <div className="text-[10px] text-slate-400 font-mono">{t.part?.part_code}</div>
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-900">{t.quantity}</td>
                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        <div>{(t.transferredByUser || t.transferred_by_user)?.name || 'Admin'}</div>
                        <div className="italic text-slate-400">{t.notes || 'Routine transfer'}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TECHNICIAN DISPATCH MODAL (Requirement 5: Issue parts out to tech) */}
      {/* ========================================================================= */}
      {dispatchModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'bn' ? 'টেকনিশিয়ানকে পার্টস কিট ইস্যু করুন (স্টক আউট)' : 'Dispatch Parts Kit to Technician (Stock Out)'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn' 
                    ? 'কাজে পাঠানোর সময় টেকনিশিয়ানকে প্রয়োজনীয় ৫/৬টি পার্টস প্রদান করুন। এগুলো কেন্দ্রীয় গুদাম থেকে কমে টেকনিশিয়ানের ট্রাঙ্ক স্টকে যোগ হবে।' 
                    : 'Issue spare parts from Central Warehouse to Technician Trunk inventory before field visit.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleDispatchToTechnician} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'দায়িত্বপ্রাপ্ত টেকনিশিয়ান (Technician Trunk)' : 'Select Technician'}
                  </label>
                  <select
                    required
                    value={dispatchTechTrunkId}
                    onChange={(e) => setDispatchTechTrunkId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-blue-50/40 font-semibold text-slate-800"
                  >
                    <option value="">{lang === 'bn' ? 'টেকনিশিয়ান নির্বাচন করুন...' : 'Select Technician...'}</option>
                    {technicianTrunkLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'উৎস গুদাম (From Location)' : 'Source Warehouse'}
                  </label>
                  <input
                    type="text"
                    disabled
                    value={centralWarehouse?.name || 'Central Warehouse'}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-600 font-medium"
                  />
                </div>
              </div>

              {/* Multi-part Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 text-xs">
                    {lang === 'bn' ? 'পার্টস নির্বাচন করুন ও পরিমাণ নির্ধারণ করুন:' : 'Select Parts & Quantities to Issue:'}
                  </label>
                  <div className="relative w-48">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search parts..."
                      value={dispatchSearch}
                      onChange={(e) => setDispatchSearch(e.target.value)}
                      className="w-full pl-7 pr-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-[11px]"
                    />
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100">
                  {parts
                    .filter(p => !dispatchSearch || p.part_name.toLowerCase().includes(dispatchSearch.toLowerCase()) || p.part_code.toLowerCase().includes(dispatchSearch.toLowerCase()))
                    .map((part) => {
                      const qty = dispatchItems[part.id] || 0;
                      const isSelected = qty > 0;
                      const whBal = allBalances.find(
                        (b) => b.part_id === part.id && centralWarehouse && b.stock_location_id === centralWarehouse.id
                      );
                      const whAvailable = whBal
                        ? Math.max(0, Number(whBal.on_hand_quantity) - Number(whBal.reserved_quantity))
                        : 0;
                      return (
                        <div
                          key={part.id}
                          className={`p-2.5 flex items-center justify-between gap-2 text-xs transition-colors ${
                            isSelected ? 'bg-blue-50/70 font-semibold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <div className="text-slate-900 font-bold">{part.part_name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {part.part_code} | Avail in Warehouse: <strong className={whAvailable > 0 ? 'text-emerald-700' : 'text-rose-600'}>{whAvailable} {part.unit_of_measurement}</strong>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDispatchItems({
                                  ...dispatchItems,
                                  [part.id]: Math.max(0, qty - 1),
                                });
                              }}
                              disabled={qty === 0}
                              className="w-6 h-6 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center disabled:opacity-30 font-bold"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={qty}
                              onChange={(e) => {
                                setDispatchItems({
                                  ...dispatchItems,
                                  [part.id]: Math.max(0, parseInt(e.target.value) || 0),
                                });
                              }}
                              className="w-12 text-center py-1 border border-slate-200 rounded text-xs font-bold bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setDispatchItems({
                                  ...dispatchItems,
                                  [part.id]: qty + 1,
                                });
                              }}
                              className="w-6 h-6 rounded bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Dispatch Reference / Note</label>
                <input
                  type="text"
                  value={dispatchNotes}
                  onChange={(e) => setDispatchNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDispatchModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dispatchLoading}
                  className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {dispatchLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'bn' ? 'স্টক আউট ও ইস্যু সম্পন্ন করুন' : 'Confirm Dispatch & Stock Out'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TECHNICIAN RETURN MODAL (Requirement 5: Stock in unused parts) */}
      {/* ========================================================================= */}
      {returnModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'bn' ? 'টেকনিশিয়ান থেকে অব্যবহৃত পার্টস ফেরত গ্রহণ (স্টক ইন)' : 'Receive Unused Parts from Technician (Stock In)'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn' 
                    ? 'কাজ শেষে টেকনিশিয়ান যেসব পার্টস ব্যবহার করেনি, সেগুলো নির্বাচন করে কেন্দ্রীয় গুদামে পুনরায় স্টক ইন করুন।'
                    : 'Return unused spare parts from technician mobile trunk inventory back into Central Warehouse.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleReturnFromTechnician} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'টেকনিশিয়ান নির্বাচন করুন' : 'Select Technician Trunk'}
                  </label>
                  <select
                    required
                    value={returnTechTrunkId}
                    onChange={(e) => setReturnTechTrunkId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-emerald-50/40 font-semibold text-slate-800"
                  >
                    <option value="">{lang === 'bn' ? 'টেকনিশিয়ান নির্বাচন করুন...' : 'Select Technician...'}</option>
                    {technicianTrunkLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'গন্তব্য গুদাম (Destination)' : 'Receiving Warehouse'}
                  </label>
                  <input
                    type="text"
                    disabled
                    value={centralWarehouse?.name || 'Central Warehouse'}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-600 font-medium"
                  />
                </div>
              </div>

              {/* Items currently in Technician's Trunk */}
              <div className="space-y-2">
                <label className="font-bold text-slate-800 text-xs block">
                  {lang === 'bn' ? 'টেকনিশিয়ানের কাছে থাকা পার্টসসমূহ (ফেরতের পরিমাণ নির্ধারণ করুন):' : 'Parts Currently in Technician Trunk (Specify Return Quantity):'}
                </label>

                {loadingTrunkBalances ? (
                  <div className="p-8 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                    <span>Loading trunk inventory...</span>
                  </div>
                ) : !returnTechTrunkId ? (
                  <div className="p-6 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                    {lang === 'bn' ? 'আগে টেকনিশিয়ান নির্বাচন করুন।' : 'Please select a technician first.'}
                  </div>
                ) : techTrunkBalances.length === 0 ? (
                  <div className="p-6 bg-amber-50/50 border border-amber-200 rounded-xl text-center text-xs text-amber-800">
                    {lang === 'bn' ? 'এই টেকনিশিয়ানের কাছে বর্তমানে কোনো পার্টস অবশিষ্ট নেই।' : 'No spare parts currently present in this technician trunk.'}
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {techTrunkBalances.map((bal) => {
                      const returnQty = returnItems[bal.part_id] || 0;
                      const maxReturnable = Math.max(0, Number(bal.on_hand_quantity) - Number(bal.reserved_quantity || 0));
                      return (
                        <div key={bal.id} className="p-3 flex items-center justify-between gap-2 text-xs bg-white hover:bg-slate-50">
                          <div>
                            <div className="font-bold text-slate-900">{bal.part?.part_name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {bal.part?.part_code} | Trunk On-Hand: <strong>{bal.on_hand_quantity}</strong> | Returnable (Avail): <strong className="text-emerald-700">{maxReturnable}</strong>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setReturnItems({
                                  ...returnItems,
                                  [bal.part_id]: Math.max(0, returnQty - 1),
                                });
                              }}
                              disabled={returnQty === 0}
                              className="w-6 h-6 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center disabled:opacity-30 font-bold"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={maxReturnable}
                              value={returnQty}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                setReturnItems({
                                  ...returnItems,
                                  [bal.part_id]: Math.min(maxReturnable, Math.max(0, val)),
                                });
                              }}
                              className="w-12 text-center py-1 border border-slate-200 rounded text-xs font-bold bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setReturnItems({
                                  ...returnItems,
                                  [bal.part_id]: Math.min(maxReturnable, returnQty + 1),
                                });
                              }}
                              disabled={returnQty >= maxReturnable}
                              className="w-6 h-6 rounded bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center font-bold disabled:opacity-30"
                            >
                              +
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setReturnItems({
                                  ...returnItems,
                                  [bal.part_id]: maxReturnable,
                                });
                              }}
                              className="text-[10px] ml-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                            >
                              All
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Return Notes</label>
                <input
                  type="text"
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturnModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={returnLoading || techTrunkBalances.length === 0}
                  className="px-6 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  {returnLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'bn' ? 'স্টক ইন ও ফেরত গ্রহণ করুন' : 'Confirm Return & Stock In'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SINGLE STOCK TRANSFER MODAL */}
      {transferModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-blue-600" />
              <span>Direct Stock Transfer</span>
            </h3>

            <form onSubmit={handleCreateTransfer} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Source Location (From)</label>
                <select
                  required
                  value={transferForm.from_location_id}
                  onChange={(e) => setTransferForm({ ...transferForm, from_location_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Origin...</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name} ({l.type})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Destination Location (To)</label>
                <select
                  required
                  value={transferForm.to_location_id}
                  onChange={(e) => setTransferForm({ ...transferForm, to_location_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Destination...</option>
                  {locations
                    .filter((l) => l.id.toString() !== transferForm.from_location_id)
                    .map((l) => (
                      <option key={l.id} value={l.id}>{l.name} ({l.type})</option>
                    ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Spare Part</label>
                <select
                  required
                  value={transferForm.part_id}
                  onChange={(e) => setTransferForm({ ...transferForm, part_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Part...</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>{p.part_name} ({p.part_code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={transferForm.quantity}
                  onChange={(e) => setTransferForm({ ...transferForm, quantity: Math.max(1, parseInt(e.target.value) || 1) })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes / Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Field replenishment"
                  value={transferForm.notes}
                  onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 bg-blue-600 text-white rounded-lg font-bold"
                >
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STOCK ADJUSTMENT MODAL */}
      {adjustModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-900" />
              <span>Manual Stock Adjustment / Restock</span>
            </h3>

            <form onSubmit={handleAdjustStock} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Stock Location</label>
                <select
                  required
                  value={adjustForm.stock_location_id}
                  onChange={(e) => setAdjustForm({ ...adjustForm, stock_location_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Stock Location...</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name} ({l.type})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Part</label>
                <select
                  required
                  value={adjustForm.part_id}
                  onChange={(e) => setAdjustForm({ ...adjustForm, part_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Spare Part...</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>{p.part_name} ({p.part_code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Adjustment Type / Reason</label>
                <select
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="purchase_in">Purchase Order Restock (Add)</option>
                  <option value="stock_return">Customer Return</option>
                  <option value="damaged_waste">Damaged / Scrap Write-off</option>
                  <option value="adjustment">Cycle Count Physical Audit</option>
                </select>
              </div>

              {/* Mode Toggle: Add Qty vs Exact Count */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAdjustMode('add')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                    adjustMode === 'add' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  + Add Stock (Receive)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustMode('exact')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                    adjustMode === 'exact' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Set Exact Count
                </button>
              </div>

              {adjustMode === 'add' ? (
                <div className="space-y-2">
                  <label className="font-bold text-slate-700 block">Quantity to Add</label>
                  <div className="flex gap-1.5">
                    {[5, 10, 25, 50].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAdjustDelta(preset)}
                        className={`flex-1 py-1 rounded-lg border text-xs font-bold ${
                          adjustDelta === preset
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                        }`}
                      >
                        +{preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    required
                    value={adjustDelta}
                    onChange={(e) => setAdjustDelta(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold text-sm"
                  />
                  {adjustForm.stock_location_id && adjustForm.part_id && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between text-[11px] font-semibold">
                      <span>Current On-Hand: <strong>{currentAdjustOnHand}</strong></span>
                      <span>New Total: <strong className="text-emerald-700">{currentAdjustOnHand + (adjustDelta || 0)}</strong></span>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">New Total On-Hand Quantity</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={adjustForm.new_on_hand}
                    onChange={(e) => setAdjustForm({ ...adjustForm, new_on_hand: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold text-sm"
                  />
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes / PO Reference</label>
                <input
                  type="text"
                  placeholder="e.g. Received from Supplier invoice #892"
                  value={adjustForm.notes}
                  onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 bg-slate-900 text-white rounded-lg font-bold"
                >
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
