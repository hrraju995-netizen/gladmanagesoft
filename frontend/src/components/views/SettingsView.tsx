'use client';

import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  ShieldCheck, 
  CheckCircle2, 
  ToggleLeft, 
  ToggleRight, 
  Save, 
  History,
  FileCheck,
  Hash,
  UserCheck
} from 'lucide-react';
import { translations, Language } from '@/lib/i18n';
import { InventoryTransaction, User } from '@/lib/types';
import { api } from '@/lib/api';

interface SettingsViewProps {
  lang: Language;
  currentUser: User | null;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ lang }) => {
  const t = translations[lang];

  const [settings, setSettings] = useState<Record<string, any>>({
    technician_self_service_enabled: true,
    require_service_history_note: true,
    allow_manual_serial_override: true,
  });

  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const [sets, txs] = await Promise.all([
          api.getSettings(),
          api.getInventoryTransactions(),
        ]);
        setSettings({
          technician_self_service_enabled: sets.technician_self_service_enabled === 'true' || sets.technician_self_service_enabled === true,
          require_service_history_note: sets.require_service_history_note === 'true' || sets.require_service_history_note === true,
          allow_manual_serial_override: sets.allow_manual_serial_override === 'true' || sets.allow_manual_serial_override === true,
        });
        setTransactions(txs.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleToggle = (key: string) => {
    setSettings(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
    setSavedSuccess(false);
  };

  const handleSave = async () => {
    try {
      await api.updateSettings(settings);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      alert(err.message || 'Error saving settings');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Settings className="w-5 h-5 text-blue-600" />
            <span>{t.systemSettings} & Governance</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin toggles controlling technician reporting self-service, mandatory note enforcement, and manual overrides.
          </p>
        </div>

        <button
          onClick={handleSave}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-blue-500/20"
        >
          <Save className="w-4 h-4" />
          <span>Save Changes</span>
        </button>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>System settings updated successfully. Policies are active immediately.</span>
        </div>
      )}

      {/* Admin Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Toggle 1: Technician self service */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <button
              type="button"
              onClick={() => handleToggle('technician_self_service_enabled')}
              className="text-2xl text-blue-600 focus:outline-none"
            >
              {settings.technician_self_service_enabled ? (
                <ToggleRight className="w-9 h-9 text-blue-600" />
              ) : (
                <ToggleLeft className="w-9 h-9 text-slate-300" />
              )}
            </button>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 text-sm">Technician Self-Service Reporting</h3>
            <p className="text-xs text-slate-500 mt-1">
              When enabled, technicians can access the multi-printer service report wizard and submit visit records directly.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-600">
            Current Status: <span className={settings.technician_self_service_enabled ? 'text-emerald-600' : 'text-slate-400'}>
              {settings.technician_self_service_enabled ? 'Active / Allowed' : 'Disabled (Admin Only)'}
            </span>
          </div>
        </div>

        {/* Toggle 2: Mandatory history note */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FileCheck className="w-4 h-4" />
            </div>
            <button
              type="button"
              onClick={() => handleToggle('require_service_history_note')}
              className="text-2xl text-blue-600 focus:outline-none"
            >
              {settings.require_service_history_note ? (
                <ToggleRight className="w-9 h-9 text-blue-600" />
              ) : (
                <ToggleLeft className="w-9 h-9 text-slate-300" />
              )}
            </button>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 text-sm">Require Service History Note</h3>
            <p className="text-xs text-slate-500 mt-1">
              Enforce mandatory printer-specific service history note before allowing report submission.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-600">
            Current Status: <span className={settings.require_service_history_note ? 'text-emerald-600' : 'text-slate-400'}>
              {settings.require_service_history_note ? 'Mandatory' : 'Optional'}
            </span>
          </div>
        </div>

        {/* Toggle 3: Manual serial override */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Hash className="w-4 h-4" />
            </div>
            <button
              type="button"
              onClick={() => handleToggle('allow_manual_serial_override')}
              className="text-2xl text-blue-600 focus:outline-none"
            >
              {settings.allow_manual_serial_override ? (
                <ToggleRight className="w-9 h-9 text-blue-600" />
              ) : (
                <ToggleLeft className="w-9 h-9 text-slate-300" />
              )}
            </button>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 text-sm">Allow Serial & Hostname Override</h3>
            <p className="text-xs text-slate-500 mt-1">
              Permits technicians to input missing serial numbers or hostnames without rewriting registered master data.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-600">
            Current Status: <span className={settings.allow_manual_serial_override ? 'text-emerald-600' : 'text-slate-400'}>
              {settings.allow_manual_serial_override ? 'Allowed' : 'Disallowed'}
            </span>
          </div>
        </div>
      </div>

      {/* Audit Transaction History Log */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <History className="w-4 h-4 text-slate-900" />
            <span>System Audit Trail & Permanent Ledger</span>
          </h3>
          <span className="text-xs text-slate-400">Read-Only Immutable Logs</span>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Event / Action</th>
                <th className="py-2.5 px-4">Spare Part</th>
                <th className="py-2.5 px-4">Location</th>
                <th className="py-2.5 px-4 text-center">Qty Change</th>
                <th className="py-2.5 px-4 text-center">New Balance</th>
                <th className="py-2.5 px-4">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px]">
                    {new Date(tx.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-800">
                      {tx.transaction_type.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">
                    {tx.part?.part_name}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {(tx.stock_location || tx.stockLocation)?.name || '—'}
                  </td>
                  <td className={`py-2.5 px-4 text-center font-bold font-mono ${
                    tx.quantity < 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}>
                    {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
                  </td>
                  <td className="py-2.5 px-4 text-center font-bold text-slate-800 font-mono">
                    {tx.on_hand_after}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                    {tx.user?.name || 'System'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
