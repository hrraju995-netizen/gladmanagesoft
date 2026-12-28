'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Plus,
  Search,
  Bell,
  ChevronDown,
  LogOut,
  LogIn,
  Key,
  Camera,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { LowStockItem, ServiceReport, User } from '@/lib/types';

interface HeaderProps {
  onToggleMobile: () => void;
  lang: Language;
  onSetLang: (lang: Language) => void;
  currentUser: User | null;
  onOpenNewReport: () => void;
  onOpenSearch: () => void;
  onOpenProfileModal?: () => void;
  onOpenLoginModal?: () => void;
  onLogout?: () => void;
  onNavigateToPermissions?: () => void;
  onNavigateToPendingReports?: () => void;
  onNavigateToLowStock?: () => void;
  onOpenReport?: (reportId: number) => void;
  pendingReports?: ServiceReport[];
  lowStockItems?: LowStockItem[];
  pendingCount?: number;
  lowStockCount?: number;
  correctionCount?: number;
  currentViewTitle?: string;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleMobile,
  lang,
  onSetLang,
  currentUser,
  onOpenNewReport,
  onOpenSearch,
  onOpenProfileModal,
  onOpenLoginModal,
  onLogout,
  onNavigateToPermissions,
  onNavigateToPendingReports,
  onNavigateToLowStock,
  onOpenReport,
  pendingReports = [],
  lowStockItems = [],
  pendingCount = 0,
  lowStockCount = 0,
  correctionCount = 0,
  currentViewTitle,
}) => {
  const t = translations[lang];
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const canCreateReport =
    currentUser?.is_super_admin ||
    (currentUser?.permissions ? currentUser.permissions.includes('service_reports.create') : true);

  const canManagePermissions =
    currentUser?.is_super_admin ||
    (currentUser?.permissions ? currentUser.permissions.includes('permissions.manage') : false);

  const totalAlerts = pendingCount + lowStockCount + correctionCount;

  return (
    <header className="h-[68px] bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 md:px-6 flex items-center justify-between gap-3 sticky top-0 z-20">
      {/* Left: Mobile trigger & Breadcrumb Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobile}
          className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 leading-none">
            <span>Glade PSMS</span>
            <span>/</span>
            <span className="text-blue-600">{lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Console'}</span>
          </div>
          <h1 className="text-base md:text-lg font-extrabold text-slate-900 tracking-tight truncate mt-0.5">
            {currentViewTitle || (lang === 'bn' ? 'সার্ভিস ম্যানেজমেন্ট সিস্টেম' : 'Printer Service Management')}
          </h1>
        </div>
      </div>

      {/* Center: Global Spotlight Search Trigger (Ctrl+K) */}
      <button
        onClick={onOpenSearch}
        className="hidden lg:flex items-center justify-between gap-3 w-full max-w-sm px-3.5 py-2 bg-slate-100/80 hover:bg-slate-100 border border-slate-200/90 hover:border-slate-300 rounded-xl text-xs text-slate-500 transition-all shadow-2xs group"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          <span className="truncate">
            {lang === 'bn' ? 'প্রিন্টার, রিপোর্ট, পার্টস খুঁজুন...' : 'Search printers, serial, report #...'}
          </span>
        </span>
        <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-500 shadow-2xs flex-shrink-0">
          Ctrl K
        </kbd>
      </button>

      {/* Right Controls */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Mobile search icon */}
        <button
          onClick={onOpenSearch}
          className="lg:hidden p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Quick Action CTA */}
        {canCreateReport && (
          <button
            onClick={onOpenNewReport}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'নতুন সার্ভিস' : 'New Service'}</span>
          </button>
        )}

        {/* Live Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              setNotifOpen(!notifOpen);
              setUserMenuOpen(false);
            }}
            className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors"
            title={lang === 'bn' ? 'বিজ্ঞপ্তি ও সতর্কতা' : 'Notifications & Alerts'}
          >
            <Bell className="w-[18px] h-[18px]" />
            {totalAlerts > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white animate-pulse">
                {totalAlerts > 9 ? '9+' : totalAlerts}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200/90 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  {lang === 'bn' ? 'অ্যাকশন ও সতর্কতা' : 'Alerts & Pending Actions'}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  {totalAlerts} {lang === 'bn' ? 'সক্রিয়' : 'active'}
                </span>
              </div>

              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {totalAlerts === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <div className="text-xs font-bold text-slate-800">
                      {lang === 'bn' ? 'সবকিছু আপডেট আছে!' : 'All caught up!'}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {lang === 'bn' ? 'কোনো অপেক্ষমান রিপোর্ট বা লো-স্টক সতর্কতা নেই।' : 'No pending approvals or low-stock warnings right now.'}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Pending Reports Section */}
                    {pendingCount > 0 && (
                      <div className="p-2.5 space-y-1">
                        <div className="px-2 py-1 flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {lang === 'bn' ? `অনুমোদনের অপেক্ষায় (${pendingCount})` : `Pending Approvals (${pendingCount})`}
                          </span>
                          {onNavigateToPendingReports && (
                            <button
                              onClick={() => {
                                onNavigateToPendingReports();
                                setNotifOpen(false);
                              }}
                              className="text-[10px] font-bold text-blue-600 hover:underline"
                            >
                              {lang === 'bn' ? 'সব দেখুন' : 'View all'}
                            </button>
                          )}
                        </div>
                        {pendingReports.slice(0, 3).map((r) => (
                          <button
                            key={r.id}
                            onClick={() => {
                              if (onOpenReport) onOpenReport(r.id);
                              setNotifOpen(false);
                            }}
                            className="w-full p-2 rounded-xl hover:bg-amber-50 text-left transition-colors"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-bold text-slate-900">{r.report_number}</span>
                              <span className="text-[10px] text-amber-700 font-semibold">Pending</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {r.company?.name} • {r.employee?.name}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Low Stock Section */}
                    {lowStockCount > 0 && (
                      <div className="p-2.5 space-y-1">
                        <div className="px-2 py-1 flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {lang === 'bn' ? `স্বল্প স্টক সতর্কতা (${lowStockCount})` : `Low Stock Alerts (${lowStockCount})`}
                          </span>
                          {onNavigateToLowStock && (
                            <button
                              onClick={() => {
                                onNavigateToLowStock();
                                setNotifOpen(false);
                              }}
                              className="text-[10px] font-bold text-blue-600 hover:underline"
                            >
                              {lang === 'bn' ? 'রিস্টক' : 'Restock'}
                            </button>
                          )}
                        </div>
                        {lowStockItems.slice(0, 3).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              if (onNavigateToLowStock) onNavigateToLowStock();
                              setNotifOpen(false);
                            }}
                            className="w-full p-2 rounded-xl hover:bg-rose-50 text-left transition-colors flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">{item.part_name}</div>
                              <div className="text-[10px] font-mono text-slate-400">{item.part_code}</div>
                            </div>
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex-shrink-0">
                              {item.available}/{item.reorder_level}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Segmented Language Pill Toggle */}
        <div className="hidden sm:flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80 text-[11px] font-bold">
          <button
            onClick={() => onSetLang('en')}
            className={`px-2 py-1 rounded-lg transition-all ${
              lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            EN
          </button>
          <button
            onClick={() => onSetLang('bn')}
            className={`px-2 py-1 rounded-lg transition-all ${
              lang === 'bn' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            বাংলা
          </button>
        </div>

        {/* User Profile Dropdown */}
        <div className="relative" ref={userRef}>
          <button
            onClick={() => {
              setUserMenuOpen(!userMenuOpen);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 transition-all shadow-2xs"
          >
            <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border-2 border-blue-100 shadow-xs flex items-center justify-center bg-slate-200">
              {currentUser?.avatar ? (
                <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-white text-xs">
                  {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
            </div>

            <div className="text-left hidden xl:block">
              <div className="font-bold text-slate-900 leading-tight truncate max-w-[120px] text-xs">
                {currentUser?.name || 'User'}
              </div>
              <div className="text-[10px] text-slate-500 capitalize leading-tight">
                {currentUser?.role?.replace('_', ' ') || 'Staff'}
              </div>
            </div>

            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white flex items-center gap-3">
                <div
                  className="relative group/avatar cursor-pointer"
                  onClick={() => {
                    if (onOpenProfileModal) {
                      onOpenProfileModal();
                      setUserMenuOpen(false);
                    }
                  }}
                >
                  <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-blue-500 shadow-sm bg-slate-100 flex items-center justify-center">
                    {currentUser?.avatar ? (
                      <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-base font-bold">
                        {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                    )}
                  </div>
                  <div className="absolute inset-0 rounded-full bg-black/40 text-white opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-opacity">
                    <Camera className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{currentUser?.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{currentUser?.email}</div>
                  <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold uppercase tracking-wider">
                    {currentUser?.role_display || currentUser?.role}
                  </span>
                </div>
              </div>

              <div className="p-2 space-y-1">
                {onOpenProfileModal && (
                  <button
                    onClick={() => {
                      onOpenProfileModal();
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left rounded-xl text-xs font-semibold text-slate-800 hover:bg-blue-50 hover:text-blue-700 flex items-center justify-between group transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Camera className="w-4 h-4 text-blue-600" />
                      <span>{lang === 'bn' ? 'ছবি ও প্রোফাইল পরিবর্তন' : 'Edit Profile & Photo'}</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                )}

                {canManagePermissions && onNavigateToPermissions && (
                  <button
                    onClick={() => {
                      onNavigateToPermissions();
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left rounded-xl text-xs font-semibold text-slate-800 hover:bg-purple-50 hover:text-purple-700 flex items-center gap-2.5 transition-colors"
                  >
                    <Key className="w-4 h-4 text-purple-600" />
                    <span>{t.userPermissions}</span>
                  </button>
                )}

                {onOpenLoginModal && (
                  <button
                    onClick={() => {
                      onOpenLoginModal();
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-2.5 transition-colors"
                  >
                    <LogIn className="w-4 h-4 text-slate-500" />
                    <span>{lang === 'bn' ? 'অন্য অ্যাকাউন্টে লগইন' : 'Switch Account'}</span>
                  </button>
                )}
              </div>

              {onLogout && (
                <div className="p-2 border-t border-slate-100">
                  <button
                    onClick={() => {
                      onLogout();
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
