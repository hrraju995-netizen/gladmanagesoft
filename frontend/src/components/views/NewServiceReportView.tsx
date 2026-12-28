'use client';

import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  User as UserIcon, 
  Printer, 
  Layers, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Wrench, 
  Package, 
  FileCheck, 
  ArrowRight, 
  ArrowLeft,
  Search,
  Info,
  Calendar,
  Clock,
  Loader2,
  Minus,
  Check,
  AlertTriangle
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { 
  Company, 
  Employee, 
  Location, 
  Part, 
  PartCategory, 
  Printer as PrinterType, 
  ServiceReport,
  ServiceWorkCatalogItem, 
  StockLocation, 
  User 
} from '@/lib/types';
import { api } from '@/lib/api';
import { showToast } from '@/components/Toast';

interface NewServiceReportViewProps {
  lang: Language;
  currentUser: User | null;
  editingReport?: ServiceReport | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export interface FormPrinterPart {
  part_category_id: number | '';
  part_id: number;
  stock_location_id: number;
  quantity: number;
  part_obj?: Part;
}

export interface FormPrinterItem {
  printer_id: number;
  printer_obj: PrinterType;
  serial_number_override: string;
  hostname_override: string;
  problem_complaint: string;
  work_performed_details: string;
  findings_test_results: string;
  recommendations: string;
  service_history_note: string;
  work_catalog_ids: number[];
  no_parts_used: boolean;
  parts: FormPrinterPart[];
  compatible_parts?: Part[];
  loading_parts?: boolean;
}

export const NewServiceReportView: React.FC<NewServiceReportViewProps> = ({
  lang,
  currentUser,
  editingReport,
  onSuccess,
  onCancel,
}) => {
  const t = translations[lang];

  // Current Step (1 through 8)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Master Data Cache
  const [companies, setCompanies] = useState<Company[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [availablePrinters, setAvailablePrinters] = useState<PrinterType[]>([]);
  const [partCategories, setPartCategories] = useState<PartCategory[]>([]);
  const [workCatalog, setWorkCatalog] = useState<ServiceWorkCatalogItem[]>([]);
  const [stockLocations, setStockLocations] = useState<StockLocation[]>([]);

  // Form State: Date & Start Time upfront
  const [serviceDate, setServiceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [serviceTime, setServiceTime] = useState<string>(
    new Date().toTimeString().slice(0, 5)
  );
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | ''>('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | ''>('');
  const [selectedLocationId, setSelectedLocationId] = useState<number | ''>('');
  const [overallVisitNote, setOverallVisitNote] = useState<string>('');
  
  // Selected Printers array
  const [printerItems, setPrinterItems] = useState<FormPrinterItem[]>([]);

  // UI state
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingLocations, setLoadingLocations] = useState<boolean>(false);
  const [loadingPrinters, setLoadingPrinters] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [printerSearchTerm, setPrinterSearchTerm] = useState<string>('');
  const [printerModels, setPrinterModels] = useState<any[]>([]);

  // Inline Quick-Create Modals inside Wizard
  const [quickLocModal, setQuickLocModal] = useState<boolean>(false);
  const [quickLocForm, setQuickLocForm] = useState({ name: '', code: '', address: '' });
  const [quickLocSaving, setQuickLocSaving] = useState<boolean>(false);

  const [quickPrinterModal, setQuickPrinterModal] = useState<boolean>(false);
  const [quickPrinterForm, setQuickPrinterForm] = useState({ name: '', printer_model_id: '', serial_number: '', ip_address: '' });
  const [quickPrinterSaving, setQuickPrinterSaving] = useState<boolean>(false);

  const canManageCompanies = !!(currentUser?.is_super_admin || currentUser?.role === 'super_admin' || currentUser?.permissions?.includes('companies.manage'));
  const canManagePrinters = !!(currentUser?.is_super_admin || currentUser?.role === 'super_admin' || currentUser?.permissions?.includes('printers.manage'));

  // Initial Data Load
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        const [comps, emps, pcats, wcat, slocs, pmodels] = await Promise.all([
          api.getCompanies('active'),
          api.getEmployees(true),
          api.getPartCategories(),
          api.getServiceWorkCatalog(),
          api.getStockLocations(),
          api.getPrinterModels().catch(() => []),
        ]);
        setCompanies(comps);
        setEmployees(emps);
        setPartCategories(pcats);
        setWorkCatalog(wcat.filter(w => w.status === 'active'));
        setStockLocations(slocs);
        setPrinterModels(pmodels);

        // Pre-fill when editing an existing draft/correction_required report
        if (editingReport) {
          setServiceDate((editingReport.service_date || '').slice(0, 10) || new Date().toISOString().split('T')[0]);
          if (editingReport.start_time) setServiceTime(editingReport.start_time);
          setSelectedCompanyId(editingReport.company_id);
          setSelectedEmployeeId(editingReport.employee_id);
          setOverallVisitNote(editingReport.overall_visit_note || '');
          const locs = await api.getLocations(editingReport.company_id);
          setLocations(locs.filter(l => l.status === 'active'));
          setSelectedLocationId(editingReport.location_id);
          const prns = await api.getPrinters({ company_id: editingReport.company_id, location_id: editingReport.location_id });
          setAvailablePrinters(prns.filter(p => p.status === 'active' || p.status === 'maintenance'));

          const existingEntries = editingReport.report_printers || editingReport.reportPrinters || [];
          const mappedItems: FormPrinterItem[] = await Promise.all(
            existingEntries.map(async (ep) => {
              const pObj = ep.printer || prns.find(x => x.id === ep.printer_id)!;
              const compParts = await api.getPrinterCompatibleParts(ep.printer_id).catch(() => []);
              const wiIds = (ep.work_items || []).map(wi => wi.service_work_catalog_id);
              const mappedParts: FormPrinterPart[] = (ep.parts || []).map(pt => ({
                part_category_id: pt.part?.part_category_id || '',
                part_id: pt.part_id,
                stock_location_id: pt.stock_location_id || slocs[0]?.id || 1,
                quantity: pt.quantity,
                part_obj: pt.part,
              }));
              return {
                printer_id: ep.printer_id,
                printer_obj: pObj,
                serial_number_override: ep.serial_number_override || '',
                hostname_override: ep.hostname_override || '',
                problem_complaint: ep.problem_complaint || '',
                work_performed_details: ep.work_performed_details || '',
                findings_test_results: ep.findings_test_results || '',
                recommendations: ep.recommendations || '',
                service_history_note: ep.service_history_note || '',
                work_catalog_ids: wiIds,
                no_parts_used: mappedParts.length === 0,
                parts: mappedParts,
                compatible_parts: compParts,
                loading_parts: false,
              };
            })
          );
          setPrinterItems(mappedItems);
          setCurrentStep(4);
        } else {
          // Pre-select employee if current user is linked to an employee
          if (currentUser?.employee_id) {
            setSelectedEmployeeId(currentUser.employee_id);
          } else if (emps.length > 0) {
            setSelectedEmployeeId(emps[0].id);
          }
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to load master data');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [currentUser]);

  // Load Locations when Company changes
  useEffect(() => {
    if (!selectedCompanyId) {
      setLocations([]);
      setSelectedLocationId('');
      setAvailablePrinters([]);
      setPrinterItems([]);
      return;
    }

    async function loadCompanyLocations() {
      try {
        setLoadingLocations(true);
        const locs = await api.getLocations(Number(selectedCompanyId));
        setLocations(locs.filter(l => l.status === 'active'));
        setSelectedLocationId('');
        setAvailablePrinters([]);
        setPrinterItems([]);
      } catch (err: any) {
        setErrorMessage('Failed to load locations for selected company');
      } finally {
        setLoadingLocations(false);
      }
    }
    loadCompanyLocations();
  }, [selectedCompanyId]);

  // Load Available Printers when Location changes
  useEffect(() => {
    if (!selectedCompanyId || !selectedLocationId) {
      setAvailablePrinters([]);
      setPrinterItems([]);
      return;
    }

    async function loadPrinters() {
      try {
        setLoadingPrinters(true);
        const prns = await api.getPrinters({
          company_id: Number(selectedCompanyId),
          location_id: Number(selectedLocationId),
        });
        setAvailablePrinters(prns.filter(p => p.status === 'active' || p.status === 'maintenance'));
        setPrinterItems([]);
      } catch (err: any) {
        setErrorMessage('Failed to load registered printers at this location');
      } finally {
        setLoadingPrinters(false);
      }
    }
    loadPrinters();
  }, [selectedCompanyId, selectedLocationId]);

  // Load compatible parts for a printer when added
  const fetchCompatiblePartsForPrinter = async (printerId: number): Promise<Part[]> => {
    try {
      const parts = await api.getPrinterCompatibleParts(printerId);
      return parts;
    } catch (e) {
      console.error('Error loading parts for printer', printerId, e);
      return [];
    }
  };

  // Add a printer to the report
  const handleAddPrinter = async (printer: PrinterType) => {
    // Duplicate prevention check
    if (printerItems.some(item => item.printer_id === printer.id)) {
      setErrorMessage(`Printer "${printer.name}" is already added to this report.`);
      return;
    }
    setErrorMessage(null);

    const newItem: FormPrinterItem = {
      printer_id: printer.id,
      printer_obj: printer,
      serial_number_override: '',
      hostname_override: '',
      problem_complaint: 'Routine preventive maintenance inspection',
      work_performed_details: 'Cleaned pickup rollers, checked feed paths, and verified test print alignment.',
      findings_test_results: 'Test page prints clearly with solid toner coverage and no paper feed hesitation.',
      recommendations: 'Continue periodic monthly cleaning cycles.',
      service_history_note: `Serviced on ${serviceDate} at ${serviceTime}. All diagnostic checks passed.`,
      work_catalog_ids: workCatalog.slice(0, 2).map(w => w.id), // Default from active catalog
      no_parts_used: false,
      parts: [],
      compatible_parts: [],
      loading_parts: true,
    };

    setPrinterItems(prev => [...prev, newItem]);

    // Fetch compatible parts in the background
    const parts = await fetchCompatiblePartsForPrinter(printer.id);
    setPrinterItems(prev => prev.map(item => {
      if (item.printer_id === printer.id) {
        return { ...item, compatible_parts: parts, loading_parts: false };
      }
      return item;
    }));
  };

  const handleRemovePrinter = (printerId: number) => {
    setPrinterItems(printerItems.filter(item => item.printer_id !== printerId));
  };

  // Set quantity for a specific part on a printer
  const handleSetPartQuantity = (printerIndex: number, part: Part, qty: number, stockLocationId?: number) => {
    const updated = [...printerItems];
    const printer = updated[printerIndex];
    const defaultLocId = stockLocationId || stockLocations[0]?.id || 1;

    const existingPartIndex = printer.parts.findIndex(p => p.part_id === part.id);

    if (qty <= 0) {
      if (existingPartIndex !== -1) {
        printer.parts.splice(existingPartIndex, 1);
      }
    } else {
      if (existingPartIndex !== -1) {
        printer.parts[existingPartIndex].quantity = qty;
        if (stockLocationId) {
          printer.parts[existingPartIndex].stock_location_id = stockLocationId;
        }
      } else {
        printer.parts.push({
          part_id: part.id,
          part_category_id: part.part_category_id || '',
          stock_location_id: defaultLocId,
          quantity: qty,
          part_obj: part,
        });
      }
      printer.no_parts_used = false;
    }

    setPrinterItems(updated);
  };

  // Change stock location for an added part
  const handleChangePartStockLocation = (printerIndex: number, partId: number, stockLocId: number) => {
    const updated = [...printerItems];
    const printer = updated[printerIndex];
    const partRow = printer.parts.find(p => p.part_id === partId);
    if (partRow) {
      partRow.stock_location_id = stockLocId;
      setPrinterItems(updated);
    }
  };

  // Toggle Work Checklist items
  const handleToggleWorkItem = (printerIndex: number, catalogId: number) => {
    const updated = [...printerItems];
    const current = updated[printerIndex].work_catalog_ids;
    if (current.includes(catalogId)) {
      updated[printerIndex].work_catalog_ids = current.filter(id => id !== catalogId);
    } else {
      updated[printerIndex].work_catalog_ids = [...current, catalogId];
    }
    setPrinterItems(updated);
  };

  // Validation rules for Step Navigation
  const canGoToStep = (stepNumber: number): boolean => {
    if (stepNumber === 1) return true;
    if (stepNumber === 2) return selectedCompanyId !== '';
    if (stepNumber === 3) return selectedCompanyId !== '' && selectedEmployeeId !== '';
    if (stepNumber === 4) return selectedCompanyId !== '' && selectedEmployeeId !== '' && selectedLocationId !== '';
    // Steps 5, 6, 7, 8 require at least one printer added
    return (
      selectedCompanyId !== '' &&
      selectedEmployeeId !== '' &&
      selectedLocationId !== '' &&
      printerItems.length > 0
    );
  };

  const handleStepClick = (stepNumber: number) => {
    if (!canGoToStep(stepNumber)) {
      if (!selectedCompanyId) {
        setErrorMessage(lang === 'bn' ? 'আগে কোম্পানি নির্বাচন করুন।' : 'Please select a company first.');
      } else if (!selectedEmployeeId) {
        setErrorMessage(lang === 'bn' ? 'আগে টেকনিশিয়ান নির্বাচন করুন।' : 'Please select a technician first.');
      } else if (!selectedLocationId) {
        setErrorMessage(lang === 'bn' ? 'আগে লোকেশন বা ডিপো নির্বাচন করুন।' : 'Please select a location first.');
      } else if (printerItems.length === 0) {
        setErrorMessage(lang === 'bn' ? 'কমপক্ষে ১টি প্রিন্টার যুক্ত করতে হবে।' : 'Please add at least 1 printer first.');
      }
      return;
    }
    setErrorMessage(null);
    setCurrentStep(stepNumber);
  };

  // Submit Handler (supports submit and save-as-draft, plus edit/resubmit)
  const handleSubmit = async (saveAsDraft: boolean = false) => {
    setErrorMessage(null);

    if (!selectedCompanyId) {
      setErrorMessage(lang === 'bn' ? 'অনুগ্রহ করে কোম্পানি নির্বাচন করুন।' : 'Please select a company.');
      setCurrentStep(1);
      return;
    }
    if (!selectedEmployeeId) {
      setErrorMessage(lang === 'bn' ? 'অনুগ্রহ করে টেকনিশিয়ান নির্বাচন করুন।' : 'Please select an employee/technician.');
      setCurrentStep(2);
      return;
    }
    if (!selectedLocationId) {
      setErrorMessage(lang === 'bn' ? 'অনুগ্রহ করে লোকেশন নির্বাচন করুন।' : 'Please select a location/depot.');
      setCurrentStep(3);
      return;
    }
    if (printerItems.length === 0) {
      setErrorMessage(lang === 'bn' ? 'কমপক্ষে ১টি প্রিন্টার রিপোর্টে যোগ করতে হবে।' : 'Please add at least one printer to the service report.');
      setCurrentStep(4);
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        company_id: Number(selectedCompanyId),
        employee_id: Number(selectedEmployeeId),
        location_id: Number(selectedLocationId),
        service_date: serviceDate,
        start_time: serviceTime,
        save_as_draft: saveAsDraft,
        overall_visit_note: overallVisitNote || null,
        printers: printerItems.map(item => ({
          printer_id: item.printer_id,
          serial_number_override: item.serial_number_override || null,
          hostname_override: item.hostname_override || null,
          problem_complaint: item.problem_complaint,
          work_performed_details: item.work_performed_details,
          findings_test_results: item.findings_test_results,
          recommendations: item.recommendations,
          service_history_note: item.service_history_note,
          work_catalog_ids: item.work_catalog_ids,
          parts: item.no_parts_used 
            ? [] 
            : item.parts.filter(p => p.quantity > 0).map(p => ({
                part_id: p.part_id,
                quantity: p.quantity,
                stock_location_id: p.stock_location_id,
              })),
        })),
      };

      if (editingReport) {
        await api.updateServiceReport(editingReport.id, payload);
        showToast(
          saveAsDraft
            ? (lang === 'bn' ? 'ড্রাফট আপডেট হয়েছে।' : 'Draft updated successfully.')
            : (lang === 'bn' ? 'সংশোধিত রিপোর্ট পুনরায় জমা দেওয়া হয়েছে!' : 'Report updated and resubmitted! Stock reserved.'),
          'success'
        );
      } else {
        await api.createServiceReport(payload);
        showToast(
          saveAsDraft
            ? (lang === 'bn' ? 'রিপোর্ট ড্রাফট হিসেবে সংরক্ষিত হয়েছে।' : 'Service report saved as draft.')
            : (lang === 'bn' ? 'সার্ভিস রিপোর্ট সফলভাবে জমা দেওয়া হয়েছে এবং স্টক সংরক্ষিত হয়েছে!' : 'Service report submitted successfully! Parts stock reserved.'),
          'success'
        );
      }
      onSuccess();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to submit service report');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCompany = companies.find(c => c.id === selectedCompanyId);
  const selectedLocation = locations.find(l => l.id === selectedLocationId);
  const selectedEmployee = employees.find(e => e.id === selectedEmployeeId);

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-200 pb-12">
      {/* Top Banner & Date/Time Scheduling Upfront */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Wrench className="w-5 h-5 text-blue-600" />
              <span>{t.newServiceReport}</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn' 
                ? 'সঠিক তারিখ, সময়, কোম্পানি, লোকেশন ও প্রিন্টারের সাথে পার্টস রিজার্ভেশন সার্ভিস এন্ট্রি।'
                : 'Multi-printer service entry with verified parts compatibility and atomic stock reservation.'}
            </p>
          </div>

          <button
            onClick={onCancel}
            className="px-3.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg text-xs font-semibold self-start md:self-auto"
          >
            Cancel
          </button>
        </div>

        {/* PROMINENT SCHEDULE & START TIME (Upfront Requirement) */}
        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-blue-50/80 to-indigo-50/60 p-3.5 rounded-xl border border-blue-200/80">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">
                {lang === 'bn' ? 'কাজের তারিখ (Date)' : 'Service Date'}
              </span>
              <input
                type="date"
                required
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="text-xs font-bold text-slate-900 px-2 py-1 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="h-8 w-px bg-blue-200 hidden sm:block" />

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">
                {lang === 'bn' ? 'কাজ শুরু করার সময় (Start Time)' : 'Job Start Time'}
              </span>
              <input
                type="time"
                required
                value={serviceTime}
                onChange={(e) => setServiceTime(e.target.value)}
                className="text-xs font-bold text-slate-900 px-2 py-1 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {selectedCompany && (
            <>
              <div className="h-8 w-px bg-blue-200 hidden md:block" />
              <div className="text-xs text-slate-600">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Client / Location</span>
                <strong>{selectedCompany.name}</strong> {selectedLocation ? `— ${selectedLocation.name}` : ''}
              </div>
            </>
          )}
        </div>

        {/* 8-Step Progress Indicator with Strict Access Control */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2">
          {[
            { num: 1, title: 'Company' },
            { num: 2, title: 'Technician' },
            { num: 3, title: 'Location' },
            { num: 4, title: 'Printers' },
            { num: 5, title: 'Details' },
            { num: 6, title: 'Parts' },
            { num: 7, title: 'Work & Notes' },
            { num: 8, title: 'Submit' },
          ].map((s) => {
            const isDone = currentStep > s.num;
            const isCurrent = currentStep === s.num;
            const allowed = canGoToStep(s.num);

            return (
              <button
                key={s.num}
                type="button"
                onClick={() => handleStepClick(s.num)}
                disabled={!allowed}
                className={`flex flex-col items-center p-2 rounded-lg text-center transition-all ${
                  isCurrent
                    ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-500/20'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold border border-emerald-200'
                    : allowed
                    ? 'text-slate-600 hover:bg-slate-100 font-medium'
                    : 'text-slate-300 cursor-not-allowed opacity-60'
                }`}
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] mb-1 font-bold ${
                  isCurrent 
                    ? 'bg-white text-blue-600' 
                    : isDone 
                    ? 'bg-emerald-600 text-white' 
                    : allowed 
                    ? 'bg-slate-200 text-slate-700' 
                    : 'bg-slate-100 text-slate-400'
                }`}>
                  {isDone ? '✓' : s.num}
                </div>
                <div className="text-[10px] truncate w-full">{s.title}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span className="font-medium">{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-xs font-bold text-rose-600 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 1: Select Company (Strict requirement) */}
      {/* ========================================================================= */}
      {currentStep === 1 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                <span>{t.step1Title}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn' 
                  ? 'সার্ভিস শুরু করার জন্য গ্রাহক প্রতিষ্ঠান/কোম্পানি নির্বাচন করুন (বাধ্যতামূলক)।' 
                  : 'Choose client or corporate partner where service is being conducted (Mandatory).'}
              </p>
            </div>
            {selectedCompanyId && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1 self-start sm:self-auto">
                <Check className="w-3.5 h-3.5" /> Company Selected
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {companies.map((c) => {
              const isSelected = selectedCompanyId === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedCompanyId(c.id);
                    setErrorMessage(null);
                    setTimeout(() => setCurrentStep(2), 180);
                  }}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/50 shadow-md ring-2 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                        {c.code}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm mt-2">{c.name}</h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.address || 'Address not listed'}</p>
                    </div>
                    {isSelected && <CheckCircle2 className="w-5 h-5 text-blue-600 flex-shrink-0" />}
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between">
                    <span>{c.locations_count ?? 0} Locations</span>
                    <span>{c.printers_count ?? 0} Printers</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button
              disabled={!selectedCompanyId}
              onClick={() => {
                if (!selectedCompanyId) {
                  setErrorMessage(lang === 'bn' ? 'কোম্পানি সিলেক্ট না করে সামনে যাওয়া যাবে না।' : 'Please select a company first.');
                  return;
                }
                setCurrentStep(2);
              }}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20 transition-all"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: টেকনিশিয়ান নির্বাচন করুন' : 'Next: Select Technician'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 2: Select Technician / Field Engineer */}
      {/* ========================================================================= */}
      {currentStep === 2 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-blue-600" />
                <span>{t.step2Title}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn' ? 'এই সার্ভিসে দায়িত্বপ্রাপ্ত টেকনিশিয়ান নির্বাচন করুন।' : 'Identify field technician responsible for this service call.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {employees.map((emp) => {
              const isSelected = selectedEmployeeId === emp.id;
              return (
                <div
                  key={emp.id}
                  onClick={() => {
                    setSelectedEmployeeId(emp.id);
                    setErrorMessage(null);
                    setTimeout(() => setCurrentStep(3), 180);
                  }}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/50 shadow-md ring-2 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                        {emp.employee_id}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm mt-2">{emp.name}</h3>
                      <div className="text-xs text-slate-600 mt-0.5">{emp.role_title}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{emp.phone || 'No phone'}</div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-5 h-5 text-blue-600" />}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(1)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              disabled={!selectedEmployeeId}
              onClick={() => {
                if (!selectedEmployeeId) {
                  setErrorMessage(lang === 'bn' ? 'টেকনিশিয়ান সিলেক্ট করুন।' : 'Please select a technician.');
                  return;
                }
                setCurrentStep(3);
              }}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: লোকেশন নির্বাচন করুন' : 'Next: Select Location'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 3: Select Location/Depot (Strict requirement) */}
      {/* ========================================================================= */}
      {currentStep === 3 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                <span>{t.step3Title}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn' 
                  ? `${selectedCompany?.name || 'নির্বাচিত কোম্পানি'}-এর ব্রাঞ্চ বা সার্ভিস লোকেশন নির্বাচন করুন।` 
                  : `Locations belonging to ${selectedCompany?.name || 'Selected Company'}.`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedLocationId && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1 self-start sm:self-auto">
                  <Check className="w-3.5 h-3.5" /> Location Selected
                </span>
              )}
              {canManageCompanies && selectedCompanyId && (
                <button
                  type="button"
                  onClick={() => setQuickLocModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন ব্রাঞ্চ' : 'Quick Add Branch'}</span>
                </button>
              )}
            </div>
          </div>

          {loadingLocations ? (
            <div className="p-12 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              <span>{lang === 'bn' ? 'লোকেশন লোড হচ্ছে...' : 'Loading company locations...'}</span>
            </div>
          ) : locations.length === 0 ? (
            <div className="p-8 text-center bg-amber-50/60 rounded-xl border border-amber-200 text-amber-900 text-xs space-y-2">
              <AlertTriangle className="w-6 h-6 text-amber-600 mx-auto" />
              <div className="font-bold text-sm">
                {lang === 'bn' ? 'এই কোম্পানির কোনো সক্রিয় লোকেশন পাওয়া যায়নি।' : 'No active locations registered for this company.'}
              </div>
              <p className="text-amber-700">
                {lang === 'bn' 
                  ? 'অনুগ্রহ করে Master Data থেকে এই কোম্পানির জন্য একটি লোকেশন বা ব্রাঞ্চ তৈরি করুন।' 
                  : 'Please add at least one location for this company under Master Data before proceeding.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {locations.map((loc) => {
                const isSelected = selectedLocationId === loc.id;
                return (
                  <div
                    key={loc.id}
                    onClick={() => {
                      setSelectedLocationId(loc.id);
                      setErrorMessage(null);
                      setTimeout(() => setCurrentStep(4), 180);
                    }}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50 shadow-md ring-2 ring-blue-500/20'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                          {loc.code}
                        </span>
                        <h3 className="font-bold text-slate-900 text-sm mt-2">{loc.name}</h3>
                        <p className="text-xs text-slate-500 mt-1">{loc.address || 'Address not listed'}</p>
                      </div>
                      {isSelected && <CheckCircle2 className="w-5 h-5 text-blue-600" />}
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                      <span>{loc.printers_count ?? 0} Registered Printers</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(2)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              disabled={!selectedLocationId || locations.length === 0}
              onClick={() => {
                if (!selectedLocationId) {
                  setErrorMessage(lang === 'bn' ? 'লোকেশন সিলেক্ট না করে সামনে যাওয়া যাবে না।' : 'Please select a location first.');
                  return;
                }
                setCurrentStep(4);
              }}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: প্রিন্টার নির্বাচন করুন' : 'Next: Add Printers'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 4: Add Printers (Strict requirement: At least 1 printer required) */}
      {/* ========================================================================= */}
      {currentStep === 4 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-5 h-5 text-blue-600" />
                <span>{t.step4Title}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn' 
                  ? 'এই লোকেশনের যে প্রিন্টারগুলোতে কাজ করা হয়েছে তা সিলেক্ট করুন (কমপক্ষে ১টি)।'
                  : 'Select printers inspected or serviced during this visit (At least 1 required).'}
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search printer, serial, or IP..."
                  value={printerSearchTerm}
                  onChange={(e) => setPrinterSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              {canManagePrinters && selectedCompanyId && selectedLocationId && (
                <button
                  type="button"
                  onClick={() => setQuickPrinterModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন প্রিন্টার' : 'Register Printer'}</span>
                </button>
              )}
            </div>
          </div>

          {/* List of Registered Printers at this Location */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {lang === 'bn' ? 'এই লোকেশনে নিবন্ধিত প্রিন্টারসমূহ' : 'Available Printers at Location'}
            </h3>

            {loadingPrinters ? (
              <div className="p-8 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                <span>Loading printers...</span>
              </div>
            ) : availablePrinters.length === 0 ? (
              <div className="p-6 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                {lang === 'bn' ? 'এই লোকেশনে কোনো প্রিন্টার নিবন্ধিত নেই।' : 'No registered printers found at this location.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {availablePrinters
                  .filter(p => {
                    if (!printerSearchTerm) return true;
                    const q = printerSearchTerm.toLowerCase();
                    return (
                      p.name.toLowerCase().includes(q) ||
                      p.serial_number.toLowerCase().includes(q) ||
                      (p.ip_address && p.ip_address.toLowerCase().includes(q))
                    );
                  })
                  .map((p) => {
                    const isAdded = printerItems.some(item => item.printer_id === p.id);
                    return (
                      <div
                        key={p.id}
                        className={`p-3.5 rounded-xl border transition-all ${
                          isAdded 
                            ? 'bg-blue-50/50 border-blue-400 shadow-sm' 
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between pb-1.5">
                          <div>
                            <h4 className="font-bold text-slate-900 text-xs">{p.name}</h4>
                            <div className="text-[11px] text-slate-500 font-medium">
                              {p.model?.brand} {p.model?.model_name}
                            </div>
                          </div>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                            {p.model?.category?.name || 'Printer'}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 space-y-0.5 my-2">
                          <div>Serial: <strong className="font-mono text-slate-800">{p.serial_number}</strong></div>
                          {p.ip_address && <div>IP: <span className="font-mono">{p.ip_address}</span></div>}
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                          {isAdded ? (
                            <button
                              onClick={() => handleRemovePrinter(p.id)}
                              className="w-full py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleAddPrinter(p)}
                              className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 shadow-sm transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Select / Add to Report</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Selected Printers Badge List */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <span>{lang === 'bn' ? 'রিপোর্টে যুক্ত প্রিন্টারসমূহ:' : 'Printers Included in Report:'}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                  {printerItems.length}
                </span>
              </h3>
            </div>

            {printerItems.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  {lang === 'bn' 
                    ? 'সামনে যাওয়ার জন্য উপরের তালিকা থেকে কমপক্ষে ১টি প্রিন্টার যুক্ত করুন।' 
                    : 'Please select at least 1 printer from above to proceed.'}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {printerItems.map((item, idx) => (
                  <div
                    key={item.printer_id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-900"
                  >
                    <span>{idx + 1}. {item.printer_obj.name}</span>
                    <button
                      onClick={() => handleRemovePrinter(item.printer_id)}
                      className="text-blue-500 hover:text-rose-600"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(3)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              disabled={printerItems.length === 0}
              onClick={() => {
                if (printerItems.length === 0) {
                  setErrorMessage(lang === 'bn' ? 'প্রিন্টার সিলেক্ট না করে সামনে যাওয়া যাবে না।' : 'Please add at least one printer.');
                  return;
                }
                setCurrentStep(5);
              }}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: কাজের বিবরণী' : 'Next: Service Details'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 5: Service Details & Findings per printer */}
      {/* ========================================================================= */}
      {currentStep === 5 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-blue-600" />
              <span>{t.step5Title}</span>
            </h2>
            <p className="text-xs text-slate-500">
              Provide problem complaint, work performed details, and recommendations for each printer.
            </p>
          </div>

          <div className="space-y-6">
            {printerItems.map((item, idx) => (
              <div key={item.printer_id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">
                      {idx + 1}
                    </span>
                    {item.printer_obj.name}
                  </h3>
                  <span className="text-xs text-slate-500 font-mono">
                    Model: {item.printer_obj.model?.model_name}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Problem / Customer Complaint
                    </label>
                    <textarea
                      rows={2}
                      value={item.problem_complaint}
                      onChange={(e) => {
                        const updated = [...printerItems];
                        updated[idx].problem_complaint = e.target.value;
                        setPrinterItems(updated);
                      }}
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Work Performed Details
                    </label>
                    <textarea
                      rows={2}
                      value={item.work_performed_details}
                      onChange={(e) => {
                        const updated = [...printerItems];
                        updated[idx].work_performed_details = e.target.value;
                        setPrinterItems(updated);
                      }}
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Findings & Test Results
                    </label>
                    <textarea
                      rows={2}
                      value={item.findings_test_results}
                      onChange={(e) => {
                        const updated = [...printerItems];
                        updated[idx].findings_test_results = e.target.value;
                        setPrinterItems(updated);
                      }}
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Recommendations to Customer
                    </label>
                    <textarea
                      rows={2}
                      value={item.recommendations}
                      onChange={(e) => {
                        const updated = [...printerItems];
                        updated[idx].recommendations = e.target.value;
                        setPrinterItems(updated);
                      }}
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(4)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={() => setCurrentStep(6)}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: ব্যবহৃত স্পেয়ার পার্টস' : 'Next: Record Parts Used'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 6: Direct Parts Selection Under Each Printer (Requirement 4) */}
      {/* ========================================================================= */}
      {currentStep === 6 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-blue-600" />
                <span>{t.step6Title}</span>
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'প্রতিটি প্রিন্টারের অধীনে অনুমোদিত স্পেয়ার পার্টস সিলেক্ট করুন। নির্বাচিত পার্টসগুলো স্টক থেকে স্বয়ংক্রিয়ভাবে বাদ যাবে।'
                  : 'Select replacement parts used for each printer. Selected parts will be automatically reserved and deducted from stock.'}
              </p>
            </div>
          </div>

          <div className="space-y-8">
            {printerItems.map((item, pIdx) => {
              const selectedPartsCount = item.parts.filter(p => p.quantity > 0).length;
              const compatiblePartsList = item.compatible_parts || [];

              return (
                <div key={item.printer_id} className="p-5 border border-slate-200 rounded-2xl bg-slate-50/40 space-y-4">
                  {/* Printer Banner & Toggle */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 bg-white p-3.5 rounded-xl shadow-xs">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center font-bold">
                          {pIdx + 1}
                        </span>
                        <span>{item.printer_obj.name}</span>
                      </h3>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Brand & Model: <strong>{item.printer_obj.model?.brand} {item.printer_obj.model?.model_name}</strong> | S/N: <span className="font-mono">{item.printer_obj.serial_number}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Parts badge */}
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        selectedPartsCount > 0 
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {selectedPartsCount} {lang === 'bn' ? 'টি পার্টস ব্যবহৃত' : 'parts used'}
                      </span>

                      {/* No Parts Used Toggle */}
                      <label className="flex items-center gap-1.5 cursor-pointer bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        <input
                          type="checkbox"
                          checked={item.no_parts_used}
                          onChange={(e) => {
                            const updated = [...printerItems];
                            updated[pIdx].no_parts_used = e.target.checked;
                            if (e.target.checked) {
                              updated[pIdx].parts = [];
                            }
                            setPrinterItems(updated);
                          }}
                          className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                        />
                        <span>{lang === 'bn' ? 'কোনো পার্টস লাগেনি' : 'No Parts Required'}</span>
                      </label>
                    </div>
                  </div>

                  {/* Compatible Parts Selection Grid for This Printer */}
                  {!item.no_parts_used && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="font-bold uppercase tracking-wider text-[11px] text-slate-700">
                          {lang === 'bn' ? 'এই মডেলের জন্য অনুমোদিত পার্টস তালিকা:' : 'Approved Compatible Parts for this Printer:'}
                        </span>
                      </div>

                      {item.loading_parts ? (
                        <div className="p-8 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                          <span>Loading compatible parts for this model...</span>
                        </div>
                      ) : compatiblePartsList.length === 0 ? (
                        <div className="p-6 bg-white border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                          {lang === 'bn' ? 'এই মডেলের জন্য কোনো পার্টস ক্যাটালগ পাওয়া যায়নি।' : 'No compatible parts catalog found for this printer model.'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {compatiblePartsList.map((part) => {
                            const partRow = item.parts.find(p => p.part_id === part.id);
                            const currentQty = partRow ? partRow.quantity : 0;
                            const isSelected = currentQty > 0;
                            const selectedLocId = partRow?.stock_location_id || stockLocations[0]?.id || 1;

                            return (
                              <div
                                key={part.id}
                                className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                                  isSelected
                                    ? 'bg-emerald-50/60 border-emerald-400 shadow-sm ring-1 ring-emerald-400/40'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <div>
                                  <div className="flex items-start justify-between gap-2 pb-1.5">
                                    <div>
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                                        {part.part_code}
                                      </span>
                                      <h4 className="font-bold text-slate-900 text-xs mt-1.5">{part.part_name}</h4>
                                      <div className="text-[11px] text-slate-500 font-medium">
                                        Category: {part.category?.name || 'General'}
                                      </div>
                                    </div>
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                      {part.available_stock ?? part.total_available ?? 0} {part.unit_of_measurement} in stock
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                  {/* Stock Location Selector */}
                                  <div className="flex items-center gap-1.5 text-[11px]">
                                    <span className="text-slate-400 font-medium">{lang === 'bn' ? 'উৎস স্টক:' : 'Source:'}</span>
                                    <select
                                      value={selectedLocId}
                                      onChange={(e) => {
                                        const newLocId = Number(e.target.value);
                                        if (isSelected) {
                                          handleChangePartStockLocation(pIdx, part.id, newLocId);
                                        } else {
                                          handleSetPartQuantity(pIdx, part, 1, newLocId);
                                        }
                                      }}
                                      className="text-xs px-2 py-1 border border-slate-200 rounded-md bg-white text-slate-700"
                                    >
                                      {stockLocations.map(sl => (
                                        <option key={sl.id} value={sl.id}>{sl.name}</option>
                                      ))}
                                    </select>
                                  </div>

                                  {/* Quantity Controls */}
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSetPartQuantity(pIdx, part, currentQty - 1, selectedLocId)}
                                      disabled={currentQty === 0}
                                      className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed font-bold"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>

                                    <span className={`w-8 text-center text-xs font-bold ${
                                      isSelected ? 'text-emerald-700 text-sm' : 'text-slate-400'
                                    }`}>
                                      {currentQty}
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() => handleSetPartQuantity(pIdx, part, currentQty + 1, selectedLocId)}
                                      className="w-7 h-7 rounded-md bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center font-bold shadow-xs"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(5)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={() => setCurrentStep(7)}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: কাজের চেকলিস্ট ও নোট' : 'Next: Work Catalog & Notes'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 7: Work Checklist & Notes */}
      {/* ========================================================================= */}
      {currentStep === 7 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <span>{t.step7Title}</span>
            </h2>
            <p className="text-xs text-slate-500">
              Check tasks completed from the service catalog and add final notes for this visit.
            </p>
          </div>

          <div className="space-y-6">
            {printerItems.map((item, idx) => (
              <div key={item.printer_id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/40 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="font-bold text-slate-900 text-xs flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">
                      {idx + 1}
                    </span>
                    {item.printer_obj.name}
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {item.work_catalog_ids.length} tasks checked
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                  {workCatalog.map((work) => {
                    const isChecked = item.work_catalog_ids.includes(work.id);
                    return (
                      <label
                        key={work.id}
                        onClick={() => handleToggleWorkItem(idx, work.id)}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer flex items-center gap-2 transition-all ${
                          isChecked
                            ? 'bg-blue-50/80 border-blue-300 text-blue-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          readOnly
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span>{work.name}</span>
                      </label>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Printer-Specific Service History Log
                  </label>
                  <input
                    type="text"
                    required
                    value={item.service_history_note}
                    onChange={(e) => {
                      const updated = [...printerItems];
                      updated[idx].service_history_note = e.target.value;
                      setPrinterItems(updated);
                    }}
                    className="w-full text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            ))}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <label className="text-xs font-bold text-slate-800 block">
                {lang === 'bn' ? 'সার্বিক ভিজিট নোট (Overall Visit Summary Note)' : 'Overall Service Visit Summary Note'}
              </label>
              <textarea
                rows={3}
                placeholder="Client feedback, general site conditions, or follow-up requirements..."
                value={overallVisitNote}
                onChange={(e) => setOverallVisitNote(e.target.value)}
                className="w-full text-xs p-3 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(6)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={() => setCurrentStep(8)}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-500/20"
            >
              <span>{lang === 'bn' ? 'পরবর্তী: রিভিউ এবং সাবমিট' : 'Next: Review & Submit'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 8: Final Review & Submission */}
      {/* ========================================================================= */}
      {currentStep === 8 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>{t.step8Title}</span>
            </h2>
            <p className="text-xs text-slate-500">
              Review all details before formal submission and atomic inventory reservation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Header info */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-1.5">
                Service Visit Schedule & Client
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Service Date:</span>
                <strong className="text-slate-800">{serviceDate}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Start Time:</span>
                <strong className="text-slate-800">{serviceTime}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Company:</span>
                <strong className="text-slate-800">{selectedCompany?.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Location:</span>
                <strong className="text-slate-800">{selectedLocation?.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Assigned Technician:</span>
                <strong className="text-slate-800">{selectedEmployee?.name}</strong>
              </div>
            </div>

            {/* Printers and parts summary */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-1.5">
                Hardware & Parts Summary
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Printers Serviced:</span>
                <strong className="text-slate-800">{printerItems.length} Unit(s)</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Replacement Parts:</span>
                <strong className="text-emerald-700">
                  {printerItems.reduce((acc, p) => acc + p.parts.reduce((pa, part) => pa + part.quantity, 0), 0)} Part(s)
                </strong>
              </div>
              <div className="pt-2 text-[11px] text-slate-500 leading-relaxed border-t border-slate-200/60">
                All parts selected will be atomically reserved in the inventory system upon submission.
              </div>
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-100">
            <button
              onClick={() => setCurrentStep(7)}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="px-5 py-3 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold disabled:opacity-50"
              >
                {lang === 'bn' ? 'ড্রাফট সেভ' : 'Save as Draft'}
              </button>
              <button
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="px-8 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/25 flex items-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting & Reserving Stock...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{editingReport ? (lang === 'bn' ? 'পুনরায় জমা দিন' : 'Resubmit Report') : (lang === 'bn' ? 'সার্ভিস রিপোর্ট জমা দিন' : 'Submit Service Visit Report')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INLINE QUICK-ADD LOCATION MODAL */}
      {quickLocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">
              {lang === 'bn' ? 'নতুন ব্রাঞ্চ / লোকেশন যোগ করুন' : 'Quick Add Branch / Location'}
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  setQuickLocSaving(true);
                  const created = await api.createLocation({
                    company_id: Number(selectedCompanyId),
                    name: quickLocForm.name,
                    code: quickLocForm.code.toUpperCase(),
                    address: quickLocForm.address,
                    status: 'active',
                  });
                  setLocations((prev) => [...prev, created]);
                  setSelectedLocationId(created.id);
                  setQuickLocModal(false);
                  setQuickLocForm({ name: '', code: '', address: '' });
                  showToast('Location added & selected!', 'success');
                } catch (err: any) {
                  showToast(err.message || 'Failed to add location', 'error');
                } finally {
                  setQuickLocSaving(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Branch / Location Name *</label>
                <input required value={quickLocForm.name} onChange={(e) => setQuickLocForm({ ...quickLocForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Branch Code *</label>
                <input required value={quickLocForm.code} onChange={(e) => setQuickLocForm({ ...quickLocForm, code: e.target.value.toUpperCase() })} placeholder="e.g. HQ-FL05" className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Address</label>
                <input value={quickLocForm.address} onChange={(e) => setQuickLocForm({ ...quickLocForm, address: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setQuickLocModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg font-semibold">Cancel</button>
                <button type="submit" disabled={quickLocSaving} className="px-5 py-2 bg-blue-600 text-white rounded-lg font-bold">
                  {quickLocSaving ? 'Saving...' : 'Add & Select'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INLINE QUICK-REGISTER PRINTER MODAL */}
      {quickPrinterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 text-sm">
              {lang === 'bn' ? 'নতুন প্রিন্টার নিবন্ধন ও যোগ করুন' : 'Quick Register Printer'}
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  setQuickPrinterSaving(true);
                  const created = await api.createPrinter({
                    name: quickPrinterForm.name,
                    company_id: Number(selectedCompanyId),
                    location_id: Number(selectedLocationId),
                    printer_model_id: Number(quickPrinterForm.printer_model_id),
                    serial_number: quickPrinterForm.serial_number,
                    ip_address: quickPrinterForm.ip_address || undefined,
                    status: 'active',
                  });
                  setAvailablePrinters((prev) => [...prev, created]);
                  await handleAddPrinter(created);
                  setQuickPrinterModal(false);
                  setQuickPrinterForm({ name: '', printer_model_id: '', serial_number: '', ip_address: '' });
                  showToast('Printer registered & added to report!', 'success');
                } catch (err: any) {
                  showToast(err.message || 'Failed to register printer', 'error');
                } finally {
                  setQuickPrinterSaving(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Printer Name *</label>
                <input required value={quickPrinterForm.name} onChange={(e) => setQuickPrinterForm({ ...quickPrinterForm, name: e.target.value })} placeholder="e.g. Floor 3 Reception HP" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Printer Model *</label>
                <select required value={quickPrinterForm.printer_model_id} onChange={(e) => setQuickPrinterForm({ ...quickPrinterForm, printer_model_id: e.target.value })} className="w-full px-2.5 py-2 border border-slate-200 rounded-lg">
                  <option value="">Select Model...</option>
                  {printerModels.map((m) => (
                    <option key={m.id} value={m.id}>{m.brand} {m.model_name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Serial Number *</label>
                  <input required value={quickPrinterForm.serial_number} onChange={(e) => setQuickPrinterForm({ ...quickPrinterForm, serial_number: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">IP Address</label>
                  <input value={quickPrinterForm.ip_address} onChange={(e) => setQuickPrinterForm({ ...quickPrinterForm, ip_address: e.target.value })} placeholder="192.168.1.50" className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setQuickPrinterModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg font-semibold">Cancel</button>
                <button type="submit" disabled={quickPrinterSaving} className="px-5 py-2 bg-blue-600 text-white rounded-lg font-bold">
                  {quickPrinterSaving ? 'Saving...' : 'Register & Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
