'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  Search,
  Printer,
  FileText,
  Package,
  Building2,
  Users,
  X,
  ArrowRight,
  Loader2,
  LayoutDashboard,
  PlusCircle,
  Boxes,
  ShieldCheck,
  History,
  Settings,
  Sliders,
} from 'lucide-react';
import { api } from '@/lib/api';
import { GlobalSearchResponse, User } from '@/lib/types';
import { Language } from '@/lib/i18n';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  currentUser: User | null;
  onNavigate: (view: string) => void;
  onOpenReport: (reportId: number) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUser,
  onNavigate,
  onOpenReport,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasPerm = (perm?: string) => {
    if (!perm) return true;
    if (!currentUser) return false;
    if (currentUser.is_super_admin || currentUser.role === 'super_admin') return true;
    return currentUser.permissions?.includes(perm) ?? false;
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await api.globalSearch(trimmed);
        setResults(res);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const quickNav = [
    { id: 'dashboard', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard', desc: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'new-service-report', label: lang === 'bn' ? 'নতুন সার্ভিস রিপোর্ট' : 'New Service Report', desc: 'Start 8-step visit wizard', icon: PlusCircle, perm: 'service_reports.create' },
    { id: 'service-reports', label: lang === 'bn' ? 'সার্ভিস রিপোর্ট তালিকা' : 'Service Reports', desc: 'Review & approve visits', icon: FileText, perm: 'service_reports.view' },
    { id: 'inventory-balances', label: lang === 'bn' ? 'ইনভেন্টরি ও স্টক' : 'Inventory Balances', desc: 'Restock, dispatch & returns', icon: Boxes, perm: 'inventory.view' },
    { id: 'printers', label: lang === 'bn' ? 'প্রিন্টার মাস্টার' : 'Printers Master', desc: 'Serials, IPs & history', icon: Printer, perm: 'printers.view' },
    { id: 'compatibility-matrix', label: lang === 'bn' ? 'কম্প্যাটিবিলিটি ম্যাট্রিক্স' : 'Compatibility Matrix', desc: 'Model & part rules', icon: Sliders, perm: 'parts.manage' },
    { id: 'user-permissions', label: lang === 'bn' ? 'ইউজার ও অনুমতি' : 'Users & Permissions', desc: 'Access control & staff', icon: ShieldCheck, perm: 'permissions.manage' },
    { id: 'audit-logs', label: lang === 'bn' ? 'অডিট লগ' : 'Audit Logs', desc: 'Security activity trail', icon: History, perm: 'settings.manage' },
    { id: 'system-settings', label: lang === 'bn' ? 'সিস্টেম সেটিংস' : 'System Settings', desc: 'Global policies & rules', icon: Settings, perm: 'settings.manage' },
  ].filter((item) => hasPerm(item.perm)).filter((item) => {
    if (!query.trim()) return true;
    const ql = query.toLowerCase();
    return item.label.toLowerCase().includes(ql) || item.desc.toLowerCase().includes(ql) || item.id.includes(ql);
  });

  const hasAnyResults =
    results &&
    (results.printers.length > 0 ||
      results.reports.length > 0 ||
      results.parts.length > 0 ||
      results.companies.length > 0 ||
      results.employees.length > 0);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center pt-[10vh] px-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 bg-slate-50/70">
          {loading ? (
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin flex-shrink-0" />
          ) : (
            <Search className="w-5 h-5 text-slate-400 flex-shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'প্রিন্টার, সিরিয়াল, রিপোর্ট #, পার্টস, কোম্পানি বা টেকনিশিয়ান খুঁজুন...'
                : 'Search printers, serial, report #, parts, companies, or jump to module...'
            }
            className="flex-1 bg-transparent text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-xs font-semibold text-slate-400 hover:text-slate-700 px-1.5 py-0.5 rounded"
            >
              Clear
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results body */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {/* Quick Navigation */}
          {quickNav.length > 0 && (
            <div>
              <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {lang === 'bn' ? 'দ্রুত নেভিগেশন' : 'Quick Jump'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {quickNav.slice(0, query ? 4 : 6).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-blue-50 text-left group transition-colors"
                    >
                      <div className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-blue-600 text-slate-600 group-hover:text-white flex items-center justify-center transition-colors flex-shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-slate-900 group-hover:text-blue-700 truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{item.desc}</div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live API Results */}
          {results && (
            <>
              {results.reports.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'bn' ? 'সার্ভিস রিপোর্ট' : 'Service Reports'}
                  </div>
                  <div className="space-y-1">
                    {results.reports.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => {
                          onOpenReport(r.id);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-blue-50 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-blue-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-slate-900 font-mono">{r.report_number}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {r.company?.name} • {r.employee?.name} • {r.service_date?.slice(0, 10)}
                            </div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 uppercase">
                          {r.status.replace('_', ' ')}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.printers.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'bn' ? 'প্রিন্টারসমূহ' : 'Printers'}
                  </div>
                  <div className="space-y-1">
                    {results.printers.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          onNavigate('printers');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-indigo-50 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Printer className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-slate-900 truncate">{p.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {p.company?.name} • {p.location?.name}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-700 flex-shrink-0">
                          {p.serial_number}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.parts.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'bn' ? 'স্পেয়ার পার্টস' : 'Spare Parts'}
                  </div>
                  <div className="space-y-1">
                    {results.parts.map((pt) => (
                      <button
                        key={pt.id}
                        onClick={() => {
                          onNavigate('inventory-balances');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-emerald-50 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Package className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-slate-900 truncate">{pt.part_name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{pt.part_code}</div>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500">{pt.unit_of_measurement}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.companies.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'bn' ? 'কোম্পানিসমূহ' : 'Companies'}
                  </div>
                  <div className="space-y-1">
                    {results.companies.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          onNavigate('companies');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-100 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Building2 className="w-4 h-4 text-slate-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-slate-900 truncate">{c.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">{c.contact_person || c.code}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">{c.code}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.employees.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'bn' ? 'টেকনিশিয়ান ও কর্মী' : 'Technicians'}
                  </div>
                  <div className="space-y-1">
                    {results.employees.map((e) => (
                      <button
                        key={e.id}
                        onClick={() => {
                          onNavigate('employees');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-amber-50 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Users className="w-4 h-4 text-amber-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-slate-900 truncate">{e.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">{e.role_title} • {e.phone || '—'}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">{e.employee_id}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!hasAnyResults && !loading && query.trim().length >= 2 && (
                <div className="py-8 text-center text-xs text-slate-400">
                  {lang === 'bn'
                    ? `"${query}" দিয়ে কোনো তথ্য পাওয়া যায়নি।`
                    : `No matching records found for "${query}".`}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>{lang === 'bn' ? 'ক্লিক করে সরাসরি ওই পেজে যান' : 'Click any result to jump straight there'}</span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">Esc</kbd>
            <span>to close</span>
          </span>
        </div>
      </div>
    </div>
  );
};
