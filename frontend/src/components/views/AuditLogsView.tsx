'use client';

import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  User as UserIcon,
  Shield,
  Globe,
} from 'lucide-react';
import { AuditLogEntry } from '@/lib/types';
import { api } from '@/lib/api';
import { Language } from '@/lib/i18n';

interface AuditLogsViewProps {
  lang: Language;
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ lang }) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadLogs = async (targetPage = page) => {
    try {
      setLoading(true);
      const res = await api.getAuditLogs({
        page: targetPage,
        search: search || undefined,
        action: actionFilter || undefined,
      });
      setLogs(res.data || []);
      setPage(res.current_page || 1);
      setLastPage(res.last_page || 1);
      setTotal(res.total || 0);
    } catch (err) {
      console.error('Failed to load audit logs', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(1);
  }, [search, actionFilter]);

  const getActionBadge = (action: string) => {
    if (action.includes('delete') || action.includes('reject')) {
      return 'bg-rose-100 text-rose-800 border-rose-200';
    }
    if (action.includes('approve') || action.includes('create')) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (action.includes('update') || action.includes('permission') || action.includes('correction')) {
      return 'bg-amber-100 text-amber-800 border-amber-200';
    }
    return 'bg-blue-100 text-blue-800 border-blue-200';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {lang === 'bn' ? 'সিস্টেম অডিট লগ' : 'Security Audit Logs'}
            </h1>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'সকল লগইন, পরিবর্তন, অনুমোদন ও ডিলিট অ্যাকশনের অপরিবর্তনীয় ইতিহাস।'
                : 'Immutable trail of logins, permission changes, approvals, and master data edits.'}
            </p>
          </div>
        </div>
        <button
          onClick={() => loadLogs(page)}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'অ্যাকশন, ইউজার, বা মডেল দিয়ে খুঁজুন...' : 'Search by action, entity, or user email...'}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
        >
          <option value="">{lang === 'bn' ? 'সকল অ্যাকশন' : 'All Actions'}</option>
          <option value="login">login</option>
          <option value="submit_service_report">submit_service_report</option>
          <option value="approve_service_report">approve_service_report</option>
          <option value="reject_service_report">reject_service_report</option>
          <option value="request_correction_service_report">request_correction_service_report</option>
          <option value="resubmit_service_report">resubmit_service_report</option>
          <option value="update_permissions">update_permissions</option>
          <option value="update_system_settings">update_system_settings</option>
          <option value="user_create">user_create</option>
          <option value="user_update">user_update</option>
          <option value="user_delete">user_delete</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">{lang === 'bn' ? 'সময়' : 'Timestamp'}</th>
                <th className="py-3 px-4">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
                <th className="py-3 px-4">{lang === 'bn' ? 'এনটিটি' : 'Entity'}</th>
                <th className="py-3 px-4">{lang === 'bn' ? 'ব্যবহারকারী' : 'Actor'}</th>
                <th className="py-3 px-4">IP</th>
                <th className="py-3 px-4 text-right">{lang === 'bn' ? 'বিস্তারিত' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">Loading audit logs...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">No audit log entries found.</td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isOpen = expandedId === log.id;
                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getActionBadge(log.action)}`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          <span className="inline-flex items-center gap-1">
                            <Shield className="w-3 h-3 text-slate-400" />
                            {log.entity_type} {log.entity_id ? `#${log.entity_id}` : ''}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <UserIcon className="w-3 h-3 text-slate-400" />
                            <span className="font-semibold text-slate-800">{log.user?.name || 'System'}</span>
                          </div>
                          {log.user?.email && <div className="text-[10px] text-slate-400">{log.user.email}</div>}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Globe className="w-3 h-3 text-slate-400" />
                            {log.ip_address || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setExpandedId(isOpen ? null : log.id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1"
                          >
                            <span>JSON</span>
                            {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50">
                          <td colSpan={6} className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                              <div>
                                <div className="font-bold text-slate-600 mb-1">Old Values</div>
                                <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 overflow-x-auto max-h-48">
                                  {JSON.stringify(log.old_values ?? null, null, 2)}
                                </pre>
                              </div>
                              <div>
                                <div className="font-bold text-slate-600 mb-1">New Values</div>
                                <pre className="p-2.5 rounded-lg bg-slate-900 text-emerald-200 overflow-x-auto max-h-48">
                                  {JSON.stringify(log.new_values ?? null, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-50/70 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            {lang === 'bn' ? `মোট ${total}টি লগ` : `Total ${total} entries`} • {lang === 'bn' ? `পেজ ${page} / ${lastPage}` : `Page ${page} of ${lastPage}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => loadLogs(page - 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1 font-semibold"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              disabled={page >= lastPage}
              onClick={() => loadLogs(page + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1 font-semibold"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
