'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { LoginModal } from '@/components/LoginModal';
import { ProfileModal } from '@/components/ProfileModal';
import { ToastContainer } from '@/components/Toast';
import { DashboardView } from '@/components/views/DashboardView';
import { NewServiceReportView } from '@/components/views/NewServiceReportView';
import { ServiceReportsView } from '@/components/views/ServiceReportsView';
import { PrintersView } from '@/components/views/PrintersView';
import { CompatibilityView } from '@/components/views/CompatibilityView';
import { InventoryBalancesView } from '@/components/views/InventoryBalancesView';
import { MasterDataView } from '@/components/views/MasterDataView';
import { SettingsView } from '@/components/views/SettingsView';
import { AuditLogsView } from '@/components/views/AuditLogsView';
import { UserPermissionsView } from '@/components/views/UserPermissionsView';
import { Language } from '@/lib/i18n';
import { LowStockItem, RoleName, ServiceReport, User } from '@/lib/types';
import { api } from '@/lib/api';
import { ShieldAlert, ArrowLeft, Loader2, Printer } from 'lucide-react';

export default function Home() {
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [lang, setLang] = useState<Language>('en');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentRole, setCurrentRole] = useState<RoleName>('viewer');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [activeReportIdForModal, setActiveReportIdForModal] = useState<number | null>(null);
  const [editingReport, setEditingReport] = useState<ServiceReport | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);

  // Deep-link filter handoffs
  const [reportPresetStatus, setReportPresetStatus] = useState<string>('');
  const [inventoryPresetLowStock, setInventoryPresetLowStock] = useState<boolean>(false);

  // Live shell alert badge counters
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [lowStockCount, setLowStockCount] = useState<number>(0);
  const [correctionCount, setCorrectionCount] = useState<number>(0);
  const [pendingReports, setPendingReports] = useState<ServiceReport[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);

  const refreshShellBadges = useCallback(async () => {
    if (!api.getToken()) return;
    try {
      const stats = await api.getDashboardStats();
      setPendingCount(stats.metrics.reports_pending_approval || 0);
      setLowStockCount(stats.metrics.low_stock_parts || 0);
      setCorrectionCount(stats.correction_count || 0);
      setPendingReports(stats.pending_reports || []);
      setLowStockItems(stats.low_stock_list || []);
    } catch {
      // silent
    }
  }, []);

  // Sync view with URL query parameter (?view=...)
  const navigateTo = useCallback((view: string, replace = false) => {
    setCurrentView(view);
    if (view !== 'new-service-report') setEditingReport(null);
    if (view !== 'service-reports') setReportPresetStatus('');
    if (view !== 'inventory-balances') setInventoryPresetLowStock(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', view);
      if (replace) window.history.replaceState({ view }, '', url.toString());
      else window.history.pushState({ view }, '', url.toString());
    }
  }, []);

  const navigateReportsWithStatus = useCallback((status: string) => {
    setReportPresetStatus(status);
    setCurrentView('service-reports');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'service-reports');
      window.history.pushState({ view: 'service-reports' }, '', url.toString());
    }
  }, []);

  const navigateLowStock = useCallback(() => {
    setInventoryPresetLowStock(true);
    setCurrentView('inventory-balances');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'inventory-balances');
      window.history.pushState({ view: 'inventory-balances' }, '', url.toString());
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const v = params.get('view');
      if (v) setCurrentView(v);

      const handlePop = () => {
        const p = new URLSearchParams(window.location.search);
        setCurrentView(p.get('view') || 'dashboard');
      };
      window.addEventListener('popstate', handlePop);
      return () => window.removeEventListener('popstate', handlePop);
    }
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Spotlight Search
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUser) setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentUser]);

  // Validate existing token only
  useEffect(() => {
    async function init() {
      const existingToken = api.getToken();
      if (existingToken) {
        try {
          const res = await api.getMe();
          setCurrentUser(res.user);
          setCurrentRole((res.user.role as RoleName) || 'viewer');
        } catch {
          api.setToken(null);
          setCurrentUser(null);
        }
      }
      setIsInitializing(false);
    }
    init();
  }, []);

  useEffect(() => {
    if (currentUser) {
      refreshShellBadges();
    }
  }, [currentUser?.id, currentView, refreshShellBadges]);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    if (user.role) setCurrentRole(user.role as RoleName);
    setLoginModalOpen(false);
    navigateTo('dashboard', true);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      api.setToken(null);
    }
    setCurrentUser(null);
    setEditingReport(null);
    setActiveReportIdForModal(null);
    setPendingCount(0);
    setLowStockCount(0);
    setCorrectionCount(0);
  };

  const handleViewReportFromDash = (reportId: number) => {
    setActiveReportIdForModal(reportId);
    navigateTo('service-reports');
  };

  const handleEditReport = (report: ServiceReport) => {
    setEditingReport(report);
    navigateTo('new-service-report');
  };

  const canAccessView = (view: string): boolean => {
    if (!currentUser) return false;
    if (currentUser.is_super_admin || currentUser.role === 'super_admin') return true;
    const perms = currentUser.permissions || [];
    switch (view) {
      case 'dashboard': return true;
      case 'service-reports': return perms.includes('service_reports.view');
      case 'new-service-report': return perms.includes('service_reports.create');
      case 'printers':
      case 'printer-models':
      case 'printer-categories': return perms.includes('printers.view');
      case 'companies':
      case 'locations': return perms.includes('companies.manage');
      case 'employees': return perms.includes('personnel.manage');
      case 'parts-master':
      case 'part-categories':
      case 'compatibility-matrix': return perms.includes('parts.manage');
      case 'inventory-balances':
      case 'stock-transfers':
      case 'stock-locations': return perms.includes('inventory.view');
      case 'user-permissions': return perms.includes('permissions.manage');
      case 'system-settings':
      case 'service-catalog':
      case 'audit-logs': return perms.includes('settings.manage');
      default: return true;
    }
  };

  const getViewTitle = (): string => {
    switch (currentView) {
      case 'dashboard': return lang === 'bn' ? 'অ্যাডমিন কমান্ড ড্যাশবোর্ড' : 'Executive Dashboard';
      case 'service-reports': return lang === 'bn' ? 'সার্ভিস রিপোর্ট ও লগ' : 'Service Reports';
      case 'new-service-report':
        return editingReport
          ? lang === 'bn' ? 'সার্ভিস রিপোর্ট সংশোধন' : 'Edit Service Report'
          : lang === 'bn' ? 'নতুন সার্ভিস রিপোর্ট' : 'New Service Visit';
      case 'printers': return lang === 'bn' ? 'প্রিন্টার ইনভেন্টরি' : 'Printers & Assets';
      case 'printer-models': return lang === 'bn' ? 'প্রিন্টার মডেল ক্যাটালগ' : 'Printer Models';
      case 'printer-categories': return lang === 'bn' ? 'প্রিন্টার ক্যাটাগরি' : 'Printer Categories';
      case 'companies': return lang === 'bn' ? 'কোম্পানি ও ক্লায়েন্ট' : 'Client Companies';
      case 'locations': return lang === 'bn' ? 'শাখা ও লোকেশন' : 'Locations & Branches';
      case 'employees': return lang === 'bn' ? 'কর্মকর্তা ও টেকনিশিয়ান' : 'Technicians & Staff';
      case 'parts-master': return lang === 'bn' ? 'স্পেয়ার পার্টস মাস্টার' : 'Spare Parts Catalog';
      case 'part-categories': return lang === 'bn' ? 'পার্টস ক্যাটাগরি' : 'Part Categories';
      case 'stock-locations': return lang === 'bn' ? 'গুদাম ও স্টক লোকেশন' : 'Stock Locations';
      case 'service-catalog': return lang === 'bn' ? 'কাজের চেকলিস্ট ক্যাটালগ' : 'Service Work Catalog';
      case 'compatibility-matrix': return lang === 'bn' ? 'পার্টস কম্প্যাটিবিলিটি' : 'Compatibility Matrix';
      case 'inventory-balances': return lang === 'bn' ? 'স্টক ও ব্যালেন্স' : 'Inventory Balances';
      case 'stock-transfers': return lang === 'bn' ? 'স্টক ট্রান্সফার' : 'Stock Transfers';
      case 'user-permissions': return lang === 'bn' ? 'ব্যবহারকারী ও অ্যাক্সেস' : 'Users & Permissions';
      case 'audit-logs': return lang === 'bn' ? 'সিস্টেম অডিট লগ' : 'Security Audit Logs';
      case 'system-settings': return lang === 'bn' ? 'সিস্টেম সেটিংস' : 'System Settings';
      default: return 'Glade PSMS';
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#070b14] text-white gap-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-2xl shadow-blue-500/30">
          <Printer className="w-7 h-7" />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
          <span>Loading Glade PSMS...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <ToastContainer />
        <LoginModal
          isOpen={true}
          fullScreen={true}
          onLoginSuccess={handleLoginSuccess}
          lang={lang}
          onToggleLang={() => setLang((p) => (p === 'en' ? 'bn' : 'en'))}
        />
      </>
    );
  }

  const masterDataViews = [
    'companies', 'locations', 'printer-models', 'printer-categories',
    'employees', 'parts-master', 'part-categories', 'stock-locations', 'service-catalog',
  ];

  const getMasterDataTab = (view: string) => {
    switch (view) {
      case 'companies': return 'companies';
      case 'locations': return 'locations';
      case 'printer-models': return 'models';
      case 'printer-categories': return 'printer-categories';
      case 'employees': return 'employees';
      case 'parts-master': return 'parts';
      case 'part-categories': return 'part-categories';
      case 'stock-locations': return 'stock-locations';
      case 'service-catalog': return 'work-catalog';
      default: return 'companies';
    }
  };

  return (
    <div className="flex h-screen bg-[#f4f6fb] overflow-hidden text-slate-900">
      <ToastContainer />

      <GlobalSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        lang={lang}
        currentUser={currentUser}
        onNavigate={navigateTo}
        onOpenReport={handleViewReportFromDash}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        currentUser={currentUser}
        onProfileUpdated={(updated) => setCurrentUser(updated)}
        lang={lang}
      />

      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
        lang={lang}
      />

      {/* Desktop Sidebar */}
      <div className="hidden md:flex h-full flex-shrink-0">
        <Sidebar
          currentView={currentView}
          onSelectView={navigateTo}
          lang={lang}
          currentRole={currentRole}
          currentUser={currentUser}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onLogout={handleLogout}
          pendingCount={pendingCount}
          lowStockCount={lowStockCount}
        />
      </div>

      {/* Mobile Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative flex flex-col flex-1 w-full max-w-[280px] z-50">
            <Sidebar
              currentView={currentView}
              onSelectView={navigateTo}
              lang={lang}
              currentRole={currentRole}
              currentUser={currentUser}
              onLogout={handleLogout}
              pendingCount={pendingCount}
              lowStockCount={lowStockCount}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-col flex-1 h-full overflow-hidden min-w-0">
        <Header
          onToggleMobile={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          lang={lang}
          onSetLang={setLang}
          currentUser={currentUser}
          onOpenNewReport={() => {
            setEditingReport(null);
            navigateTo('new-service-report');
          }}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenProfileModal={() => setProfileModalOpen(true)}
          onOpenLoginModal={() => setLoginModalOpen(true)}
          onLogout={handleLogout}
          onNavigateToPermissions={() => navigateTo('user-permissions')}
          onNavigateToPendingReports={() => navigateReportsWithStatus('submitted')}
          onNavigateToLowStock={navigateLowStock}
          onOpenReport={handleViewReportFromDash}
          pendingReports={pendingReports}
          lowStockItems={lowStockItems}
          pendingCount={pendingCount}
          lowStockCount={lowStockCount}
          correctionCount={correctionCount}
          currentViewTitle={getViewTitle()}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-7">
          {!canAccessView(currentView) ? (
            <div className="card-elevated rounded-2xl p-10 text-center max-w-lg mx-auto mt-12">
              <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {lang === 'bn' ? 'অনুমতি সীমাবদ্ধ' : 'Permission Restricted'}
              </h2>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                {lang === 'bn'
                  ? 'আপনার অ্যাকাউন্টে এই মডিউলে কাজ করার অনুমতি নেই। অ্যাডমিনের সাথে যোগাযোগ করুন।'
                  : 'Your account does not have permission to access this section. Contact your system administrator.'}
              </p>
              <button
                onClick={() => navigateTo('dashboard')}
                className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ড্যাশবোর্ডে ফিরুন' : 'Return to Dashboard'}</span>
              </button>
            </div>
          ) : (
            <>
              {currentView === 'dashboard' && (
                <DashboardView
                  lang={lang}
                  currentUser={currentUser}
                  onNavigate={navigateTo}
                  onNavigateReportsWithStatus={navigateReportsWithStatus}
                  onNavigateLowStock={navigateLowStock}
                  onViewReport={handleViewReportFromDash}
                  onStatsChanged={refreshShellBadges}
                />
              )}

              {currentView === 'new-service-report' && (
                <NewServiceReportView
                  lang={lang}
                  currentUser={currentUser}
                  editingReport={editingReport}
                  onSuccess={() => {
                    setEditingReport(null);
                    refreshShellBadges();
                    navigateTo('service-reports');
                  }}
                  onCancel={() => {
                    setEditingReport(null);
                    navigateTo('dashboard');
                  }}
                />
              )}

              {currentView === 'service-reports' && (
                <ServiceReportsView
                  lang={lang}
                  currentUser={currentUser}
                  initialStatusFilter={reportPresetStatus}
                  onNewReport={() => {
                    setEditingReport(null);
                    navigateTo('new-service-report');
                  }}
                  onEditReport={handleEditReport}
                  activeReportId={activeReportIdForModal}
                  onClearActiveReport={() => setActiveReportIdForModal(null)}
                  onDataChanged={refreshShellBadges}
                />
              )}

              {currentView === 'printers' && (
                <PrintersView lang={lang} currentUser={currentUser} />
              )}

              {currentView === 'compatibility-matrix' && (
                <CompatibilityView lang={lang} currentUser={currentUser} />
              )}

              {(currentView === 'inventory-balances' || currentView === 'stock-transfers') && (
                <InventoryBalancesView
                  initialTab={currentView === 'stock-transfers' ? 'transfers' : 'balances'}
                  initialLowStockOnly={inventoryPresetLowStock}
                  lang={lang}
                  currentUser={currentUser}
                  onDataChanged={refreshShellBadges}
                />
              )}

              {masterDataViews.includes(currentView) && (
                <MasterDataView
                  initialTab={getMasterDataTab(currentView) as any}
                  lang={lang}
                  currentUser={currentUser}
                />
              )}

              {currentView === 'user-permissions' && (
                <UserPermissionsView
                  lang={lang}
                  currentUser={currentUser}
                  onUserPermissionsUpdated={(updated) => setCurrentUser(updated)}
                />
              )}

              {currentView === 'audit-logs' && <AuditLogsView lang={lang} />}

              {currentView === 'system-settings' && (
                <SettingsView lang={lang} currentUser={currentUser} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
