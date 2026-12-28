'use client';

import React from 'react';
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Building2,
  MapPin,
  Printer,
  Layers,
  Users,
  Package,
  Sliders,
  ArrowLeftRight,
  History,
  Settings,
  ShieldCheck,
  Boxes,
  Warehouse,
  ClipboardCheck,
  Tags,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { RoleName, User } from '@/lib/types';

interface SidebarProps {
  currentView: string;
  onSelectView: (view: string) => void;
  lang: Language;
  currentRole: RoleName;
  currentUser?: User | null;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onLogout?: () => void;
  pendingCount?: number;
  lowStockCount?: number;
  onCloseMobile?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  badgeTone?: 'amber' | 'rose' | 'blue';
  highlight?: boolean;
  perm?: string;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  lang,
  currentRole,
  currentUser,
  collapsed = false,
  onToggleCollapse,
  onLogout,
  pendingCount = 0,
  lowStockCount = 0,
  onCloseMobile,
}) => {
  const t = translations[lang];

  const handleNav = (view: string) => {
    onSelectView(view);
    if (onCloseMobile) onCloseMobile();
  };

  const hasPerm = (perm?: string) => {
    if (!perm) return true;
    if (!currentUser) return true;
    if (currentUser.is_super_admin || currentUser.role === 'super_admin') return true;
    return currentUser.permissions ? currentUser.permissions.includes(perm) : true;
  };

  const rawNavItems: NavGroup[] = [
    {
      group: lang === 'bn' ? 'প্রধান কার্যক্রম' : 'Workspace',
      items: [
        { id: 'dashboard', label: t.dashboard, icon: LayoutDashboard },
        {
          id: 'service-reports',
          label: t.serviceReports,
          icon: FileText,
          badge: pendingCount > 0 ? pendingCount : undefined,
          badgeTone: 'amber',
          perm: 'service_reports.view',
        },
        {
          id: 'new-service-report',
          label: t.newServiceReport,
          icon: PlusCircle,
          highlight: true,
          perm: 'service_reports.create',
        },
      ],
    },
    {
      group: lang === 'bn' ? 'অ্যাসেট ও ক্লায়েন্ট' : 'Assets & Clients',
      items: [
        { id: 'companies', label: t.companies, icon: Building2, perm: 'companies.manage' },
        { id: 'locations', label: t.locations, icon: MapPin, perm: 'companies.manage' },
        { id: 'printers', label: t.printers, icon: Printer, perm: 'printers.view' },
        { id: 'printer-models', label: t.printerModels, icon: Layers, perm: 'printers.view' },
        { id: 'printer-categories', label: t.printerCategories, icon: Tags, perm: 'printers.manage' },
        { id: 'employees', label: t.employees, icon: Users, perm: 'personnel.manage' },
      ],
    },
    {
      group: lang === 'bn' ? 'ইনভেন্টরি ও পার্টস' : 'Inventory & Parts',
      items: [
        {
          id: 'inventory-balances',
          label: t.inventoryBalances,
          icon: Boxes,
          badge: lowStockCount > 0 ? lowStockCount : undefined,
          badgeTone: 'rose',
          perm: 'inventory.view',
        },
        { id: 'stock-transfers', label: t.stockTransfers, icon: ArrowLeftRight, perm: 'inventory.transfer' },
        { id: 'stock-locations', label: lang === 'bn' ? 'গুদাম ও লোকেশন' : 'Stock Locations', icon: Warehouse, perm: 'inventory.view' },
        { id: 'parts-master', label: t.partsMaster, icon: Package, perm: 'parts.manage' },
        { id: 'part-categories', label: t.partCategories, icon: Tags, perm: 'parts.manage' },
        { id: 'compatibility-matrix', label: t.compatibilityMatrix, icon: Sliders, perm: 'parts.manage' },
      ],
    },
    {
      group: lang === 'bn' ? 'প্রশাসন ও নিরাপত্তা' : 'Administration',
      items: [
        { id: 'user-permissions', label: t.userPermissions, icon: ShieldCheck, perm: 'permissions.manage' },
        { id: 'service-catalog', label: t.serviceCatalog, icon: ClipboardCheck, perm: 'settings.manage' },
        { id: 'audit-logs', label: t.auditLogs, icon: History, perm: 'settings.manage' },
        { id: 'system-settings', label: t.systemSettings, icon: Settings, perm: 'settings.manage' },
      ],
    },
  ];

  const navItems = rawNavItems
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => hasPerm(i.perm)),
    }))
    .filter((g) => g.items.length > 0);

  const badgeClasses = (tone?: 'amber' | 'rose' | 'blue') => {
    if (tone === 'rose') return 'bg-rose-500 text-white shadow-sm shadow-rose-500/40';
    if (tone === 'amber') return 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30';
    return 'bg-blue-500/25 text-blue-200 border border-blue-400/30';
  };

  return (
    <aside
      className={`${
        collapsed ? 'w-[78px]' : 'w-[268px]'
      } transition-all duration-200 bg-gradient-to-b from-[#070b14] via-[#0c1322] to-[#070b14] text-slate-200 flex flex-col h-full border-r border-slate-800/80 select-none flex-shrink-0`}
    >
      {/* Brand Header */}
      <div className={`h-[68px] ${collapsed ? 'px-3 justify-center' : 'px-5 justify-between'} border-b border-white/[0.06] flex items-center`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-sky-400 flex items-center justify-center text-white shadow-lg shadow-blue-500/30 flex-shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-extrabold text-[15px] tracking-tight text-white flex items-center gap-1.5 leading-none">
                <span>Glade PSMS</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-blue-500/20 text-blue-300 font-bold border border-blue-400/25">
                  PRO
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-medium mt-1 truncate">
                {lang === 'bn' ? 'সার্ভিস কন্ট্রোল স্যুট' : 'Service Control Suite'}
              </div>
            </div>
          )}
        </div>

        {onToggleCollapse && !collapsed && (
          <button
            onClick={onToggleCollapse}
            className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand toggle when collapsed */}
      {onToggleCollapse && collapsed && (
        <div className="hidden md:flex justify-center py-2.5 border-b border-white/[0.06]">
          <button
            onClick={onToggleCollapse}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation List */}
      <div className={`flex-1 overflow-y-auto ${collapsed ? 'px-2.5' : 'px-3.5'} py-4 space-y-5`}>
        {navItems.map((group, gIdx) => (
          <div key={gIdx} className="space-y-1">
            {!collapsed && (
              <div className="px-3 pb-1 text-[10px] font-bold text-slate-500 tracking-[0.12em] uppercase">
                {group.group}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`relative w-full flex items-center ${
                      collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5'
                    } rounded-xl text-[13px] font-medium transition-all group ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/25 font-semibold'
                        : item.highlight
                        ? 'bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25 border border-indigo-400/20'
                        : 'text-slate-300/90 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} min-w-0`}>
                      <Icon
                        className={`w-[18px] h-[18px] flex-shrink-0 transition-transform group-hover:scale-105 ${
                          isActive
                            ? 'text-white'
                            : item.highlight
                            ? 'text-indigo-300'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>

                    {!collapsed && item.badge !== undefined && (
                      <span
                        className={`text-[10px] min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center font-extrabold ${
                          isActive ? 'bg-white text-blue-700' : badgeClasses(item.badgeTone)
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}

                    {collapsed && item.badge !== undefined && (
                      <span
                        className={`absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full ring-2 ring-[#0c1322] ${
                          item.badgeTone === 'rose' ? 'bg-rose-500' : 'bg-amber-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Clean Footer: Online Status & Quick Sign Out */}
      <div className="p-3 border-t border-white/[0.06] bg-black/20">
        {!collapsed ? (
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] flex-shrink-0" />
              <div className="truncate">
                <div className="text-[11px] font-semibold text-white truncate">
                  {currentUser?.role_display || currentRole.replace('_', ' ')}
                </div>
                <div className="text-[10px] text-slate-400">
                  {lang === 'bn' ? 'সিস্টেম সক্রিয়' : 'System Online'}
                </div>
              </div>
            </div>
            {onLogout && (
              <button
                onClick={onLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                title={t.logout}
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" title="System Online" />
            {onLogout && (
              <button
                onClick={onLogout}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                title={t.logout}
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
