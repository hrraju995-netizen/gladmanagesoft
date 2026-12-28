'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Filter,
  Download,
  Printer as PrinterIcon,
  CheckCircle2,
  XCircle,
  AlertCircle,
  PlusCircle,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  Upload,
  Trash2,
  Edit3,
  RotateCcw,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { Company, Location, ReportAttachment, ServiceReport, User } from '@/lib/types';
import { api } from '@/lib/api';
import { showToast } from '@/components/Toast';

interface ServiceReportsViewProps {
  lang: Language;
  currentUser: User | null;
  initialStatusFilter?: string;
  onNewReport: () => void;
  onEditReport?: (report: ServiceReport) => void;
  activeReportId?: number | null;
  onClearActiveReport?: () => void;
  onDataChanged?: () => void;
}

export const ServiceReportsView: React.FC<ServiceReportsViewProps> = ({
  lang,
  currentUser,
  initialStatusFilter = '',
  onNewReport,
  onEditReport,
  activeReportId,
  onClearActiveReport,
  onDataChanged,
}) => {
  const t = translations[lang];

  const [reports, setReports] = useState<ServiceReport[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [lastPage, setLastPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);

  // Filter state
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);
  const [companyFilter, setCompanyFilter] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Selected report for modal
  const [selectedReport, setSelectedReport] = useState<ServiceReport | null>(null);
  const [modalType, setModalType] = useState<'view' | 'approve' | 'reject' | 'correction' | null>(null);

  // Action states
  const [actionReason, setActionReason] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState<boolean>(false);

  const hasPerm = (perm: string) => {
    if (!currentUser) return false;
    if (currentUser.is_super_admin || currentUser.role === 'super_admin') return true;
    return currentUser.permissions?.includes(perm) ?? false;
  };

  const canCreate = hasPerm('service_reports.create');
  const canApprovePerm = hasPerm('service_reports.approve');
  const canRejectPerm = hasPerm('service_reports.reject');
  const canExport = hasPerm('service_reports.export');

  const getReportPrinters = (r: ServiceReport) => r.report_printers || r.reportPrinters || [];

  const loadReports = async (targetPage = page) => {
    try {
      setLoading(true);
      const params: Record<string, any> = { page: targetPage };
      if (statusFilter) params.status = statusFilter;
      if (companyFilter) params.company_id = companyFilter;
      if (locationFilter) params.location_id = locationFilter;
      if (searchFilter) params.search = searchFilter;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const res = await api.getServiceReports(params);
      setReports(res.data || []);
      setTotalCount(res.total || 0);
      setPage(res.current_page || 1);
      setLastPage(res.last_page || 1);
    } catch (err: any) {
      showToast(err.message || 'Failed to load reports', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function loadFiltersData() {
      try {
        const comps = await api.getCompanies();
        setCompanies(comps);
        if (companyFilter) {
          const locs = await api.getLocations(Number(companyFilter));
          setLocations(locs);
        } else {
          setLocations([]);
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadFiltersData();
  }, [companyFilter]);

  useEffect(() => {
    loadReports(1);
  }, [statusFilter, companyFilter, locationFilter, searchFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (activeReportId) {
      api
        .getServiceReport(activeReportId)
        .then((r) => {
          setSelectedReport(r);
          setModalType('view');
        })
        .catch((err) => showToast(err.message || 'Could not load report', 'error'));
    }
  }, [activeReportId]);

  const closeModal = () => {
    setSelectedReport(null);
    setModalType(null);
    setActionReason('');
    setActionError(null);
    if (onClearActiveReport) onClearActiveReport();
  };

  const handleOpenView = async (report: ServiceReport) => {
    setSelectedReport(report);
    setModalType('view');
    try {
      const fresh = await api.getServiceReport(report.id);
      setSelectedReport(fresh);
    } catch {
      // keep existing summary
    }
  };

  const handleApprove = async () => {
    if (!selectedReport) return;
    setActionError(null);
    try {
      setActionLoading(true);
      await api.approveServiceReport(selectedReport.id);
      showToast(`Report ${selectedReport.report_number} approved! Inventory consumed.`, 'success');
      closeModal();
      loadReports(page);
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      setActionError(err.message || 'Approval failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReport) return;
    if (!actionReason.trim() || actionReason.trim().length < 5) {
      setActionError('Please specify a reason (at least 5 characters).');
      return;
    }
    setActionError(null);
    try {
      setActionLoading(true);
      await api.rejectServiceReport(selectedReport.id, actionReason);
      showToast(`Report ${selectedReport.report_number} rejected. Reservations released.`, 'success');
      closeModal();
      loadReports(page);
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      setActionError(err.message || 'Rejection failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCorrection = async () => {
    if (!selectedReport) return;
    if (!actionReason.trim() || actionReason.trim().length < 5) {
      setActionError('Please specify correction instructions (at least 5 characters).');
      return;
    }
    setActionError(null);
    try {
      setActionLoading(true);
      await api.requestCorrection(selectedReport.id, actionReason);
      showToast(`Report ${selectedReport.report_number} returned for correction.`, 'info');
      closeModal();
      loadReports(page);
      if (onDataChanged) onDataChanged();
    } catch (err: any) {
      setActionError(err.message || 'Failed to request correction.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedReport) return;
    try {
      setUploadingFile(true);
      const added = await api.uploadReportAttachment(selectedReport.id, file);
      setSelectedReport({
        ...selectedReport,
        attachments: [...(selectedReport.attachments || []), added],
      });
      showToast('Attachment uploaded.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Upload failed.', 'error');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleDeleteAttachment = async (att: ReportAttachment) => {
    if (!selectedReport) return;
    try {
      await api.deleteReportAttachment(selectedReport.id, att.id);
      setSelectedReport({
        ...selectedReport,
        attachments: (selectedReport.attachments || []).filter((a) => a.id !== att.id),
      });
      showToast('Attachment removed.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete attachment.', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.downloadCsv(filterParams);
      showToast('CSV export downloaded.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Export failed.', 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      await api.downloadExcel(filterParams);
      showToast('Excel export downloaded.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Export failed.', 'error');
    }
  };

  const handleOpenPrintable = async (id: number) => {
    try {
      await api.openPrintableReport(id);
    } catch (err: any) {
      showToast(err.message || 'Unable to open printable report.', 'error');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">{lang === 'bn' ? 'অনুমোদিত' : 'Approved'}</span>;
      case 'submitted':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">{lang === 'bn' ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approval'}</span>;
      case 'correction_required':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">{lang === 'bn' ? 'সংশোধন প্রয়োজন' : 'Correction Required'}</span>;
      case 'rejected':
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">{lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected'}</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">{lang === 'bn' ? 'ড্রাফট' : 'Draft'}</span>;
    }
  };

  const filterParams = {
    status: statusFilter,
    company_id: companyFilter,
    location_id: locationFilter,
    search: searchFilter,
    date_from: dateFrom,
    date_to: dateTo,
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <span>{lang === 'bn' ? 'সার্ভিস রিপোর্ট ব্যবস্থাপনা' : 'Service Reports Management'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'bn'
              ? 'ভিজিট রিপোর্ট দেখুন, অনুমোদন করুন, সংশোধন চান এবং CSV/Excel/PDF এক্সপোর্ট করুন।'
              : 'Review submitted visits, approve inventory consumption, request corrections, and export reports.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <>
              <button
                onClick={handleExportCsv}
                className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>{t.downloadCsv}</span>
              </button>

              <button
                onClick={handleExportExcel}
                className="px-3 py-1.5 border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t.downloadExcel}</span>
              </button>
            </>
          )}

          {canCreate && (
            <button
              onClick={onNewReport}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t.newServiceReport}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider pb-2 border-b border-slate-100">
          <Filter className="w-3.5 h-3.5 text-blue-600" />
          <span>{lang === 'bn' ? 'ফিল্টার ও সার্চ' : 'Filter & Search Records'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div className="lg:col-span-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Search</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Report #, Serial, Hostname, Asset..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
            >
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Pending Approval</option>
              <option value="correction_required">Correction Required</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Company</label>
            <select
              value={companyFilter}
              onChange={(e) => {
                setCompanyFilter(e.target.value);
                setLocationFilter('');
              }}
              className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
            >
              <option value="">All Companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Location</label>
            <select
              disabled={!companyFilter}
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 disabled:opacity-50"
            >
              <option value="">All Locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">{t.dateFrom}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
            />
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">{t.dateTo}</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
              />
            </div>
            <button
              onClick={() => {
                setStatusFilter('');
                setCompanyFilter('');
                setLocationFilter('');
                setSearchFilter('');
                setDateFrom('');
                setDateTo('');
              }}
              className="px-2.5 py-1.5 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-semibold"
              title={t.resetFilters}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-600 border-b border-slate-200 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Report Number</th>
                <th className="py-3 px-4">Customer & Location</th>
                <th className="py-3 px-4">Printers</th>
                <th className="py-3 px-4">Technician</th>
                <th className="py-3 px-4">Service Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading service reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No service reports matched the current filters.
                  </td>
                </tr>
              ) : (
                reports.map((r) => {
                  const rPrinters = getReportPrinters(r);
                  const printerCount = rPrinters.length;
                  const isOwnReport =
                    r.submitted_by === currentUser?.id || r.employee?.user_id === currentUser?.id;
                  const showApprove = canApprovePerm && r.status === 'submitted' && !isOwnReport;
                  const showReject = canRejectPerm && r.status === 'submitted';
                  const showEdit =
                    canCreate &&
                    (r.status === 'draft' || r.status === 'correction_required') &&
                    !!onEditReport;

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 font-mono">{r.report_number}</div>
                        <div className="text-[10px] text-slate-400">
                          {r.start_time ? `${r.start_time} • ` : ''}
                          {new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{r.company?.name}</div>
                        <div className="text-[11px] text-slate-500">{r.location?.name}</div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-[10px]">
                          {printerCount} {printerCount === 1 ? 'Unit' : 'Units'}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{r.employee?.name}</div>
                        <div className="text-[10px] text-slate-400">{r.employee?.employee_id}</div>
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600">
                        {r.service_date?.slice(0, 10)}
                      </td>

                      <td className="py-3 px-4">{getStatusBadge(r.status)}</td>

                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => handleOpenView(r)}
                          className="px-2.5 py-1 text-slate-700 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors font-semibold text-xs"
                        >
                          View
                        </button>

                        {showEdit && (
                          <button
                            onClick={() => onEditReport && onEditReport(r)}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-semibold text-xs inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        )}

                        {canExport && (
                          <button
                            onClick={() => handleOpenPrintable(r.id)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg inline-block align-middle"
                            title="Print / PDF View"
                          >
                            <PrinterIcon className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {showApprove && (
                          <button
                            onClick={() => {
                              setSelectedReport(r);
                              setModalType('approve');
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs transition-all shadow-sm"
                          >
                            Approve
                          </button>
                        )}

                        {showReject && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedReport(r);
                                setModalType('correction');
                              }}
                              className="px-2 py-1 text-amber-700 hover:bg-amber-50 rounded-lg text-xs font-semibold"
                            >
                              Correction
                            </button>
                            <button
                              onClick={() => {
                                setSelectedReport(r);
                                setModalType('reject');
                              }}
                              className="px-2 py-1 text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 bg-slate-50/70 border-t border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row justify-between items-center gap-3">
          <span>
            Showing <strong>{reports.length}</strong> of <strong>{totalCount}</strong> reports • Page <strong>{page}</strong> of <strong>{lastPage}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => loadReports(page - 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1 font-semibold"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              disabled={page >= lastPage}
              onClick={() => loadReports(page + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1 font-semibold"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* DETAIL / APPROVAL / REJECTION / CORRECTION MODALS */}
      {selectedReport && modalType && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">
                  SR
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-base">
                    Report {selectedReport.report_number}
                  </h2>
                  <div className="text-xs text-slate-500">
                    {selectedReport.company?.name} — {selectedReport.location?.name}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {getStatusBadge(selectedReport.status)}
                <button
                  onClick={closeModal}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {actionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>{actionError}</span>
                </div>
              )}

              {modalType === 'view' && (
                <div className="space-y-6">
                  {selectedReport.correction_notes && (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
                      <strong className="block mb-0.5">Correction Requested:</strong>
                      <p>{selectedReport.correction_notes}</p>
                    </div>
                  )}

                  {selectedReport.rejection_reason && (
                    <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900">
                      <strong className="block mb-0.5">Rejection Reason:</strong>
                      <p>{selectedReport.rejection_reason}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Technician</span>
                      <strong className="text-slate-800">{selectedReport.employee?.name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Service Date</span>
                      <strong className="text-slate-800">{selectedReport.service_date?.slice(0, 10)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Start Time</span>
                      <strong className="text-slate-800">{selectedReport.start_time || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Submitted</span>
                      <span className="text-slate-800">
                        {selectedReport.submitted_at ? new Date(selectedReport.submitted_at).toLocaleString() : 'Draft'}
                      </span>
                    </div>
                  </div>

                  {selectedReport.overall_visit_note && (
                    <div className="p-3 bg-blue-50/40 border border-blue-100 rounded-xl">
                      <strong className="text-blue-900 block mb-0.5">Visit Summary:</strong>
                      <p className="text-blue-800">{selectedReport.overall_visit_note}</p>
                    </div>
                  )}

                  {/* Multi-Printer Breakdown */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                      Serviced Units ({getReportPrinters(selectedReport).length})
                    </h4>

                    {getReportPrinters(selectedReport).map((rp, idx) => (
                      <div key={rp.id || idx} className="p-4 border border-slate-200 rounded-xl space-y-3 bg-white">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <div>
                            <strong className="text-slate-900 text-sm">
                              #{idx + 1} {rp.printer?.name}
                            </strong>
                            <div className="text-slate-500 text-[11px]">
                              {rp.printer?.model?.brand} {rp.printer?.model?.model_name}
                            </div>
                          </div>
                          <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                            S/N: {rp.serial_number_override || rp.printer?.serial_number}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                          <div>
                            <strong>Service History Note:</strong>
                            <p className="text-slate-600 mt-0.5">{rp.service_history_note}</p>
                          </div>
                          <div>
                            <strong>Actions Performed:</strong>
                            <p className="text-slate-600 mt-0.5">{rp.work_performed_details || 'Standard maintenance'}</p>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                          <strong className="text-slate-700 block mb-1">Parts Consumed / Reserved:</strong>
                          {!rp.parts || rp.parts.length === 0 ? (
                            <span className="text-slate-400 italic">No replacement parts used</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {rp.parts.map((p, pIdx) => (
                                <span
                                  key={pIdx}
                                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 font-medium"
                                >
                                  {p.part?.part_name} ({p.part?.part_code}) × {p.quantity} —{' '}
                                  <span className="uppercase text-[10px] text-blue-600 font-bold">{p.status}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Attachments Section */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                        <span>Attachments ({selectedReport.attachments?.length || 0})</span>
                      </h4>
                      {(canCreate || currentUser?.is_super_admin) && (
                        <label className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer">
                          {uploadingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                          <span>Upload Photo / PDF</span>
                          <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleUploadAttachment} disabled={uploadingFile} />
                        </label>
                      )}
                    </div>

                    {(!selectedReport.attachments || selectedReport.attachments.length === 0) ? (
                      <div className="text-[11px] text-slate-400 italic">No attachments uploaded yet.</div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedReport.attachments.map((att) => (
                          <div key={att.id} className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                            <a
                              href={att.file_path}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-blue-600 hover:underline truncate font-medium"
                            >
                              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                              <span className="truncate">{att.file_name}</span>
                            </a>
                            <button
                              onClick={() => handleDeleteAttachment(att)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              title="Delete attachment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {modalType === 'approve' && (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900">
                    <h3 className="font-bold text-sm flex items-center gap-2 text-emerald-900">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span>{t.confirmApproveTitle}</span>
                    </h3>
                    <p className="text-xs text-emerald-800 mt-1">{t.confirmApproveDesc}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg text-slate-700 space-y-1">
                    <div><strong>Report Number:</strong> {selectedReport.report_number}</div>
                    <div><strong>Technician:</strong> {selectedReport.employee?.name}</div>
                    <div><strong>Total Units Serviced:</strong> {getReportPrinters(selectedReport).length} Printers</div>
                  </div>
                </div>
              )}

              {modalType === 'reject' && (
                <div className="space-y-4">
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-900">
                    <h3 className="font-bold text-sm flex items-center gap-2 text-rose-900">
                      <XCircle className="w-5 h-5 text-rose-600" />
                      <span>{t.confirmRejectTitle}</span>
                    </h3>
                    <p className="text-xs text-rose-800 mt-1">{t.confirmRejectDesc}</p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block mb-1">{t.rejectionReasonPrompt}</label>
                    <textarea
                      rows={3}
                      value={actionReason}
                      onChange={(e) => setActionReason(e.target.value)}
                      placeholder="Specify why this report is rejected..."
                      className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                </div>
              )}

              {modalType === 'correction' && (
                <div className="space-y-4">
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Edit3 className="w-5 h-5 text-amber-600" />
                      <span>{lang === 'bn' ? 'সংশোধনের জন্য ফেরত পাঠান' : 'Return Report for Correction'}</span>
                    </h3>
                    <p className="text-xs text-amber-800 mt-1">
                      {lang === 'bn'
                        ? 'টেকনিশিয়ান এই রিপোর্টটি এডিট করে পুনরায় সাবমিট করতে পারবেন।'
                        : 'The technician will be able to edit this report and resubmit it for approval.'}
                    </p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800 block mb-1">
                      {lang === 'bn' ? 'কী সংশোধন করতে হবে লিখুন:' : 'Correction instructions:'}
                    </label>
                    <textarea
                      rows={3}
                      value={actionReason}
                      onChange={(e) => setActionReason(e.target.value)}
                      placeholder="Explain what needs to be updated..."
                      className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {canExport && (
                  <button
                    onClick={() => handleOpenPrintable(selectedReport.id)}
                    className="px-3 py-1.5 border border-slate-200 hover:bg-white text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <PrinterIcon className="w-3.5 h-3.5" />
                    <span>Printable Sheet</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-white rounded-lg text-xs font-semibold"
                >
                  Close
                </button>

                {modalType === 'approve' && (
                  <button
                    disabled={actionLoading}
                    onClick={handleApprove}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-md shadow-emerald-500/20"
                  >
                    {actionLoading ? 'Approving...' : 'Confirm Approval & Stock Deduction'}
                  </button>
                )}

                {modalType === 'reject' && (
                  <button
                    disabled={actionLoading}
                    onClick={handleReject}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-md shadow-rose-500/20"
                  >
                    {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                  </button>
                )}

                {modalType === 'correction' && (
                  <button
                    disabled={actionLoading}
                    onClick={handleCorrection}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-md shadow-amber-500/20"
                  >
                    {actionLoading ? 'Sending...' : 'Request Correction'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
