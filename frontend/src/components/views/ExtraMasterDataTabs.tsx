'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Tags, Warehouse, ClipboardCheck, Loader2, X } from 'lucide-react';
import { Company, Employee, PartCategory, PrinterCategory, ServiceWorkCatalogItem, StockLocation } from '@/lib/types';
import { api } from '@/lib/api';
import { showToast } from '@/components/Toast';
import { Language } from '@/lib/i18n';

interface ExtraMasterDataTabsProps {
  tab: 'printer-categories' | 'part-categories' | 'stock-locations' | 'work-catalog';
  lang: Language;
  companies: Company[];
  employees: Employee[];
  onDataChanged: () => void;
}

export const ExtraMasterDataTabs: React.FC<ExtraMasterDataTabsProps> = ({
  tab,
  lang,
  companies,
  employees,
  onDataChanged,
}) => {
  const [printerCats, setPrinterCats] = useState<PrinterCategory[]>([]);
  const [partCats, setPartCats] = useState<PartCategory[]>([]);
  const [stockLocs, setStockLocs] = useState<StockLocation[]>([]);
  const [workItems, setWorkItems] = useState<ServiceWorkCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [catForm, setCatForm] = useState({ name: '', code: '', description: '', status: 'active' });
  const [stockForm, setStockForm] = useState({ name: '', code: '', type: 'central_warehouse', company_id: '', employee_id: '', status: 'active' });
  const [workForm, setWorkForm] = useState({ name: '', code: '', category: 'Preventative', description: '', sort_order: 1, status: 'active' });

  const load = async () => {
    try {
      setLoading(true);
      if (tab === 'printer-categories') setPrinterCats(await api.getPrinterCategories());
      else if (tab === 'part-categories') setPartCats(await api.getPartCategories());
      else if (tab === 'stock-locations') setStockLocs(await api.getStockLocations());
      else if (tab === 'work-catalog') setWorkItems(await api.getServiceWorkCatalog());
    } catch (err: any) {
      showToast(err.message || 'Failed to load records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    setModalOpen(false);
    setEditingId(null);
  }, [tab]);

  const openCreate = () => {
    setEditingId(null);
    setCatForm({ name: '', code: '', description: '', status: 'active' });
    setStockForm({ name: '', code: '', type: 'depot', company_id: '', employee_id: '', status: 'active' });
    setWorkForm({ name: '', code: '', category: 'Preventative', description: '', sort_order: workItems.length + 1, status: 'active' });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (tab === 'printer-categories') {
        if (editingId) await api.updatePrinterCategory(editingId, catForm as any);
        else await api.createPrinterCategory(catForm as any);
      } else if (tab === 'part-categories') {
        if (editingId) await api.updatePartCategory(editingId, catForm as any);
        else await api.createPartCategory(catForm as any);
      } else if (tab === 'stock-locations') {
        const payload = {
          ...stockForm,
          company_id: stockForm.company_id ? Number(stockForm.company_id) : null,
          employee_id: stockForm.employee_id ? Number(stockForm.employee_id) : null,
        };
        if (editingId) await api.updateStockLocation(editingId, payload as any);
        else await api.createStockLocation(payload as any);
      } else {
        const payload = { ...workForm, sort_order: Number(workForm.sort_order) };
        if (editingId) await api.updateServiceWorkItem(editingId, payload as any);
        else await api.createServiceWorkItem(payload as any);
      }
      showToast(editingId ? 'Updated successfully!' : 'Created successfully!', 'success');
      setModalOpen(false);
      await load();
      onDataChanged();
    } catch (err: any) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number, label: string) => {
    if (!confirm(`Delete "${label}"?`)) return;
    try {
      if (tab === 'printer-categories') await api.deletePrinterCategory(id);
      else if (tab === 'part-categories') await api.deletePartCategory(id);
      else if (tab === 'stock-locations') await api.deleteStockLocation(id);
      else await api.deleteServiceWorkItem(id);
      showToast('Deleted successfully.', 'success');
      await load();
      onDataChanged();
    } catch (err: any) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const meta = {
    'printer-categories': { title: lang === 'bn' ? 'প্রিন্টার ক্যাটাগরি' : 'Printer Categories', icon: Tags },
    'part-categories': { title: lang === 'bn' ? 'পার্টস ক্যাটাগরি' : 'Part Categories', icon: Tags },
    'stock-locations': { title: lang === 'bn' ? 'গুদাম ও স্টক লোকেশন' : 'Stock Locations & Warehouses', icon: Warehouse },
    'work-catalog': { title: lang === 'bn' ? 'সার্ভিস কাজের ক্যাটালগ' : 'Service Work Checklist Catalog', icon: ClipboardCheck },
  }[tab];
  const Icon = meta.icon;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Icon className="w-4 h-4 text-blue-600" />
          <span>{meta.title}</span>
        </h3>
        <button
          onClick={openCreate}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
              <th className="py-2.5 px-4">Code</th>
              <th className="py-2.5 px-4">Name</th>
              <th className="py-2.5 px-4">{tab === 'stock-locations' ? 'Type / Owner' : tab === 'work-catalog' ? 'Category / Order' : 'Description'}</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="py-8 text-center text-slate-400">Loading...</td></tr>
            ) : (tab === 'printer-categories' ? printerCats : tab === 'part-categories' ? partCats : tab === 'stock-locations' ? stockLocs : workItems).length === 0 ? (
              <tr><td colSpan={5} className="py-8 text-center text-slate-400">No records yet.</td></tr>
            ) : (
              <>
                {tab === 'printer-categories' && printerCats.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{c.code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{c.name} <span className="text-[10px] text-slate-400">({c.models_count ?? 0} models)</span></td>
                    <td className="py-2.5 px-4 text-slate-500">{c.description || '—'}</td>
                    <td className="py-2.5 px-4"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{c.status}</span></td>
                    <td className="py-2.5 px-4 text-right space-x-1">
                      <button onClick={() => { setEditingId(c.id); setCatForm({ name: c.name, code: c.code, description: c.description || '', status: c.status }); setModalOpen(true); }} className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(c.id, c.name)} className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}

                {tab === 'part-categories' && partCats.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{c.code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{c.name} <span className="text-[10px] text-slate-400">({c.parts_count ?? 0} parts)</span></td>
                    <td className="py-2.5 px-4 text-slate-500">{c.description || '—'}</td>
                    <td className="py-2.5 px-4"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{c.status}</span></td>
                    <td className="py-2.5 px-4 text-right space-x-1">
                      <button onClick={() => { setEditingId(c.id); setCatForm({ name: c.name, code: c.code, description: c.description || '', status: c.status }); setModalOpen(true); }} className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(c.id, c.name)} className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}

                {tab === 'stock-locations' && stockLocs.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{s.code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] mr-1.5">{s.type}</span>
                      {s.employee?.name || s.company?.name || ''}
                    </td>
                    <td className="py-2.5 px-4"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{s.status}</span></td>
                    <td className="py-2.5 px-4 text-right space-x-1">
                      <button onClick={() => { setEditingId(s.id); setStockForm({ name: s.name, code: s.code, type: s.type, company_id: s.company_id?.toString() || '', employee_id: s.employee_id?.toString() || '', status: s.status }); setModalOpen(true); }} className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(s.id, s.name)} className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}

                {tab === 'work-catalog' && workItems.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{w.code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{w.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{w.category} <span className="text-slate-400">• #{w.sort_order}</span></td>
                    <td className="py-2.5 px-4"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${w.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{w.status}</span></td>
                    <td className="py-2.5 px-4 text-right space-x-1">
                      <button onClick={() => { setEditingId(w.id); setWorkForm({ name: w.name, code: w.code, category: w.category, description: w.description || '', sort_order: w.sort_order, status: w.status }); setModalOpen(true); }} className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(w.id, w.name)} className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">{editingId ? 'Edit' : 'Add'} {meta.title}</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              {(tab === 'printer-categories' || tab === 'part-categories') && (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Name *</label>
                    <input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Code *</label>
                      <input required value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Status</label>
                      <select value={catForm.status} onChange={(e) => setCatForm({ ...catForm, status: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg">
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Description</label>
                    <textarea rows={2} value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                  </div>
                </>
              )}

              {tab === 'stock-locations' && (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Location Name *</label>
                    <input required value={stockForm.name} onChange={(e) => setStockForm({ ...stockForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Code *</label>
                      <input required value={stockForm.code} onChange={(e) => setStockForm({ ...stockForm, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Type</label>
                      <select value={stockForm.type} onChange={(e) => setStockForm({ ...stockForm, type: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg">
                        <option value="central_warehouse">Central Warehouse</option>
                        <option value="depot">Depot</option>
                        <option value="technician_trunk">Technician Trunk</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Company (optional)</label>
                      <select value={stockForm.company_id} onChange={(e) => setStockForm({ ...stockForm, company_id: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg">
                        <option value="">None</option>
                        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Technician (optional)</label>
                      <select value={stockForm.employee_id} onChange={(e) => setStockForm({ ...stockForm, employee_id: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg">
                        <option value="">None</option>
                        {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {tab === 'work-catalog' && (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Activity Name *</label>
                    <input required value={workForm.name} onChange={(e) => setWorkForm({ ...workForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Code *</label>
                      <input required value={workForm.code} onChange={(e) => setWorkForm({ ...workForm, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Category *</label>
                      <input required value={workForm.category} onChange={(e) => setWorkForm({ ...workForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Order</label>
                      <input type="number" min={0} value={workForm.sort_order} onChange={(e) => setWorkForm({ ...workForm, sort_order: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Description</label>
                    <textarea rows={2} value={workForm.description} onChange={(e) => setWorkForm({ ...workForm, description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold flex items-center gap-1.5">
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
