'use client';

import React, { useState, useEffect } from 'react';
import {
  Building2,
  Printer,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Boxes,
  Plus,
  ArrowRight,
  ArrowUpRight,
  FileText,
  ShieldCheck,
  Truck,
  Settings,
  BarChart3,
  PieChart,
  TrendingUp,
  Package,
  RefreshCw,
  Check,
  Loader2,
  Award,
  Calendar,
  Sparkles,
  X,
} from 'lucide-react';
import { Language } from '@/lib/i18n';
import { DashboardStatsResponse, LowStockItem, User } from '@/lib/types';
import { api } from '@/lib/api';
import { showToast } from '@/components/Toast';

interface DashboardViewProps {
  lang: Language;
  currentUser: User | null;
  onNavigate: (view: string) => void;
  onNavigateReportsWithStatus?: (status: string) => void;
  onNavigateLowStock?: () => void;
  onViewReport: (reportId: number) => void;
  onStatsChanged?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  currentUser,
  onNavigate,
  onNavigateReportsWithStatus,
  onNavigateLowStock,
  onViewReport,
  onStatsChanged,
}) => {
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 1-Click Approval State
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  // 1-Click Quick Restock Modal State
  const [restockTarget, setRestockTarget] = useState<LowStockItem | null>(null);
  const [restockQty, setRestockQty] = useState<number>(10);
  const [restockNote, setRestockNote] = useState<string>('Quick purchase restock from dashboard');
  const [restockLoading, setRestockLoading] = useState<boolean>(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await api.getDashboardStats();
      setData(res);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser?.id]);

  const hasPerm = (perm: string) => {
    if (!currentUser) return false;
    if (currentUser.is_super_admin || currentUser.role === 'super_admin') return true;
    return currentUser.permissions?.includes(perm) ?? false;
  };

  const canApprove = hasPerm('service_reports.approve');
  const canTransfer = hasPerm('inventory.transfer');

  const getGreeting = () => {
    const h = new Date().getHours();
    if (lang === 'bn') {
      if (h < 12) return 'সুপ্রভাত';
      if (h < 17) return 'শুভ অপরাহ্ন';
      return 'শুভ সন্ধ্যা';
    }
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const handleQuickApprove = async (reportId: number, reportNumber: string) => {
    try {
      setApprovingId(reportId);
      await api.approveServiceReport(reportId);
      showToast(
        lang === 'bn'
          ? `রিপোর্ট ${reportNumber} অনুমোদিত হয়েছে এবং স্টক কর্তন সম্পন্ন হয়েছে!`
          : `Report ${reportNumber} approved & stock deducted!`,
        'success'
      );
      await loadData();
      if (onStatsChanged) onStatsChanged();
    } catch (err: any) {
      showToast(err.message || 'Approval failed', 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleQuickRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget || !data?.central_warehouse_id || restockQty <= 0) return;
    try {
      setRestockLoading(true);
      const currentWh = restockTarget.warehouse_on_hand ?? 0;
      await api.adjustStock({
        stock_location_id: data.central_warehouse_id,
        part_id: restockTarget.id,
        new_on_hand: currentWh + restockQty,
        reason: 'purchase_in',
        notes: restockNote || 'Dashboard quick restock',
      });
      showToast(
        lang === 'bn'
          ? `${restockTarget.part_code}-এ +${restockQty} স্টক যোগ হয়েছে!`
          : `Added +${restockQty} ${restockTarget.unit} of ${restockTarget.part_code}!`,
        'success'
      );
      setRestockTarget(null);
      await loadData();
      if (onStatsChanged) onStatsChanged();
    } catch (err: any) {
      showToast(err.message || 'Restock failed', 'error');
    } finally {
      setRestockLoading(false);
    }
  };

  const metrics = data?.metrics;
  const fleet = data?.fleet_health || { active: 0, maintenance: 0, decommissioned: 0 };
  const fleetTotal = Math.max(1, fleet.active + fleet.maintenance + fleet.decommissioned);
  const pendingReports = data?.pending_reports || [];
  const lowStockList = data?.low_stock_list || [];
  const monthly = data?.monthly_reports || [];
  const breakdown = data?.status_breakdown || {};
  const topParts = data?.top_parts_used || [];
  const leaderboard = data?.technician_leaderboard || [];
  const recentReports = data?.recent_reports || [];
  const recentTransactions = data?.recent_transactions || [];

  const maxMonthly = Math.max(4, ...monthly.map((m) => m.total));
  const maxTopPart = Math.max(1, ...topParts.map((t) => t.total_used));

  const statusItems = [
    { key: 'approved', label: lang === 'bn' ? 'অনুমোদিত' : 'Approved', color: '#10b981', dot: 'bg-emerald-500', count: breakdown.approved || 0 },
    { key: 'submitted', label: lang === 'bn' ? 'অপেক্ষমান' : 'Pending Review', color: '#3b82f6', dot: 'bg-blue-500', count: breakdown.submitted || 0 },
    { key: 'correction_required', label: lang === 'bn' ? 'সংশোধন প্রয়োজন' : 'Correction Needed', color: '#f59e0b', dot: 'bg-amber-500', count: breakdown.correction_required || 0 },
    { key: 'rejected', label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected', color: '#f43f5e', dot: 'bg-rose-500', count: breakdown.rejected || 0 },
    { key: 'draft', label: lang === 'bn' ? 'ড্রাফট' : 'Draft', color: '#94a3b8', dot: 'bg-slate-400', count: breakdown.draft || 0 },
  ];
  const totalReportsAll = statusItems.reduce((s, i) => s + i.count, 0);
  const totalForDonut = Math.max(1, totalReportsAll);
  const completionRate = totalReportsAll > 0 ? Math.round(((breakdown.approved || 0) / totalReportsAll) * 100) : 0;

  let cumulative = 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const onHandTotal = metrics?.total_on_hand_stock ?? 0;
  const reservedTotal = metrics?.total_reserved_stock ?? 0;
  const availTotal = metrics?.total_available_stock ?? 0;
  const availPct = onHandTotal > 0 ? Math.round((availTotal / onHandTotal) * 100) : 0;
  const resPct = onHandTotal > 0 ? Math.round((reservedTotal / onHandTotal) * 100) : 0;

  const todayStr = new Date().toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">{lang === 'bn' ? 'অনুমোদিত' : 'Approved'}</span>;
      case 'submitted':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200/80">{lang === 'bn' ? 'অপেক্ষমান' : 'Pending'}</span>;
      case 'correction_required':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">{lang === 'bn' ? 'সংশোধন' : 'Correction'}</span>;
      case 'rejected':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">{lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected'}</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">{lang === 'bn' ? 'ড্রাফট' : 'Draft'}</span>;
    }
  };

  const quickActions = [
    { label: lang === 'bn' ? 'নতুন সার্ভিস রিপোর্ট' : 'New Report', icon: Plus, view: 'new-service-report', perm: 'service_reports.create', cls: 'bg-white text-slate-950 hover:bg-blue-50 shadow-lg shadow-black/15' },
    { label: lang === 'bn' ? 'স্টক ডিসপ্যাচ' : 'Dispatch Parts', icon: Truck, view: 'inventory-balances', perm: 'inventory.transfer', cls: 'bg-white/12 hover:bg-white/20 text-white border border-white/15 backdrop-blur-sm' },
    { label: lang === 'bn' ? 'ইউজার ও অনুমতি' : 'Team Access', icon: ShieldCheck, view: 'user-permissions', perm: 'permissions.manage', cls: 'bg-white/12 hover:bg-white/20 text-white border border-white/15 backdrop-blur-sm' },
    { label: lang === 'bn' ? 'সেটিংস' : 'Settings', icon: Settings, view: 'system-settings', perm: 'settings.manage', cls: 'bg-white/12 hover:bg-white/20 text-white border border-white/15 backdrop-blur-sm' },
  ].filter((a) => hasPerm(a.perm));

  const goToReportsStatus = (status: string) => {
    if (onNavigateReportsWithStatus) onNavigateReportsWithStatus(status);
    else onNavigate('service-reports');
  };

  const goToLowStock = () => {
    if (onNavigateLowStock) onNavigateLowStock();
    else onNavigate('inventory-balances');
  };

  return (
    <div className="space-y-6 pb-8 max-w-[1600px] mx-auto animate-in fade-in duration-200">
      {/* Executive Command Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b132b] via-[#172554] to-[#1e1b4b] p-6 md:p-8 text-white shadow-xl border border-indigo-900/50">
        <div className="absolute inset-0 bg-grid-subtle opacity-60 pointer-events-none" />
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-500/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 left-1/4 w-96 h-96 bg-violet-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {lang === 'bn' ? 'সিস্টেম লাইভ' : 'All Systems Live'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-blue-100 text-[11px] font-semibold">
                <Calendar className="w-3 h-3" />
                {todayStr}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/25 text-indigo-200 text-[11px] font-bold">
                <Sparkles className="w-3 h-3" />
                {currentUser?.role_display || currentUser?.role}
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              {getGreeting()}, {currentUser?.name?.split(' ')[0] || 'Admin'} 👋
            </h1>
            <p className="text-sm text-blue-100/80 leading-relaxed">
              {lang === 'bn'
                ? 'এক নজরে অপেক্ষমান অনুমোদন, জরুরি লো-স্টক রিস্টক, ফ্লিট স্বাস্থ্য এবং টিম পারফরম্যান্স পরিচালনা করুন।'
                : 'Approve pending field reports in one click, restock critical parts, and monitor fleet performance in real time.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.view}
                  onClick={() => onNavigate(act.view)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all hover:-translate-y-0.5 active:translate-y-0 ${act.cls}`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{act.label}</span>
                </button>
              );
            })}
            <button
              onClick={loadData}
              className="p-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-white transition-colors"
              title="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={loadData} className="font-bold underline">Retry</button>
        </div>
      )}

      {/* 4 High-Impact Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-5">
        {/* KPI 1: Companies */}
        <button
          onClick={() => onNavigate('companies')}
          className="text-left card-elevated rounded-2xl p-5 transition-all hover:-translate-y-0.5 group"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {lang === 'bn' ? 'সক্রিয় কোম্পানি' : 'Client Companies'}
              </p>
              <div className="text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                {loading ? '—' : metrics?.total_companies ?? 0}
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{metrics?.total_employees ?? 0} {lang === 'bn' ? 'জন টেকনিশিয়ান' : 'active technicians'}</span>
            <ArrowUpRight className="w-4 h-4 text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </div>
        </button>

        {/* KPI 2: Fleet Health */}
        <button
          onClick={() => onNavigate('printers')}
          className="text-left card-elevated rounded-2xl p-5 transition-all hover:-translate-y-0.5 group"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {lang === 'bn' ? 'নিবন্ধিত প্রিন্টার' : 'Deployed Fleet'}
              </p>
              <div className="text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                {loading ? '—' : metrics?.total_printers ?? 0}
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform">
              <Printer className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div className="bg-emerald-500 h-full" style={{ width: `${(fleet.active / fleetTotal) * 100}%` }} />
              <div className="bg-amber-400 h-full" style={{ width: `${(fleet.maintenance / fleetTotal) * 100}%` }} />
              <div className="bg-slate-400 h-full" style={{ width: `${(fleet.decommissioned / fleetTotal) * 100}%` }} />
            </div>
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span className="text-emerald-700 font-semibold">{fleet.active} active</span>
              <span>{fleet.maintenance} maint • {fleet.decommissioned} off</span>
            </div>
          </div>
        </button>

        {/* KPI 3: Pending Approvals */}
        <button
          onClick={() => goToReportsStatus('submitted')}
          className="text-left rounded-2xl p-5 bg-gradient-to-br from-amber-50 via-white to-orange-50/50 border border-amber-200/90 shadow-sm hover:shadow-lg transition-all hover:-translate-y-0.5 group"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                {lang === 'bn' ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approvals'}
              </p>
              <div className="flex items-baseline gap-2.5 mt-2">
                <span className="text-3xl font-extrabold text-amber-950 tracking-tight">
                  {loading ? '—' : metrics?.reports_pending_approval ?? 0}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  {completionRate}% {lang === 'bn' ? 'সম্পন্ন' : 'approved'}
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 group-hover:scale-105 transition-transform">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-amber-200/60 flex items-center justify-between text-xs text-amber-800 font-semibold">
            <span>{data?.correction_count ? `${data.correction_count} need correction` : (lang === 'bn' ? 'রিভিউ করতে ক্লিক করুন' : 'Click to review queue')}</span>
            <ArrowRight className="w-4 h-4 text-amber-700 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        {/* KPI 4: Inventory & Low Stock */}
        <button
          onClick={goToLowStock}
          className={`text-left rounded-2xl p-5 border shadow-sm hover:shadow-lg transition-all hover:-translate-y-0.5 group ${
            (metrics?.low_stock_parts ?? 0) > 0
              ? 'bg-gradient-to-br from-rose-50 via-white to-red-50/40 border-rose-200/90'
              : 'card-elevated'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${(metrics?.low_stock_parts ?? 0) > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                {lang === 'bn' ? 'লো-স্টক সতর্কতা' : 'Low-Stock Alerts'}
              </p>
              <div className="flex items-baseline gap-2.5 mt-2">
                <span className={`text-3xl font-extrabold tracking-tight ${(metrics?.low_stock_parts ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {loading ? '—' : metrics?.low_stock_parts ?? 0}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {availTotal} {lang === 'bn' ? 'ইউনিট ফ্রি' : 'units free'}
                </span>
              </div>
            </div>
            <div className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform ${
              (metrics?.low_stock_parts ?? 0) > 0
                ? 'bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-500/25'
                : 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25'
            }`}>
              {(metrics?.low_stock_parts ?? 0) > 0 ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-medium">
            <span>{reservedTotal} {lang === 'bn' ? 'ইউনিট রিজার্ভড' : 'units reserved'}</span>
            <ArrowRight className="w-4 h-4 text-rose-600 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </div>

      {/* ACTION REQUIRED ROW: 1-Click Approval Queue + 1-Click Quick Restock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 1-Click Pending Approvals Queue */}
        <div className="xl:col-span-7 card-elevated rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[15px] font-extrabold text-slate-900">
                  {lang === 'bn' ? '১-ক্লিকে অনুমোদন কিউ' : 'Pending Approval Queue'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'bn' ? 'সরাসরি ড্যাশবোর্ড থেকেই রিপোর্ট রিভিউ ও অনুমোদন করুন' : 'Review & approve submitted service reports right here'}
                </p>
              </div>
            </div>
            <button
              onClick={() => goToReportsStatus('submitted')}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              <span>{lang === 'bn' ? 'সব দেখুন' : 'View all'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 space-y-3 flex-1">
            {pendingReports.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-emerald-50/60 border border-dashed border-emerald-200">
                <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2" />
                <div className="text-sm font-bold text-emerald-900">
                  {lang === 'bn' ? 'কোনো অপেক্ষমান রিপোর্ট নেই!' : 'All Caught Up!'}
                </div>
                <p className="text-xs text-emerald-700/80 mt-0.5">
                  {lang === 'bn' ? 'সকল সার্ভিস রিপোর্ট অনুমোদিত হয়েছে।' : 'Zero submitted reports awaiting manager review.'}
                </p>
              </div>
            ) : (
              pendingReports.map((rep) => {
                const rPrinters = rep.report_printers || rep.reportPrinters || [];
                const totalPartsQty = rPrinters.reduce(
                  (acc, p) => acc + (p.parts || []).reduce((pa, pt) => pa + (pt.quantity || 0), 0),
                  0
                );
                const isOwn = rep.submitted_by === currentUser?.id || rep.employee?.user_id === currentUser?.id;

                return (
                  <div
                    key={rep.id}
                    className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-blue-300 hover:shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-extrabold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {rep.report_number}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                          {rPrinters.length} {rPrinters.length === 1 ? 'Printer' : 'Printers'}
                        </span>
                        {totalPartsQty > 0 && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            {totalPartsQty} parts reserved
                          </span>
                        )}
                      </div>
                      <div className="text-[13px] font-bold text-slate-900 truncate">
                        {rep.company?.name} <span className="text-slate-400 font-normal">• {rep.location?.name}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {lang === 'bn' ? 'টেকনিশিয়ান' : 'Tech'}: <strong className="text-slate-700">{rep.employee?.name}</strong> • {rep.service_date?.slice(0, 10)} {rep.start_time ? `(${rep.start_time})` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => onViewReport(rep.id)}
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
                      >
                        {lang === 'bn' ? 'বিস্তারিত' : 'Details'}
                      </button>
                      {canApprove && !isOwn && (
                        <button
                          disabled={approvingId === rep.id}
                          onClick={() => handleQuickApprove(rep.id, rep.report_number)}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-1.5 disabled:opacity-50 transition-all"
                        >
                          {approvingId === rep.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>{lang === 'bn' ? 'অনুমোদন' : 'Approve'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 1-Click Priority Restock Panel */}
        <div className="xl:col-span-5 card-elevated rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[15px] font-extrabold text-slate-900">
                  {lang === 'bn' ? 'জরুরি রিস্টক তালিকা' : 'Priority Restock'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'bn' ? '১-ক্লিকে কেন্দ্রীয় গুদামে স্টক যোগ করুন' : 'Top parts at or below reorder threshold'}
                </p>
              </div>
            </div>
            <button
              onClick={goToLowStock}
              className="text-xs font-bold text-blue-600 hover:text-blue-800"
            >
              {lang === 'bn' ? 'ইনভেন্টরি' : 'Manage'}
            </button>
          </div>

          <div className="mt-4 space-y-3 flex-1">
            {lowStockList.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-emerald-50/60 border border-dashed border-emerald-200">
                <Boxes className="w-9 h-9 text-emerald-500 mx-auto mb-2" />
                <div className="text-sm font-bold text-emerald-900">
                  {lang === 'bn' ? 'সব পার্টসের স্টক পর্যাপ্ত!' : 'Healthy Stock Levels!'}
                </div>
                <p className="text-xs text-emerald-700/80 mt-0.5">
                  {lang === 'bn' ? 'কোনো পার্টস রিঅর্ডার লেভেলের নিচে নেই।' : 'All active spare parts are above minimum reorder levels.'}
                </p>
              </div>
            ) : (
              lowStockList.map((item) => {
                const ratio = Math.min(100, Math.round((item.available / Math.max(1, item.reorder_level)) * 100));
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-rose-100 bg-rose-50/35 hover:bg-rose-50/60 transition-colors space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-slate-900 truncate">{item.part_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{item.part_code}</div>
                      </div>
                      {canTransfer && data?.central_warehouse_id && (
                        <button
                          onClick={() => {
                            setRestockTarget(item);
                            setRestockQty(10);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1 transition-colors flex-shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'রিস্টক' : 'Restock'}</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-rose-100 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-rose-500 to-orange-500 rounded-full" style={{ width: `${Math.max(8, ratio)}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-rose-700">
                          {item.available} {item.unit} {lang === 'bn' ? 'অবশিষ্ট' : 'available'}
                        </span>
                        <span className="text-slate-500">
                          {lang === 'bn' ? 'সর্বনিম্ন' : 'Reorder at'}: <strong>{item.reorder_level}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Mini Inventory Allocation Bar */}
          <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>{lang === 'bn' ? 'মোট স্টক' : 'Total Stock'}: <strong className="text-slate-900">{onHandTotal}</strong></span>
              <span className="text-emerald-700">{availPct}% Free</span>
              <span className="text-amber-700">{resPct}% Reserved</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full" style={{ width: `${availPct}%` }} />
              <div className="bg-gradient-to-r from-amber-400 to-orange-400 h-full" style={{ width: `${resPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* VISUAL ANALYTICS ROW: 6-Month Bar Chart + Clickable Workflow Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 6-Month Dual Bar Chart */}
        <div className="lg:col-span-8 card-elevated rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-slate-900">
                  {lang === 'bn' ? 'মাসভিত্তিক সার্ভিস ট্রেন্ড (গত ৬ মাস)' : 'Service Velocity (Last 6 Months)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'bn' ? 'মোট ভিজিট বনাম অনুমোদিত রিপোর্ট' : 'Hover any month to inspect completion rate'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500" /> {lang === 'bn' ? 'মোট ভিজিট' : 'Submitted'}</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> {lang === 'bn' ? 'অনুমোদিত' : 'Approved'}</span>
            </div>
          </div>

          <div className="relative h-60 flex flex-col justify-end">
            {/* Horizontal grid lines */}
            <div className="absolute inset-x-0 top-2 bottom-8 flex flex-col justify-between pointer-events-none">
              {[1, 0.75, 0.5, 0.25, 0].map((tick, idx) => (
                <div key={idx} className="flex items-center gap-2 w-full">
                  <span className="w-6 text-right text-[10px] font-mono text-slate-400">
                    {Math.round(maxMonthly * tick)}
                  </span>
                  <div className="flex-1 border-t border-dashed border-slate-200/80" />
                </div>
              ))}
            </div>

            <div className="relative z-10 flex items-end justify-between gap-2 sm:gap-5 pl-8 pr-2 h-full pb-1">
              {monthly.map((m, idx) => {
                const totalH = m.total > 0 ? Math.max(12, Math.round((m.total / maxMonthly) * 100)) : 3;
                const appH = m.approved > 0 ? Math.max(10, Math.round((m.approved / maxMonthly) * 100)) : 0;
                const rate = m.total > 0 ? Math.round((m.approved / m.total) * 100) : 0;
                const isHovered = hoveredMonth === idx;

                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setHoveredMonth(idx)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    className="relative flex-1 flex flex-col items-center justify-end h-full cursor-pointer"
                  >
                    {isHovered && (
                      <div className="absolute -top-2 z-20 bg-slate-900 text-white rounded-xl px-3 py-2 shadow-xl text-[11px] whitespace-nowrap pointer-events-none animate-in fade-in duration-100">
                        <div className="font-bold text-blue-300">{m.label} {m.year}</div>
                        <div>Total: <strong>{m.total}</strong> • Approved: <strong>{m.approved}</strong></div>
                        <div className="text-emerald-400 font-semibold">{rate}% completion</div>
                      </div>
                    )}

                    <div className="w-full max-w-[60px] h-[175px] flex items-end justify-center gap-1.5">
                      <div
                        className={`w-1/2 rounded-t-lg transition-all duration-300 ${
                          isHovered ? 'bg-gradient-to-t from-blue-700 to-sky-400 scale-x-105' : 'bg-gradient-to-t from-blue-600 to-sky-400/90'
                        }`}
                        style={{ height: `${totalH}%` }}
                      />
                      <div
                        className={`w-1/2 rounded-t-lg transition-all duration-300 ${
                          isHovered ? 'bg-gradient-to-t from-emerald-700 to-teal-400 scale-x-105' : 'bg-gradient-to-t from-emerald-600 to-teal-400/90'
                        }`}
                        style={{ height: `${appH}%` }}
                      />
                    </div>
                    <div className={`mt-2 text-xs font-bold transition-colors ${isHovered ? 'text-blue-600' : 'text-slate-500'}`}>
                      {m.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Interactive Clickable Workflow Status Donut */}
        <div className="lg:col-span-4 card-elevated rounded-2xl p-5 md:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <PieChart className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-extrabold text-slate-900">
                {lang === 'bn' ? 'রিপোর্ট স্ট্যাটাস' : 'Workflow Status'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'bn' ? 'যেকোনো স্ট্যাটাসে ক্লিক করুন' : 'Click a status to filter reports'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center py-2">
            <div className="relative w-44 h-44">
              <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                <circle cx="72" cy="72" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="16" />
                {statusItems.map((seg) => {
                  const dash = (seg.count / totalForDonut) * circumference;
                  const offset = -cumulative;
                  cumulative += dash;
                  if (seg.count === 0) return null;
                  return (
                    <circle
                      key={seg.key}
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={offset}
                      className="cursor-pointer transition-opacity hover:opacity-80"
                      onClick={() => goToReportsStatus(seg.key)}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div className="text-3xl font-extrabold text-slate-900">{totalReportsAll}</div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'bn' ? 'মোট রিপোর্ট' : 'Reports'}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            {statusItems.map((s) => (
              <button
                key={s.key}
                onClick={() => goToReportsStatus(s.key)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-slate-50 transition-colors text-xs"
              >
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className={`w-2.5 h-2.5 rounded-full ${s.dot}`} />
                  <span>{s.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{s.count}</span>
                  <span className="text-[10px] text-slate-400 w-8 text-right">
                    {totalReportsAll > 0 ? Math.round((s.count / totalReportsAll) * 100) : 0}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TEAM PERFORMANCE & TOP PARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Technician Leaderboard */}
        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-slate-900">
                  {lang === 'bn' ? 'টেকনিশিয়ান পারফরম্যান্স' : 'Technician Leaderboard'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'bn' ? 'সম্পন্ন ও অপেক্ষমান সার্ভিস ভিজিট' : 'Completed & active field visits by technician'}
                </p>
              </div>
            </div>
            <button onClick={() => onNavigate('employees')} className="text-xs font-bold text-blue-600 hover:underline">
              {lang === 'bn' ? 'টিম দেখুন' : 'Team'}
            </button>
          </div>

          <div className="space-y-2.5">
            {leaderboard.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No technician activity yet.</div>
            ) : (
              leaderboard.map((tech, idx) => (
                <div
                  key={tech.id}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs text-white flex-shrink-0 ${
                      idx === 0
                        ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                        : idx === 1
                        ? 'bg-gradient-to-br from-blue-500 to-indigo-500'
                        : 'bg-gradient-to-br from-slate-500 to-slate-600'
                    }`}>
                      {tech.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-slate-900 truncate">{tech.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{tech.role_title} • {tech.employee_id}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-xs font-bold">
                      {tech.approved_count} {lang === 'bn' ? 'সম্পন্ন' : 'done'}
                    </span>
                    {tech.pending_count > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-700 text-xs font-bold">
                        {tech.pending_count} {lang === 'bn' ? 'বাকি' : 'open'}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Top Consumed Parts Progress Bars */}
        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-slate-900">
                  {lang === 'bn' ? 'সবচেয়ে বেশি ব্যবহৃত পার্টস' : 'Most Consumed Parts'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'bn' ? 'অনুমোদিত সার্ভিস রিপোর্ট অনুযায়ী' : 'Ranked by approved service consumption'}
                </p>
              </div>
            </div>
            <button onClick={() => onNavigate('parts-master')} className="text-xs font-bold text-blue-600 hover:underline">
              {lang === 'bn' ? 'ক্যাটালগ' : 'Catalog'}
            </button>
          </div>

          <div className="space-y-3.5">
            {topParts.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No consumed parts recorded yet.</div>
            ) : (
              topParts.map((tp) => {
                const pct = Math.max(10, Math.round((tp.total_used / maxTopPart) * 100));
                return (
                  <div key={tp.part_id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800 truncate">{tp.part_name}</span>
                      <span className="font-mono font-extrabold text-purple-700 flex-shrink-0">
                        {tp.total_used} {tp.unit}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* RECENT REPORTS & RECENT MOVEMENTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-[15px] flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <span>{lang === 'bn' ? 'সাম্প্রতিক সার্ভিস রিপোর্ট' : 'Recent Service Reports'}</span>
            </h3>
            <button onClick={() => onNavigate('service-reports')} className="text-xs text-blue-600 font-bold hover:underline">
              {lang === 'bn' ? 'সব দেখুন' : 'View All'}
            </button>
          </div>

          <div className="space-y-2.5">
            {recentReports.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">No recent service reports.</div>
            ) : (
              recentReports.map((report) => (
                <button
                  key={report.id}
                  onClick={() => onViewReport(report.id)}
                  className="w-full text-left p-3.5 rounded-xl border border-slate-200/70 hover:border-blue-400 hover:bg-blue-50/30 transition-all flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-xs text-slate-900 font-mono">{report.report_number}</strong>
                      {getStatusBadge(report.status)}
                    </div>
                    <div className="text-[13px] text-slate-800 mt-1 font-semibold truncate">
                      {report.company?.name} <span className="text-slate-400 font-normal">— {report.location?.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {report.employee?.name} • {report.service_date?.slice(0, 10)}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 flex-shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-[15px] flex items-center gap-2">
              <Package className="w-4 h-4 text-indigo-600" />
              <span>{lang === 'bn' ? 'সাম্প্রতিক স্টক লেনদেন' : 'Recent Inventory Movements'}</span>
            </h3>
            <button onClick={() => onNavigate('inventory-balances')} className="text-xs text-blue-600 font-bold hover:underline">
              {lang === 'bn' ? 'লেজার দেখুন' : 'Open Ledger'}
            </button>
          </div>

          <div className="space-y-2.5">
            {recentTransactions.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">No recent inventory movements.</div>
            ) : (
              recentTransactions.map((tx) => {
                const isDeduction = tx.quantity < 0;
                const locName = (tx.stock_location || tx.stockLocation)?.name || 'Warehouse';
                return (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            tx.transaction_type === 'service_consumed'
                              ? 'bg-purple-100 text-purple-800'
                              : tx.transaction_type === 'stock_transfer'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {tx.transaction_type.replace('_', ' ')}
                        </span>
                        <strong className="text-[13px] text-slate-900 truncate">{tx.part?.part_name}</strong>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {locName} • {new Date(tx.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className={`font-mono font-extrabold text-sm ${isDeduction ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {isDeduction ? tx.quantity : `+${tx.quantity}`}
                      </span>
                      <div className="text-[10px] text-slate-400">Bal: {tx.on_hand_after}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 1-CLICK QUICK RESTOCK MODAL */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {lang === 'bn' ? 'দ্রুত স্টক যোগ করুন' : 'Quick Restock (Central Warehouse)'}
                </h3>
                <p className="text-xs text-slate-500 font-mono">{restockTarget.part_code}</p>
              </div>
              <button onClick={() => setRestockTarget(null)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickRestock} className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900 text-sm">{restockTarget.part_name}</div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                  <span>Current Warehouse Stock: <strong className="text-slate-900">{restockTarget.warehouse_on_hand ?? 0}</strong></span>
                  <span className="text-emerald-700 font-bold">
                    New Total: {(restockTarget.warehouse_on_hand ?? 0) + (restockQty || 0)} {restockTarget.unit}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">
                  {lang === 'bn' ? 'কত পিস যোগ করবেন?' : 'Quantity to Receive'}
                </label>
                <div className="flex items-center gap-2 mb-2.5">
                  {[5, 10, 25, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRestockQty(preset)}
                      className={`flex-1 py-1.5 rounded-lg border font-bold text-xs transition-all ${
                        restockQty === preset
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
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
                  value={restockQty}
                  onChange={(e) => setRestockQty(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {lang === 'bn' ? 'নোট / ইনভয়েস রেফারেন্স' : 'Reference / Note'}
                </label>
                <input
                  type="text"
                  value={restockNote}
                  onChange={(e) => setRestockNote(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={restockLoading}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20"
                >
                  {restockLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{lang === 'bn' ? 'স্টক যোগ করুন' : `Add +${restockQty} Units`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
