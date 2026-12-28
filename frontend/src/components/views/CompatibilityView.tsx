'use client';

import React, { useState, useEffect } from 'react';
import { 
  Sliders, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Layers, 
  Printer, 
  Package, 
  ShieldAlert, 
  Search,
  Sparkles
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { Part, PrinterCategory, PrinterModel, User } from '@/lib/types';
import { api } from '@/lib/api';

interface CompatibilityViewProps {
  lang: Language;
  currentUser: User | null;
}

export const CompatibilityView: React.FC<CompatibilityViewProps> = ({ lang }) => {
  const t = translations[lang];

  const [activeTab, setActiveTab] = useState<'tester' | 'models' | 'categories'>('tester');
  const [categories, setCategories] = useState<PrinterCategory[]>([]);
  const [models, setModels] = useState<PrinterModel[]>([]);
  const [parts, setParts] = useState<Part[]>([]);

  // Category compatibilities
  const [categoryCompatibilities, setCategoryCompatibilities] = useState<any[]>([]);
  // Model compatibilities
  const [modelCompatibilities, setModelCompatibilities] = useState<any[]>([]);

  // Interactive Tester state
  const [testModelId, setTestModelId] = useState<string>('');
  const [testedParts, setTestedParts] = useState<Part[]>([]);
  const [testerLoading, setTesterLoading] = useState<boolean>(false);

  // New Rule Modals
  const [newCategoryModal, setNewCategoryModal] = useState<boolean>(false);
  const [catFormData, setCatFormData] = useState({ printer_category_id: '', part_id: '', notes: '' });

  const [newModelModal, setNewModelModal] = useState<boolean>(false);
  const [modelFormData, setModelFormData] = useState({ printer_model_id: '', part_id: '', is_allowed: true, notes: '' });

  const loadData = async () => {
    try {
      const [cats, mds, prts, cRules, mRules] = await Promise.all([
        api.getPrinterCategories(),
        api.getPrinterModels(),
        api.getParts(),
        api.getCategoryCompatibilities(),
        api.getModelCompatibilities(),
      ]);
      setCategories(cats);
      setModels(mds);
      setParts(prts);
      setCategoryCompatibilities(cRules);
      setModelCompatibilities(mRules);

      if (mds.length > 0 && !testModelId) {
        setTestModelId(mds[0].id.toString());
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update tester results when model changes
  useEffect(() => {
    if (!testModelId) return;
    async function runTest() {
      try {
        setTesterLoading(true);
        const res = await api.request<Part[]>(`/printer-models/${testModelId}/compatible-parts`);
        setTestedParts(res);
      } catch (err) {
        console.error(err);
      } finally {
        setTesterLoading(false);
      }
    }
    runTest();
  }, [testModelId, modelCompatibilities, categoryCompatibilities]);

  const handleCreateCategoryRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCategoryCompatibility(
        Number(catFormData.printer_category_id),
        Number(catFormData.part_id),
        catFormData.notes
      );
      setNewCategoryModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating rule');
    }
  };

  const handleCreateModelRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createModelCompatibility(
        Number(modelFormData.printer_model_id),
        Number(modelFormData.part_id),
        modelFormData.is_allowed,
        modelFormData.notes
      );
      setNewModelModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating override rule');
    }
  };

  const selectedTestModel = models.find(m => m.id.toString() === testModelId);

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sliders className="w-5 h-5 text-blue-600" />
            <span>Printer & Parts Compatibility Matrix</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Strict compatibility governance: Model-specific rules override category-level defaults. Incompatible parts cannot be submitted.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('tester')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'tester' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Live Tester</span>
          </button>
          <button
            onClick={() => setActiveTab('models')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'models' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Model Overrides ({modelCompatibilities.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('categories')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'categories' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Category Rules ({categoryCompatibilities.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: INTERACTIVE LIVE TESTER */}
      {activeTab === 'tester' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Select Printer Model to Verify Active Compatibility</h3>
                <p className="text-xs text-slate-500">Evaluates category rules and applies model-specific overrides in real time.</p>
              </div>

              <select
                value={testModelId}
                onChange={(e) => setTestModelId(e.target.value)}
                className="text-xs px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.model_name} ({m.category?.name})
                  </option>
                ))}
              </select>
            </div>

            {selectedTestModel && (
              <div className="p-3 bg-blue-50/50 border border-blue-200/60 rounded-xl text-xs flex items-center justify-between">
                <div>
                  <span className="text-blue-900 font-bold">{selectedTestModel.brand} {selectedTestModel.model_name}</span>
                  <span className="text-blue-700 ml-2">Category: <strong>{selectedTestModel.category?.name}</strong></span>
                </div>
                <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-bold text-[10px]">
                  {testedParts.length} Approved Parts
                </span>
              </div>
            )}

            {/* Approved parts table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <th className="py-2.5 px-4">Part SKU</th>
                    <th className="py-2.5 px-4">Part Name</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Available Stock</th>
                    <th className="py-2.5 px-4">Compatibility Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {testerLoading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">Evaluating compatibility matrix...</td>
                    </tr>
                  ) : testedParts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No approved compatible parts configured for this model.
                      </td>
                    </tr>
                  ) : (
                    testedParts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{p.part_code}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-800">{p.part_name}</td>
                        <td className="py-2.5 px-4 text-slate-500">{p.category?.name}</td>
                        <td className="py-2.5 px-4 font-bold text-emerald-600">
                          {p.available_stock} {p.unit_of_measurement}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1 w-fit">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Approved for Model</span>
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MODEL LEVEL OVERRIDES */}
      {activeTab === 'models' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Model-Specific Overrides (Highest Precedence)</h3>
              <p className="text-xs text-slate-500">Explicitly allow or block parts for specific printer models.</p>
            </div>
            <button
              onClick={() => setNewModelModal(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Model Override</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-2.5 px-4">Printer Model</th>
                  <th className="py-2.5 px-4">Part</th>
                  <th className="py-2.5 px-4">Rule Outcome</th>
                  <th className="py-2.5 px-4">Notes</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modelCompatibilities.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-bold text-slate-900">
                      {rule.model?.brand} {rule.model?.model_name}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-800">{rule.part?.part_name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{rule.part?.part_code}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      {rule.is_allowed ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1 w-fit">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Explicitly Allowed</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold flex items-center gap-1 w-fit">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          <span>Explicitly Blocked</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{rule.notes || '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={async () => {
                          if (confirm('Remove this model override rule?')) {
                            await api.deleteModelCompatibility(rule.id);
                            loadData();
                          }
                        }}
                        className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                        title="Delete rule"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORY RULES */}
      {activeTab === 'categories' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Printer Category Broad Compatibilities</h3>
              <p className="text-xs text-slate-500">Broad category approvals that apply to all models unless overridden.</p>
            </div>
            <button
              onClick={() => setNewCategoryModal(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category Rule</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-2.5 px-4">Printer Category</th>
                  <th className="py-2.5 px-4">Part</th>
                  <th className="py-2.5 px-4">Notes</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryCompatibilities.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-bold text-slate-900">
                      {rule.category?.name}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-800">{rule.part?.part_name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{rule.part?.part_code}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500">{rule.notes || '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={async () => {
                          if (confirm('Remove this category compatibility rule?')) {
                            await api.deleteCategoryCompatibility(rule.id);
                            loadData();
                          }
                        }}
                        className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE MODEL RULE MODAL */}
      {newModelModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Add Model Compatibility Override</h3>

            <form onSubmit={handleCreateModelRule} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Target Printer Model</label>
                <select
                  required
                  value={modelFormData.printer_model_id}
                  onChange={(e) => setModelFormData({ ...modelFormData, printer_model_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Printer Model...</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>{m.brand} {m.model_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Spare Part</label>
                <select
                  required
                  value={modelFormData.part_id}
                  onChange={(e) => setModelFormData({ ...modelFormData, part_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Spare Part...</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>{p.part_name} ({p.part_code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Override Decision</label>
                <select
                  value={modelFormData.is_allowed ? 'true' : 'false'}
                  onChange={(e) => setModelFormData({ ...modelFormData, is_allowed: e.target.value === 'true' })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="true">Allowed (Explicitly Approved for this Model)</option>
                  <option value="false">Blocked (Override & Deny Compatibility)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Engineering Notes</label>
                <input
                  type="text"
                  placeholder="e.g. OEM Certified or Physically incompatible"
                  value={modelFormData.notes}
                  onChange={(e) => setModelFormData({ ...modelFormData, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewModelModal(false)}
                  className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 bg-blue-600 text-white rounded-lg font-bold"
                >
                  Save Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE CATEGORY RULE MODAL */}
      {newCategoryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Add Category Compatibility Rule</h3>

            <form onSubmit={handleCreateCategoryRule} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Printer Category</label>
                <select
                  required
                  value={catFormData.printer_category_id}
                  onChange={(e) => setCatFormData({ ...catFormData, printer_category_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Spare Part</label>
                <select
                  required
                  value={catFormData.part_id}
                  onChange={(e) => setCatFormData({ ...catFormData, part_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Spare Part...</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>{p.part_name} ({p.part_code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional notes"
                  value={catFormData.notes}
                  onChange={(e) => setCatFormData({ ...catFormData, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewCategoryModal(false)}
                  className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 bg-blue-600 text-white rounded-lg font-bold"
                >
                  Save Category Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
