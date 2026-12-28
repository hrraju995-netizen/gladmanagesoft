'use client';

import React, { useState, useEffect } from 'react';
import { 
  Printer as PrinterIcon, 
  Search, 
  Plus, 
  History, 
  PackageCheck, 
  Building2, 
  MapPin, 
  ChevronRight,
  ExternalLink,
  Layers,
  Wrench,
  CheckCircle2,
  Calendar,
  Pencil,
  Trash2,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { Company, Location, Part, Printer, PrinterModel, User } from '@/lib/types';
import { api } from '@/lib/api';

interface PrintersViewProps {
  lang: Language;
  currentUser: User | null;
}

export const PrintersView: React.FC<PrintersViewProps> = ({ lang, currentUser }) => {
  const t = translations[lang];
  const canManage = !!(currentUser?.is_super_admin || currentUser?.role === 'super_admin' || currentUser?.permissions?.includes('printers.manage'));

  const [printers, setPrinters] = useState<Printer[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [models, setModels] = useState<PrinterModel[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');

  // Modals
  const [historyModalPrinter, setHistoryModalPrinter] = useState<Printer | null>(null);
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);

  const [compatibleModalPrinter, setCompatibleModalPrinter] = useState<Printer | null>(null);
  const [compatibleParts, setCompatibleParts] = useState<Part[]>([]);
  const [partsLoading, setPartsLoading] = useState<boolean>(false);

  // Create Modal
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [formData, setFormData] = useState({
    name: '',
    company_id: '',
    location_id: '',
    printer_model_id: '',
    serial_number: '',
    hostname: '',
    ip_address: '',
    asset_id: '',
    installation_date: new Date().toISOString().split('T')[0],
    status: 'active',
    notes: '',
  });

  // Edit Modal State
  const [editingPrinter, setEditingPrinter] = useState<Printer | null>(null);
  const [editLocations, setEditLocations] = useState<Location[]>([]);
  const [editFormData, setEditFormData] = useState({
    name: '',
    company_id: '',
    location_id: '',
    printer_model_id: '',
    serial_number: '',
    hostname: '',
    ip_address: '',
    asset_id: '',
    installation_date: '',
    status: 'active',
    notes: '',
  });

  // Delete Modal State
  const [deletePrinterTarget, setDeletePrinterTarget] = useState<Printer | null>(null);
  const [deletePrinterForce, setDeletePrinterForce] = useState<boolean>(false);
  const [deletePrinterLoading, setDeletePrinterLoading] = useState<boolean>(false);
  const [deletePrinterError, setDeletePrinterError] = useState<string | null>(null);

  const loadPrinters = async () => {
    try {
      setLoading(true);
      const prns = await api.getPrinters({
        company_id: selectedCompanyId ? Number(selectedCompanyId) : undefined,
        location_id: selectedLocationId ? Number(selectedLocationId) : undefined,
        search: searchTerm || undefined,
      });
      setPrinters(prns);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function init() {
      const [comps, mds] = await Promise.all([
        api.getCompanies(),
        api.getPrinterModels(),
      ]);
      setCompanies(comps);
      setModels(mds);
    }
    init();
  }, []);

  useEffect(() => {
    if (selectedCompanyId) {
      api.getLocations(Number(selectedCompanyId)).then(setLocations).catch(console.error);
    } else {
      setLocations([]);
    }
    loadPrinters();
  }, [selectedCompanyId, selectedLocationId, searchTerm]);

  const openHistory = async (printer: Printer) => {
    setHistoryModalPrinter(printer);
    try {
      setHistoryLoading(true);
      const logs = await api.getPrinterHistory(printer.id);
      setHistoryLogs(logs);
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const openCompatible = async (printer: Printer) => {
    setCompatibleModalPrinter(printer);
    try {
      setPartsLoading(true);
      const parts = await api.getPrinterCompatibleParts(printer.id);
      setCompatibleParts(parts);
    } catch (err) {
      console.error(err);
    } finally {
      setPartsLoading(false);
    }
  };

  const handleCreatePrinter = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPrinter({
        ...formData,
        company_id: Number(formData.company_id),
        location_id: Number(formData.location_id),
        printer_model_id: Number(formData.printer_model_id),
      } as any);
      setCreateModalOpen(false);
      setFormData({
        name: '',
        company_id: '',
        location_id: '',
        printer_model_id: '',
        serial_number: '',
        hostname: '',
        ip_address: '',
        asset_id: '',
        installation_date: new Date().toISOString().split('T')[0],
        status: 'active',
        notes: '',
      });
      loadPrinters();
    } catch (err: any) {
      alert(err.message || 'Error creating printer');
    }
  };

  const startEditPrinter = async (printer: Printer) => {
    setEditingPrinter(printer);
    setEditFormData({
      name: printer.name,
      company_id: printer.company_id?.toString() || '',
      location_id: printer.location_id?.toString() || '',
      printer_model_id: printer.printer_model_id?.toString() || '',
      serial_number: printer.serial_number,
      hostname: printer.hostname || '',
      ip_address: printer.ip_address || '',
      asset_id: printer.asset_id || '',
      installation_date: printer.installation_date || '',
      status: printer.status,
      notes: printer.notes || '',
    });

    if (printer.company_id) {
      try {
        const locs = await api.getLocations(printer.company_id);
        setEditLocations(locs);
      } catch (err) {
        console.error(err);
      }
    } else {
      setEditLocations([]);
    }
  };

  const handleUpdatePrinter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPrinter) return;
    try {
      await api.updatePrinter(editingPrinter.id, {
        ...editFormData,
        company_id: Number(editFormData.company_id),
        location_id: Number(editFormData.location_id),
        printer_model_id: Number(editFormData.printer_model_id),
      } as any);
      setEditingPrinter(null);
      loadPrinters();
    } catch (err: any) {
      alert(err.message || 'Error updating printer');
    }
  };

  const handleDeletePrinter = async () => {
    if (!deletePrinterTarget) return;
    setDeletePrinterLoading(true);
    setDeletePrinterError(null);
    try {
      await api.deletePrinter(deletePrinterTarget.id, deletePrinterForce);
      setDeletePrinterTarget(null);
      setDeletePrinterForce(false);
      loadPrinters();
    } catch (err: any) {
      setDeletePrinterError(err.message || 'Failed to delete printer.');
    } finally {
      setDeletePrinterLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <PrinterIcon className="w-5 h-5 text-blue-600" />
            <span>Printers Asset Master</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Searchable by printer name, serial number, hostname, IP address, and asset ID. Includes model-level part compatibility, historical logs, edit and delete governance.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-blue-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Register New Printer</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by serial, hostname, IP, asset, or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none"
          >
            <option value="">All Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <select
            disabled={!selectedCompanyId}
            value={selectedLocationId}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none disabled:opacity-50"
          >
            <option value="">All Locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Printers Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 text-xs">
            Loading printers master data...
          </div>
        ) : printers.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 text-xs">
            No registered printers found matching search criteria.
          </div>
        ) : (
          printers.map((prn) => (
            <div
              key={prn.id}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{prn.name}</h3>
                    <div className="text-xs text-slate-500 font-medium">
                      {prn.model?.brand} {prn.model?.model_name}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      prn.status === 'active' 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : prn.status === 'maintenance' 
                        ? 'bg-amber-100 text-amber-800' 
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {prn.status}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      {prn.category_name || prn.model?.category?.name}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 mt-2">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Serial Number</span>
                    <strong className="text-slate-900 font-mono">{prn.serial_number}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Asset ID</span>
                    <strong className="text-slate-800 font-mono">{prn.asset_id || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Hostname</span>
                    <span className="text-slate-700 font-mono">{prn.hostname || 'None'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">IP Address</span>
                    <span className="text-slate-700 font-mono">{prn.ip_address || 'DHCP'}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between mt-2">
                  <span className="font-medium text-slate-700">{prn.company?.name}</span>
                  <span className="text-slate-400">{prn.location?.name}</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => openCompatible(prn)}
                    className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                  >
                    <PackageCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Approved Parts</span>
                  </button>

                  <button
                    onClick={() => openHistory(prn)}
                    className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                  >
                    <History className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Service Logs</span>
                  </button>
                </div>

                {canManage && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => startEditPrinter(prn)}
                      className="px-2.5 py-1.5 bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Printer</span>
                    </button>

                    <button
                      onClick={() => {
                        setDeletePrinterTarget(prn);
                        setDeletePrinterForce(false);
                        setDeletePrinterError(null);
                      }}
                      className="px-2.5 py-1.5 bg-slate-50 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* COMPATIBLE PARTS MODAL */}
      {compatibleModalPrinter && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Approved Compatible Spare Parts
                </h3>
                <div className="text-xs text-slate-500">
                  For: <strong>{compatibleModalPrinter.name}</strong> ({compatibleModalPrinter.model?.model_name})
                </div>
              </div>
              <button onClick={() => setCompatibleModalPrinter(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="p-5 max-h-96 overflow-y-auto space-y-3">
              {partsLoading ? (
                <div className="text-center py-8 text-xs text-slate-400">Loading approved parts...</div>
              ) : compatibleParts.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  No explicitly approved parts found for this model.
                </div>
              ) : (
                compatibleParts.map((p) => (
                  <div key={p.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <strong className="text-slate-900">{p.part_name}</strong>
                      <div className="text-slate-500 text-[11px]">
                        SKU: <span className="font-mono">{p.part_code}</span> | Category: {p.category?.name}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-emerald-600">{p.available_stock} {p.unit_of_measurement}</span>
                      <div className="text-[10px] text-slate-400">Available in stock</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3.5 bg-slate-50 border-t border-slate-200 text-right">
              <button
                onClick={() => setCompatibleModalPrinter(null)}
                className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE HISTORY TIMELINE MODAL */}
      {historyModalPrinter && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Service History Timeline
                </h3>
                <div className="text-xs text-slate-500">
                  Printer: <strong>{historyModalPrinter.name}</strong> (S/N: {historyModalPrinter.serial_number})
                </div>
              </div>
              <button onClick={() => setHistoryModalPrinter(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="p-5 max-h-96 overflow-y-auto space-y-4">
              {historyLoading ? (
                <div className="text-center py-8 text-xs text-slate-400">Loading service history...</div>
              ) : historyLogs.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  No previous service visits recorded for this printer.
                </div>
              ) : (
                historyLogs.map((log) => (
                  <div key={log.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-blue-600">{log.service_report?.report_number}</span>
                        <span className="text-slate-400 text-[10px]">•</span>
                        <span className="text-slate-700 font-medium">{log.service_date}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">Tech: {log.employee?.name}</span>
                    </div>

                    <div>
                      <strong className="text-slate-800 text-[11px]">Service History Log:</strong>
                      <p className="text-slate-600 mt-0.5">{log.service_history_note}</p>
                    </div>

                    <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/40">
                      <strong>Parts:</strong> {log.parts_used_summary}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3.5 bg-slate-50 border-t border-slate-200 text-right">
              <button
                onClick={() => setHistoryModalPrinter(null)}
                className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REGISTER NEW PRINTER MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">Register New Printer</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleCreatePrinter} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Printer / Asset Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Accounts Floor 14 HP M608"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Company</label>
                  <select
                    required
                    value={formData.company_id}
                    onChange={(e) => {
                      setFormData({ ...formData, company_id: e.target.value, location_id: '' });
                      api.getLocations(Number(e.target.value)).then(setLocations);
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  >
                    <option value="">Select Company...</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Location</label>
                  <select
                    required
                    disabled={!formData.company_id}
                    value={formData.location_id}
                    onChange={(e) => setFormData({ ...formData, location_id: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg disabled:opacity-50"
                  >
                    <option value="">Select Location...</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Printer Model</label>
                <select
                  required
                  value={formData.printer_model_id}
                  onChange={(e) => setFormData({ ...formData, printer_model_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Model...</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>{m.brand} - {m.model_name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Serial Number</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. W3G45A-894101"
                    value={formData.serial_number}
                    onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Asset ID</label>
                  <input
                    type="text"
                    placeholder="e.g. AST-8821"
                    value={formData.asset_id}
                    onChange={(e) => setFormData({ ...formData, asset_id: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Network Hostname</label>
                  <input
                    type="text"
                    placeholder="e.g. apx-fl14-hp01"
                    value={formData.hostname}
                    onChange={(e) => setFormData({ ...formData, hostname: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">IP Address</label>
                  <input
                    type="text"
                    placeholder="e.g. 192.168.10.45"
                    value={formData.ip_address}
                    onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-md shadow-blue-500/20"
                >
                  Save Printer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PRINTER MODAL */}
      {editingPrinter && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                  <PrinterIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Edit Printer Asset</h3>
                  <p className="text-[11px] text-slate-500">Update printer location, status, or network configurations.</p>
                </div>
              </div>
              <button onClick={() => setEditingPrinter(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleUpdatePrinter} className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Printer / Asset Name</label>
                <input
                  type="text"
                  required
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Company</label>
                  <select
                    required
                    value={editFormData.company_id}
                    onChange={async (e) => {
                      const newCompId = e.target.value;
                      setEditFormData({ ...editFormData, company_id: newCompId, location_id: '' });
                      if (newCompId) {
                        const locs = await api.getLocations(Number(newCompId));
                        setEditLocations(locs);
                      } else {
                        setEditLocations([]);
                      }
                    }}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="">Select Company...</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Location</label>
                  <select
                    required
                    disabled={!editFormData.company_id}
                    value={editFormData.location_id}
                    onChange={(e) => setEditFormData({ ...editFormData, location_id: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium disabled:opacity-50"
                  >
                    <option value="">Select Location...</option>
                    {editLocations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Printer Model</label>
                  <select
                    required
                    value={editFormData.printer_model_id}
                    onChange={(e) => setEditFormData({ ...editFormData, printer_model_id: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="">Select Model...</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>{m.brand} - {m.model_name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Operational Status</label>
                  <select
                    value={editFormData.status}
                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="active">Active (In Service)</option>
                    <option value="maintenance">Under Maintenance</option>
                    <option value="decommissioned">Decommissioned</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Serial Number</label>
                  <input
                    type="text"
                    required
                    value={editFormData.serial_number}
                    onChange={(e) => setEditFormData({ ...editFormData, serial_number: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Asset ID</label>
                  <input
                    type="text"
                    value={editFormData.asset_id}
                    onChange={(e) => setEditFormData({ ...editFormData, asset_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Network Hostname</label>
                  <input
                    type="text"
                    value={editFormData.hostname}
                    onChange={(e) => setEditFormData({ ...editFormData, hostname: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">IP Address</label>
                  <input
                    type="text"
                    value={editFormData.ip_address}
                    onChange={(e) => setEditFormData({ ...editFormData, ip_address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Maintenance Notes</label>
                <textarea
                  rows={2}
                  value={editFormData.notes}
                  onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPrinter(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  Update Printer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PRINTER CONFIRMATION MODAL */}
      {deletePrinterTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'bn' ? 'প্রিন্টার মুছে ফেলুন' : 'Delete Printer Asset'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  <strong className="text-slate-800">{deletePrinterTarget.name}</strong> (S/N: {deletePrinterTarget.serial_number})
                </p>
              </div>
            </div>

            <p className="text-slate-600 text-xs leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {lang === 'bn' 
                ? 'আপনি কি নিশ্চিত যে আপনি এই প্রিন্টারটি সিস্টেম থেকে স্থায়ীভাবে মুছে ফেলতে চান?' 
                : 'Are you sure you want to permanently delete this printer asset from the system?'}
            </p>

            {deletePrinterError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
                <div className="space-y-1">
                  <div className="font-semibold">{deletePrinterError}</div>
                  <div className="text-[11px] text-rose-600">
                    {lang === 'bn' ? 'জোরপূর্বক মুছে ফেলতে নিচের বক্সে টিক দিন।' : 'Check the box below to force delete.'}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50/60">
              <input
                type="checkbox"
                id="forceDeletePrinterCheckbox"
                checked={deletePrinterForce}
                onChange={(e) => setDeletePrinterForce(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
              />
              <label htmlFor="forceDeletePrinterCheckbox" className="text-[11px] font-semibold text-amber-900 cursor-pointer">
                {lang === 'bn' 
                  ? 'জোরপূর্বক মুছুন (Force Delete — সার্ভিস রেকর্ডসহ মুছবে)' 
                  : 'Force Delete (Delete even if service history logs exist)'}
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletePrinterLoading}
                onClick={() => {
                  setDeletePrinterTarget(null);
                  setDeletePrinterError(null);
                  setDeletePrinterForce(false);
                }}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deletePrinterLoading}
                onClick={handleDeletePrinter}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-rose-600/20 disabled:opacity-50"
              >
                {deletePrinterLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === 'bn' ? 'স্থায়ীভাবে মুছুন' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
