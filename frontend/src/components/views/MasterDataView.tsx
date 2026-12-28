'use client';

import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  Layers, 
  Users, 
  Package, 
  Plus, 
  Trash2, 
  Pencil,
  AlertTriangle,
  Loader2,
  Search,
  CheckCircle2,
  XCircle,
  FolderTree,
  Eye,
  EyeOff,
  Key,
  Shield,
  Printer,
  Tags,
  Warehouse,
  ClipboardCheck
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { Company, Employee, Location, Part, PartCategory, PrinterCategory, PrinterModel, User } from '@/lib/types';
import { api } from '@/lib/api';
import { ExtraMasterDataTabs } from '@/components/views/ExtraMasterDataTabs';

type MasterTab = 'companies' | 'locations' | 'models' | 'printer-categories' | 'employees' | 'parts' | 'part-categories' | 'stock-locations' | 'work-catalog';

interface MasterDataViewProps {
  initialTab?: MasterTab;
  lang: Language;
  currentUser: User | null;
}

export const MasterDataView: React.FC<MasterDataViewProps> = ({ 
  initialTab = 'companies',
  lang,
  currentUser
}) => {
  const t = translations[lang];

  const [activeTab, setActiveTab] = useState<MasterTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  
  // Data states
  const [companies, setCompanies] = useState<Company[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [models, setModels] = useState<PrinterModel[]>([]);
  const [printerCategories, setPrinterCategories] = useState<PrinterCategory[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [partCategories, setPartCategories] = useState<PartCategory[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // New Modals State
  const [newCompanyModal, setNewCompanyModal] = useState<boolean>(false);
  const [companyForm, setCompanyForm] = useState({ name: '', code: '', address: '', contact_person: '', contact_phone: '', contact_email: '', status: 'active' });

  const [newLocationModal, setNewLocationModal] = useState<boolean>(false);
  const [locationForm, setLocationForm] = useState({ company_id: '', name: '', code: '', address: '', description: '', status: 'active' });

  const [newPartModal, setNewPartModal] = useState<boolean>(false);
  const [partForm, setPartForm] = useState({ part_name: '', part_code: '', part_category_id: '', unit_of_measurement: 'Piece', brand: '', description: '', reorder_level: 5, status: 'active' });

  const [newModelModal, setNewModelModal] = useState<boolean>(false);
  const [modelForm, setModelForm] = useState({ brand: 'HP', model_name: '', printer_category_id: '', specifications: '', notes: '', status: 'active' });

  const [newTechModal, setNewTechModal] = useState<boolean>(false);
  const [showTechPassword, setShowTechPassword] = useState<boolean>(false);
  const [techForm, setTechForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    department: 'Technical Service Department',
    role_title: 'Field Service Technician',
    company_id: '',
    role_name: 'technician',
  });

  // Filter
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState<string>('');

  // EDIT MODALS STATE
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [editCompanyForm, setEditCompanyForm] = useState({ name: '', code: '', address: '', contact_person: '', contact_phone: '', contact_email: '', status: 'active' });

  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [editLocationForm, setEditLocationForm] = useState({ company_id: '', name: '', code: '', address: '', description: '', status: 'active' });

  const [editingModel, setEditingModel] = useState<PrinterModel | null>(null);
  const [editModelForm, setEditModelForm] = useState({ brand: 'HP', model_name: '', printer_category_id: '', specifications: '', notes: '', status: 'active' });

  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editEmployeeForm, setEditEmployeeForm] = useState({ name: '', employee_id: '', company_id: '', department: '', phone: '', role_title: '', active_status: true, password: '' });

  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [editPartForm, setEditPartForm] = useState({ part_name: '', part_code: '', part_category_id: '', unit_of_measurement: 'Piece', brand: '', description: '', reorder_level: 5, status: 'active' });

  // DELETE MODAL STATE
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'company' | 'location' | 'model' | 'employee' | 'part';
    id: number;
    name: string;
    code?: string;
  } | null>(null);
  const [deleteForce, setDeleteForce] = useState<boolean>(false);
  const [deleteLoading, setDeleteLoading] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [comps, locs, emps, mds, pcats, prts, partCats] = await Promise.all([
        api.getCompanies(),
        api.getLocations(),
        api.getEmployees(),
        api.getPrinterModels(),
        api.getPrinterCategories(),
        api.getParts(),
        api.getPartCategories(),
      ]);
      setCompanies(comps);
      setLocations(locs);
      setEmployees(emps);
      setModels(mds);
      setPrinterCategories(pcats);
      setParts(prts);
      setPartCategories(partCats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // CREATE HANDLERS
  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCompany(companyForm as any);
      setNewCompanyModal(false);
      setCompanyForm({ name: '', code: '', address: '', contact_person: '', contact_phone: '', contact_email: '', status: 'active' });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating company');
    }
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createLocation({
        ...locationForm,
        company_id: Number(locationForm.company_id),
      } as any);
      setNewLocationModal(false);
      setLocationForm({ company_id: '', name: '', code: '', address: '', description: '', status: 'active' });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating location');
    }
  };

  const handleCreatePart = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPart({
        ...partForm,
        part_category_id: Number(partForm.part_category_id),
        reorder_level: Number(partForm.reorder_level),
      } as any);
      setNewPartModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating part');
    }
  };

  const handleCreateModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelForm.printer_category_id) {
      alert(lang === 'bn' ? 'অনুগ্রহ করে প্রিন্টার ক্যাটাগরি নির্বাচন করুন।' : 'Please select a printer category');
      return;
    }
    try {
      await api.createPrinterModel({
        brand: modelForm.brand,
        model_name: modelForm.model_name,
        printer_category_id: Number(modelForm.printer_category_id),
        specifications: modelForm.specifications,
        notes: modelForm.notes,
        status: modelForm.status as any,
      });
      setNewModelModal(false);
      setModelForm({ brand: 'HP', model_name: '', printer_category_id: '', specifications: '', notes: '', status: 'active' });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating printer model');
    }
  };

  const handleCreateTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techForm.email || !techForm.password) {
      alert(lang === 'bn' ? 'লগইন ইমেইল এবং পাসওয়ার্ড প্রদান করুন।' : 'Please provide login email and password');
      return;
    }
    try {
      await api.createTechnician({
        name: techForm.name,
        email: techForm.email,
        password: techForm.password,
        phone: techForm.phone,
        department: techForm.department,
        role_title: techForm.role_title,
        company_id: techForm.company_id ? Number(techForm.company_id) : null,
        role_name: techForm.role_name,
      });
      setNewTechModal(false);
      setTechForm({
        name: '',
        email: '',
        password: '',
        phone: '',
        department: 'Technical Service Department',
        role_title: 'Field Service Technician',
        company_id: '',
        role_name: 'technician',
      });
      loadData();
      alert(lang === 'bn' ? 'টেকনিশিয়ান সফলভাবে তৈরি হয়েছে! সে এখন লগইন করতে পারবে।' : 'Technician account successfully created! They can now log in.');
    } catch (err: any) {
      alert(err.message || 'Error creating technician');
    }
  };

  // EDIT OPEN HANDLERS
  const startEditCompany = (c: Company) => {
    setEditingCompany(c);
    setEditCompanyForm({
      name: c.name,
      code: c.code,
      address: c.address || '',
      contact_person: c.contact_person || '',
      contact_phone: c.contact_phone || '',
      contact_email: c.contact_email || '',
      status: c.status,
    });
  };

  const startEditLocation = (l: Location) => {
    setEditingLocation(l);
    setEditLocationForm({
      company_id: l.company_id?.toString() || '',
      name: l.name,
      code: l.code,
      address: l.address || '',
      description: l.description || '',
      status: l.status,
    });
  };

  const startEditModel = (m: PrinterModel) => {
    setEditingModel(m);
    setEditModelForm({
      brand: m.brand,
      model_name: m.model_name,
      printer_category_id: m.printer_category_id?.toString() || '',
      specifications: m.specifications || '',
      notes: m.notes || '',
      status: m.status,
    });
  };

  const startEditEmployee = (emp: Employee) => {
    setEditingEmployee(emp);
    setEditEmployeeForm({
      name: emp.name,
      employee_id: emp.employee_id,
      company_id: emp.company_id?.toString() || '',
      department: emp.department || '',
      phone: emp.phone || '',
      role_title: emp.role_title,
      active_status: !!emp.active_status,
      password: '',
    });
  };

  const startEditPart = (p: Part) => {
    setEditingPart(p);
    setEditPartForm({
      part_name: p.part_name,
      part_code: p.part_code,
      part_category_id: p.part_category_id?.toString() || '',
      unit_of_measurement: p.unit_of_measurement,
      brand: p.brand || '',
      description: p.description || '',
      reorder_level: p.reorder_level,
      status: p.status,
    });
  };

  // EDIT SUBMIT HANDLERS
  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany) return;
    try {
      await api.updateCompany(editingCompany.id, editCompanyForm as any);
      setEditingCompany(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error updating company');
    }
  };

  const handleUpdateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLocation) return;
    try {
      await api.updateLocation(editingLocation.id, {
        ...editLocationForm,
        company_id: Number(editLocationForm.company_id),
      } as any);
      setEditingLocation(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error updating location');
    }
  };

  const handleUpdateModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModel) return;
    try {
      await api.updatePrinterModel(editingModel.id, {
        brand: editModelForm.brand,
        model_name: editModelForm.model_name,
        printer_category_id: Number(editModelForm.printer_category_id),
        specifications: editModelForm.specifications,
        notes: editModelForm.notes,
        status: editModelForm.status as any,
      });
      setEditingModel(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error updating printer model');
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    try {
      await api.updateEmployee(editingEmployee.id, {
        name: editEmployeeForm.name,
        employee_id: editEmployeeForm.employee_id,
        company_id: editEmployeeForm.company_id ? Number(editEmployeeForm.company_id) : null,
        department: editEmployeeForm.department,
        phone: editEmployeeForm.phone,
        role_title: editEmployeeForm.role_title,
        active_status: editEmployeeForm.active_status,
        password: editEmployeeForm.password || undefined,
      } as any);
      setEditingEmployee(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error updating employee');
    }
  };

  const handleUpdatePart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPart) return;
    try {
      await api.updatePart(editingPart.id, {
        ...editPartForm,
        part_category_id: Number(editPartForm.part_category_id),
        reorder_level: Number(editPartForm.reorder_level),
      } as any);
      setEditingPart(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error updating part');
    }
  };

  // DELETE CONFIRMATION HANDLER
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      if (deleteTarget.type === 'company') {
        await api.deleteCompany(deleteTarget.id, deleteForce);
      } else if (deleteTarget.type === 'location') {
        await api.deleteLocation(deleteTarget.id, deleteForce);
      } else if (deleteTarget.type === 'model') {
        await api.deletePrinterModel(deleteTarget.id, deleteForce);
      } else if (deleteTarget.type === 'employee') {
        await api.deleteEmployee(deleteTarget.id, deleteForce);
      } else if (deleteTarget.type === 'part') {
        await api.deletePart(deleteTarget.id, deleteForce);
      }
      setDeleteTarget(null);
      setDeleteForce(false);
      loadData();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete item.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Banner & Tab Navigation */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FolderTree className="w-5 h-5 text-blue-600" />
            <span>Master Data Governance</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin configuration for corporate entities, client branches, technician profiles, printer hardware models, and spare parts. Full edit and delete permissions.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-1">
          {[
            { id: 'companies', label: t.companies, icon: Building2, count: companies.length },
            { id: 'locations', label: t.locations, icon: MapPin, count: locations.length },
            { id: 'models', label: t.printerModels, icon: Layers, count: models.length },
            { id: 'printer-categories', label: t.printerCategories, icon: Tags, count: printerCategories.length },
            { id: 'employees', label: t.employees, icon: Users, count: employees.length },
            { id: 'parts', label: t.partsMaster, icon: Package, count: parts.length },
            { id: 'part-categories', label: t.partCategories, icon: Tags, count: partCategories.length },
            { id: 'stock-locations', label: lang === 'bn' ? 'গুদাম' : 'Stock Locations', icon: Warehouse, count: 0 },
            { id: 'work-catalog', label: t.serviceCatalog, icon: ClipboardCheck, count: 0 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: COMPANIES */}
      {activeTab === 'companies' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Registered Companies & Clients</h3>
              <p className="text-xs text-slate-500">Corporate client entities and partners.</p>
            </div>
            <button
              onClick={() => setNewCompanyModal(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Company</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map((c) => (
              <div key={c.id} className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm space-y-3 bg-white flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                        {c.code}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{c.name}</h4>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      c.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {c.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 mt-2">
                    <div>{c.address || 'Address not listed'}</div>
                    <div className="text-slate-400 text-[11px]">
                      Contact: {c.contact_person || 'N/A'} ({c.contact_phone || 'No phone'})
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] text-slate-500 flex justify-between font-medium">
                    <span>{c.locations_count ?? 0} Locations</span>
                    <span>{c.printers_count ?? 0} Printers</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => startEditCompany(c)}
                      className="flex-1 px-2.5 py-1.5 bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => {
                        setDeleteTarget({ type: 'company', id: c.id, name: c.name, code: c.code });
                        setDeleteForce(false);
                        setDeleteError(null);
                      }}
                      className="px-2.5 py-1.5 bg-slate-50 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      title="Delete Company"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: LOCATIONS */}
      {activeTab === 'locations' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Company Locations & Service Depots</h3>
              <p className="text-xs text-slate-500">Every location belongs strictly to a company.</p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedCompanyFilter}
                onChange={(e) => setSelectedCompanyFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
              >
                <option value="">Filter by Company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <button
                onClick={() => setNewLocationModal(true)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Location</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {locations
              .filter(l => !selectedCompanyFilter || l.company_id.toString() === selectedCompanyFilter)
              .map((loc) => (
                <div key={loc.id} className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm space-y-3 bg-white flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                          {loc.code}
                        </span>
                        <h4 className="font-bold text-slate-900 text-sm mt-1">{loc.name}</h4>
                        <div className="text-xs text-blue-600 font-semibold">{loc.company?.name}</div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        loc.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {loc.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 mt-2">{loc.address || 'Address not listed'}</div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] text-slate-400 font-medium">
                      {loc.printers_count ?? 0} Registered Printers
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => startEditLocation(loc)}
                        className="flex-1 px-2.5 py-1.5 bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => {
                          setDeleteTarget({ type: 'location', id: loc.id, name: loc.name, code: loc.code });
                          setDeleteForce(false);
                          setDeleteError(null);
                        }}
                        className="px-2.5 py-1.5 bg-slate-50 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        title="Delete Location"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 3: PRINTER MODELS */}
      {activeTab === 'models' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                {lang === 'bn' ? 'প্রিন্টার হার্ডওয়্যার মডেলসমূহ' : 'Printer Hardware Models'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'bn' ? 'সার্ভিস সাপোর্টেড সকল ব্র্যান্ড ও মডেল ক্যাটালগ' : 'Supported commercial brands, models, and specifications.'}
              </p>
            </div>
            <button
              onClick={() => setNewModelModal(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all hover:scale-105 active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'নতুন মডেল যোগ করুন' : 'Add Printer Model'}</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-2.5 px-4">Brand</th>
                  <th className="py-2.5 px-4">Model Name</th>
                  <th className="py-2.5 px-4">Printer Category</th>
                  <th className="py-2.5 px-4">Hardware Specifications</th>
                  <th className="py-2.5 px-4 text-center">Active Printers</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {models.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-bold text-slate-900">{m.brand}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">{m.model_name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{m.category?.name}</td>
                    <td className="py-2.5 px-4 text-slate-500 text-[11px]">{m.specifications || 'N/A'}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-slate-700">{m.printers_count ?? 0}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => startEditModel(m)}
                          className="p-1.5 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-lg transition-colors"
                          title="Edit Model"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setDeleteTarget({ type: 'model', id: m.id, name: `${m.brand} ${m.model_name}` });
                            setDeleteForce(false);
                            setDeleteError(null);
                          }}
                          className="p-1.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-lg transition-colors"
                          title="Delete Model"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: EMPLOYEES */}
      {activeTab === 'employees' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                {lang === 'bn' ? 'সার্টিফাইড ফিল্ড টেকনিশিয়ান ও কর্মকর্তা' : 'Certified Field Engineers & Personnel'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'bn' ? 'লগইন অ্যাকাউন্ট ও নিজস্ব ট্রাঙ্ক ইনভেন্টরিসহ টেকনিশিয়ান তালিকা' : 'Registered field engineers with login credentials and mobile trunk inventory.'}
              </p>
            </div>
            <button
              onClick={() => setNewTechModal(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all hover:scale-105 active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'নতুন টেকনিশিয়ান যোগ করুন (ইউজার সহ)' : 'Add Certified Technician'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {employees.map((e) => (
              <div key={e.id} className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm space-y-3 bg-white flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center flex-shrink-0">
                        {e.user?.avatar ? (
                          <img src={e.user.avatar} alt={e.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-slate-600">
                            {e.name?.charAt(0)?.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                          {e.employee_id}
                        </span>
                        <h4 className="font-bold text-slate-900 text-sm mt-1">{e.name}</h4>
                        <div className="text-xs text-slate-600">{e.role_title} ({e.department || 'Field Ops'})</div>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      e.active_status ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {e.active_status ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-400 pt-2 border-t border-slate-100 mt-2">
                    Phone: {e.phone || 'N/A'} {e.user?.email && `| Email: ${e.user.email}`}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => startEditEmployee(e)}
                    className="flex-1 px-2.5 py-1.5 bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => {
                      setDeleteTarget({ type: 'employee', id: e.id, name: e.name, code: e.employee_id });
                      setDeleteForce(false);
                      setDeleteError(null);
                    }}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    title="Delete Employee"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: PARTS MASTER */}
      {activeTab === 'parts' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Spare Parts Master Catalog</h3>
              <p className="text-xs text-slate-500">Tracked across central warehouse and mobile trunk kits.</p>
            </div>
            <button
              onClick={() => setNewPartModal(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Spare Part</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-2.5 px-4">Part SKU</th>
                  <th className="py-2.5 px-4">Part Description</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">UOM</th>
                  <th className="py-2.5 px-4 text-center">Reorder Level</th>
                  <th className="py-2.5 px-4 text-center">Net Available</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{p.part_code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">{p.part_name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{p.category?.name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{p.unit_of_measurement}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-slate-700">{p.reorder_level}</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-600 font-mono text-sm">
                      {p.total_available ?? 0}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => startEditPart(p)}
                          className="p-1.5 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-lg transition-colors"
                          title="Edit Part"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setDeleteTarget({ type: 'part', id: p.id, name: p.part_name, code: p.part_code });
                            setDeleteForce(false);
                            setDeleteError(null);
                          }}
                          className="p-1.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-lg transition-colors"
                          title="Delete Part"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* -------------------- CREATE MODALS ------------------------------------- */}
      {/* ========================================================================= */}

      {/* CREATE COMPANY MODAL */}
      {newCompanyModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Add New Company</h3>
            <form onSubmit={handleCreateCompany} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Company Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Financial Group"
                  value={companyForm.name}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Company Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. APX"
                  value={companyForm.code}
                  onChange={(e) => setCompanyForm({ ...companyForm, code: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono uppercase"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Office Address</label>
                <input
                  type="text"
                  placeholder="Street address"
                  value={companyForm.address}
                  onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={companyForm.contact_person}
                    onChange={(e) => setCompanyForm({ ...companyForm, contact_person: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone</label>
                  <input
                    type="text"
                    value={companyForm.contact_phone}
                    onChange={(e) => setCompanyForm({ ...companyForm, contact_phone: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button type="button" onClick={() => setNewCompanyModal(false)} className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg">Cancel</button>
                <button type="submit" className="px-5 py-1.5 bg-blue-600 text-white rounded-lg font-bold">Save Company</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE LOCATION MODAL */}
      {newLocationModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Add Location / Depot</h3>
            <form onSubmit={handleCreateLocation} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Parent Company</label>
                <select
                  required
                  value={locationForm.company_id}
                  onChange={(e) => setLocationForm({ ...locationForm, company_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Company...</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Location Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Gulshan Corporate Branch"
                  value={locationForm.name}
                  onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Location Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. APX-GLN-01"
                  value={locationForm.code}
                  onChange={(e) => setLocationForm({ ...locationForm, code: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono uppercase"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Address</label>
                <input
                  type="text"
                  placeholder="Street or Building"
                  value={locationForm.address}
                  onChange={(e) => setLocationForm({ ...locationForm, address: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button type="button" onClick={() => setNewLocationModal(false)} className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg">Cancel</button>
                <button type="submit" className="px-5 py-1.5 bg-blue-600 text-white rounded-lg font-bold">Save Location</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE PART MODAL */}
      {newPartModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Add Spare Part</h3>
            <form onSubmit={handleCreatePart} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Part Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HP RM2-1256 Separation Roller"
                  value={partForm.part_name}
                  onChange={(e) => setPartForm({ ...partForm, part_name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Part SKU / Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. PRT-HP-R1256"
                  value={partForm.part_code}
                  onChange={(e) => setPartForm({ ...partForm, part_code: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono uppercase"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Part Category</label>
                <select
                  required
                  value={partForm.part_category_id}
                  onChange={(e) => setPartForm({ ...partForm, part_category_id: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                >
                  <option value="">Select Category...</option>
                  {partCategories.map((pc) => (
                    <option key={pc.id} value={pc.id}>{pc.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    required
                    value={partForm.unit_of_measurement}
                    onChange={(e) => setPartForm({ ...partForm, unit_of_measurement: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Reorder Level</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={partForm.reorder_level}
                    onChange={(e) => setPartForm({ ...partForm, reorder_level: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button type="button" onClick={() => setNewPartModal(false)} className="px-4 py-1.5 border border-slate-200 text-slate-600 rounded-lg">Cancel</button>
                <button type="submit" className="px-5 py-1.5 bg-blue-600 text-white rounded-lg font-bold">Save Part</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE PRINTER MODEL MODAL */}
      {newModelModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                <Printer className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'bn' ? 'নতুন প্রিন্টার মডেল যোগ করুন' : 'Add Printer Model'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'ব্র্যান্ড, মডেলের নাম এবং হার্ডওয়্যার ক্যাটাগরি নির্ধারণ করুন' : 'Define commercial brand, model, and hardware category'}
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateModel} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Brand / Manufacturer</label>
                <select
                  required
                  value={modelForm.brand}
                  onChange={(e) => setModelForm({ ...modelForm, brand: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                >
                  <option value="HP">HP (Hewlett Packard)</option>
                  <option value="Canon">Canon</option>
                  <option value="Epson">Epson</option>
                  <option value="Brother">Brother</option>
                  <option value="Ricoh">Ricoh</option>
                  <option value="Xerox">Xerox</option>
                  <option value="Pantum">Pantum</option>
                  <option value="Konica Minolta">Konica Minolta</option>
                  <option value="Lexmark">Lexmark</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {lang === 'bn' ? 'মডেলের নাম (Model Name)' : 'Model Name'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. LaserJet Pro M404dn / EcoTank L3250"
                  value={modelForm.model_name}
                  onChange={(e) => setModelForm({ ...modelForm, model_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {lang === 'bn' ? 'প্রিন্টার ক্যাটাগরি' : 'Printer Category'}
                </label>
                <select
                  required
                  value={modelForm.printer_category_id}
                  onChange={(e) => setModelForm({ ...modelForm, printer_category_id: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                >
                  <option value="">{lang === 'bn' ? 'ক্যাটাগরি নির্বাচন করুন...' : 'Select Category...'}</option>
                  {printerCategories.map((pc) => (
                    <option key={pc.id} value={pc.id}>{pc.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {lang === 'bn' ? 'স্পেসিফিকেশন (ঐচ্ছিক)' : 'Hardware Specifications'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Monochrome, 38 ppm, Duplex, Gigabit LAN"
                  value={modelForm.specifications}
                  onChange={(e) => setModelForm({ ...modelForm, specifications: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  placeholder="Additional maintenance guidelines or model notes..."
                  value={modelForm.notes}
                  onChange={(e) => setModelForm({ ...modelForm, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewModelModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  {lang === 'bn' ? 'মডেল সংরক্ষণ করুন' : 'Save Printer Model'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE TECHNICIAN / EMPLOYEE MODAL */}
      {newTechModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'bn' ? 'নতুন টেকনিশিয়ান / কর্মী তৈরি করুন' : 'Add Certified Technician with Login'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn' 
                    ? 'টেকনিশিয়ানের লগইন ইমেইল ও পাসওয়ার্ড প্রদান করুন। সে এই তথ্য দিয়ে লগইন করতে পারবে।'
                    : 'Provide name, login credentials, and designation.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateTechnician} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {lang === 'bn' ? 'পুরো নাম (Full Name)' : 'Technician Full Name'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tanvir Ahmed"
                  value={techForm.name}
                  onChange={(e) => setTechForm({ ...techForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                    <Key className="w-3.5 h-3.5 text-blue-600" />
                    <span>{lang === 'bn' ? 'লগইন ইমেইল (Login Email)' : 'Login Email'}</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="tanvir@glade.com"
                    value={techForm.email}
                    onChange={(e) => setTechForm({ ...techForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 font-medium bg-blue-50/30"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-blue-600" />
                    <span>{lang === 'bn' ? 'লগইন পাসওয়ার্ড (Password)' : 'Login Password'}</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showTechPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Min 6 characters"
                      value={techForm.password}
                      onChange={(e) => setTechForm({ ...techForm, password: e.target.value })}
                      className="w-full px-3 py-2 pr-9 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 font-medium bg-blue-50/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTechPassword(!showTechPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showTechPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    placeholder="+880 1712-000000"
                    value={techForm.phone}
                    onChange={(e) => setTechForm({ ...techForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'পদবী (Role Title)' : 'Designation / Role Title'}
                  </label>
                  <input
                    type="text"
                    required
                    value={techForm.role_title}
                    onChange={(e) => setTechForm({ ...techForm, role_title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'বিভাগ (Department)' : 'Department'}
                  </label>
                  <input
                    type="text"
                    value={techForm.department}
                    onChange={(e) => setTechForm({ ...techForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'bn' ? 'অধিভুক্ত কোম্পানি' : 'Assigned Company'}
                  </label>
                  <select
                    value={techForm.company_id}
                    onChange={(e) => setTechForm({ ...techForm, company_id: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50"
                  >
                    <option value="">Glade Service Central Team</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewTechModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  {lang === 'bn' ? 'টেকনিশিয়ান তৈরি করুন' : 'Create Technician Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* -------------------- EDIT MODALS ---------------------------------------- */}
      {/* ========================================================================= */}

      {/* EDIT COMPANY MODAL */}
      {editingCompany && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Edit Company</h3>
                <p className="text-[11px] text-slate-500">Update corporate details and active status.</p>
              </div>
            </div>

            <form onSubmit={handleUpdateCompany} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Company Name</label>
                <input
                  type="text"
                  required
                  value={editCompanyForm.name}
                  onChange={(e) => setEditCompanyForm({ ...editCompanyForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Company Code</label>
                  <input
                    type="text"
                    required
                    value={editCompanyForm.code}
                    onChange={(e) => setEditCompanyForm({ ...editCompanyForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={editCompanyForm.status}
                    onChange={(e) => setEditCompanyForm({ ...editCompanyForm, status: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Office Address</label>
                <input
                  type="text"
                  value={editCompanyForm.address}
                  onChange={(e) => setEditCompanyForm({ ...editCompanyForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={editCompanyForm.contact_person}
                    onChange={(e) => setEditCompanyForm({ ...editCompanyForm, contact_person: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone</label>
                  <input
                    type="text"
                    value={editCompanyForm.contact_phone}
                    onChange={(e) => setEditCompanyForm({ ...editCompanyForm, contact_phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Contact Email</label>
                <input
                  type="email"
                  value={editCompanyForm.contact_email}
                  onChange={(e) => setEditCompanyForm({ ...editCompanyForm, contact_email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCompany(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  Update Company
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT LOCATION MODAL */}
      {editingLocation && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Edit Location</h3>
                <p className="text-[11px] text-slate-500">Update depot name, address, or parent company.</p>
              </div>
            </div>

            <form onSubmit={handleUpdateLocation} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Parent Company</label>
                <select
                  required
                  value={editLocationForm.company_id}
                  onChange={(e) => setEditLocationForm({ ...editLocationForm, company_id: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Location Name</label>
                <input
                  type="text"
                  required
                  value={editLocationForm.name}
                  onChange={(e) => setEditLocationForm({ ...editLocationForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Location Code</label>
                  <input
                    type="text"
                    required
                    value={editLocationForm.code}
                    onChange={(e) => setEditLocationForm({ ...editLocationForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={editLocationForm.status}
                    onChange={(e) => setEditLocationForm({ ...editLocationForm, status: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Address</label>
                <input
                  type="text"
                  value={editLocationForm.address}
                  onChange={(e) => setEditLocationForm({ ...editLocationForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description / Notes</label>
                <input
                  type="text"
                  value={editLocationForm.description}
                  onChange={(e) => setEditLocationForm({ ...editLocationForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingLocation(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  Update Location
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PRINTER MODEL MODAL */}
      {editingModel && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <Printer className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Edit Printer Model</h3>
                <p className="text-[11px] text-slate-500">Update brand, model specifications, or category.</p>
              </div>
            </div>

            <form onSubmit={handleUpdateModel} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Brand</label>
                  <select
                    required
                    value={editModelForm.brand}
                    onChange={(e) => setEditModelForm({ ...editModelForm, brand: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="HP">HP</option>
                    <option value="Canon">Canon</option>
                    <option value="Epson">Epson</option>
                    <option value="Brother">Brother</option>
                    <option value="Ricoh">Ricoh</option>
                    <option value="Xerox">Xerox</option>
                    <option value="Pantum">Pantum</option>
                    <option value="Konica Minolta">Konica Minolta</option>
                    <option value="Lexmark">Lexmark</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={editModelForm.status}
                    onChange={(e) => setEditModelForm({ ...editModelForm, status: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Model Name</label>
                <input
                  type="text"
                  required
                  value={editModelForm.model_name}
                  onChange={(e) => setEditModelForm({ ...editModelForm, model_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Category</label>
                <select
                  required
                  value={editModelForm.printer_category_id}
                  onChange={(e) => setEditModelForm({ ...editModelForm, printer_category_id: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                >
                  <option value="">Select Category...</option>
                  {printerCategories.map((pc) => (
                    <option key={pc.id} value={pc.id}>{pc.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Hardware Specifications</label>
                <input
                  type="text"
                  value={editModelForm.specifications}
                  onChange={(e) => setEditModelForm({ ...editModelForm, specifications: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editModelForm.notes}
                  onChange={(e) => setEditModelForm({ ...editModelForm, notes: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingModel(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  Update Model
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT EMPLOYEE / TECHNICIAN MODAL */}
      {editingEmployee && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Edit Employee / Technician</h3>
                <p className="text-[11px] text-slate-500">Update employee details, role, or reset password.</p>
              </div>
            </div>

            <form onSubmit={handleUpdateEmployee} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editEmployeeForm.name}
                  onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Employee ID</label>
                  <input
                    type="text"
                    required
                    value={editEmployeeForm.employee_id}
                    onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, employee_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Active Status</label>
                  <select
                    value={editEmployeeForm.active_status ? '1' : '0'}
                    onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, active_status: e.target.value === '1' })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Role Title</label>
                  <input
                    type="text"
                    required
                    value={editEmployeeForm.role_title}
                    onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, role_title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Department</label>
                  <input
                    type="text"
                    value={editEmployeeForm.department}
                    onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone</label>
                  <input
                    type="text"
                    value={editEmployeeForm.phone}
                    onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Assigned Company</label>
                  <select
                    value={editEmployeeForm.company_id}
                    onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, company_id: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50"
                  >
                    <option value="">Glade Service Central Team</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                  <Key className="w-3.5 h-3.5 text-blue-600" />
                  <span>New Login Password (Leave blank to keep unchanged)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Leave empty if not changing"
                  value={editEmployeeForm.password}
                  onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, password: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  Update Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SPARE PART MODAL */}
      {editingPart && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Edit Spare Part</h3>
                <p className="text-[11px] text-slate-500">Update part SKU, category, or reorder parameters.</p>
              </div>
            </div>

            <form onSubmit={handleUpdatePart} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Part Name</label>
                <input
                  type="text"
                  required
                  value={editPartForm.part_name}
                  onChange={(e) => setEditPartForm({ ...editPartForm, part_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Part SKU / Code</label>
                  <input
                    type="text"
                    required
                    value={editPartForm.part_code}
                    onChange={(e) => setEditPartForm({ ...editPartForm, part_code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={editPartForm.status}
                    onChange={(e) => setEditPartForm({ ...editPartForm, status: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Category</label>
                <select
                  required
                  value={editPartForm.part_category_id}
                  onChange={(e) => setEditPartForm({ ...editPartForm, part_category_id: e.target.value })}
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 font-medium"
                >
                  <option value="">Select Category...</option>
                  {partCategories.map((pc) => (
                    <option key={pc.id} value={pc.id}>{pc.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    required
                    value={editPartForm.unit_of_measurement}
                    onChange={(e) => setEditPartForm({ ...editPartForm, unit_of_measurement: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Reorder Level</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editPartForm.reorder_level}
                    onChange={(e) => setEditPartForm({ ...editPartForm, reorder_level: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Brand</label>
                <input
                  type="text"
                  value={editPartForm.brand}
                  onChange={(e) => setEditPartForm({ ...editPartForm, brand: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <input
                  type="text"
                  value={editPartForm.description}
                  onChange={(e) => setEditPartForm({ ...editPartForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPart(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-500/20"
                >
                  Update Part
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* -------------------- UNIFIED DELETE CONFIRMATION MODAL ------------------ */}
      {/* ========================================================================= */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'bn' ? 'মুছে ফেলতে নিশ্চিত করুন' : 'Confirm Permanent Deletion'}
                </h3>
                <p className="text-[11px] text-slate-500 capitalize">
                  {deleteTarget.type}: <strong className="text-slate-800">{deleteTarget.name}</strong> {deleteTarget.code ? `(${deleteTarget.code})` : ''}
                </p>
              </div>
            </div>

            <p className="text-slate-600 text-xs leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {lang === 'bn' 
                ? 'আপনি কি নিশ্চিত যে আপনি এটি সিস্টেম থেকে স্থায়ীভাবে মুছে ফেলতে চান? এই অ্যাকশনটি ফিরিয়ে আনা যাবে না।' 
                : 'Are you sure you want to permanently delete this item? This action cannot be undone.'}
            </p>

            {deleteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
                <div className="space-y-1">
                  <div className="font-semibold">{deleteError}</div>
                  <div className="text-[11px] text-rose-600">
                    {lang === 'bn' ? 'নিচের বক্সে টিক দিয়ে জোরপূর্বক মুছে ফেলুন (Force Delete)।' : 'Check the box below to force delete.'}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50/60">
              <input
                type="checkbox"
                id="forceDeleteCheckbox"
                checked={deleteForce}
                onChange={(e) => setDeleteForce(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
              />
              <label htmlFor="forceDeleteCheckbox" className="text-[11px] font-semibold text-amber-900 cursor-pointer">
                {lang === 'bn' 
                  ? 'জোরপূর্বক মুছুন (Force Delete — সংযুক্ত রেকর্ড থাকলে সহ মুছবে)' 
                  : 'Force Delete (Remove along with all associated history/links)'}
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                  setDeleteForce(false);
                }}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleConfirmDelete}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md shadow-rose-600/20 disabled:opacity-50"
              >
                {deleteLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === 'bn' ? 'স্থায়ীভাবে মুছুন' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {(activeTab === 'printer-categories' ||
        activeTab === 'part-categories' ||
        activeTab === 'stock-locations' ||
        activeTab === 'work-catalog') && (
        <ExtraMasterDataTabs
          tab={activeTab}
          lang={lang}
          companies={companies}
          employees={employees}
          onDataChanged={loadData}
        />
      )}
    </div>
  );
};
