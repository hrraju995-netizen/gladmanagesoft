'use client';

import React, { useState } from 'react';
import {
  Printer,
  Lock,
  Mail,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  X,
  Languages,
  Boxes,
  FileCheck2,
  Layers,
} from 'lucide-react';
import { api } from '@/lib/api';
import { User } from '@/lib/types';
import { Language } from '@/lib/i18n';

interface LoginModalProps {
  isOpen: boolean;
  fullScreen?: boolean;
  onClose?: () => void;
  onLoginSuccess: (user: User) => void;
  lang: Language;
  onToggleLang?: () => void;
}

const ENABLE_DEMO_LOGIN = process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === 'true';

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  fullScreen = false,
  onClose,
  onLoginSuccess,
  lang,
  onToggleLang,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogin = async (loginEmail?: string, loginPass?: string) => {
    const targetEmail = (loginEmail ?? email).trim();
    const targetPass = loginPass ?? password;

    if (!targetEmail || !targetPass) {
      setError(
        lang === 'bn'
          ? 'ইমেইল এবং পাসওয়ার্ড প্রদান করুন।'
          : 'Please enter both email and password.'
      );
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.login(targetEmail, targetPass);
      onLoginSuccess(res.user);
      if (onClose) onClose();
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || 'Invalid login credentials.');
    } finally {
      setLoading(false);
    }
  };

  const formContent = (
    <div className="space-y-5">
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              {lang === 'bn' ? 'লগইন ব্যর্থ হয়েছে' : 'Authentication Failed'}
            </p>
            <p className="mt-0.5 text-rose-600">{error}</p>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLogin();
        }}
        className="space-y-4"
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {lang === 'bn' ? 'ইমেইল অ্যাড্রেস' : 'Email Address'}
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>{lang === 'bn' ? 'যাচাই করা হচ্ছে...' : 'Signing In...'}</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>{lang === 'bn' ? 'সিস্টেমে প্রবেশ করুন' : 'Sign In to Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {ENABLE_DEMO_LOGIN && (
        <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 text-center">
          Demo mode is enabled via environment configuration.
        </div>
      )}
    </div>
  );

  // Full-screen sleek enterprise login page
  if (fullScreen) {
    return (
      <div className="min-h-screen w-full grid lg:grid-cols-2 bg-slate-50">
        {/* Left brand showcase panel */}
        <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 text-white relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center shadow-xl shadow-blue-500/30">
              <Printer className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-xl font-black tracking-tight flex items-center gap-2">
                Glade PSMS
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 font-bold">
                  PRO
                </span>
              </div>
              <div className="text-xs text-blue-200/80">
                Printer Service Management System
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-6 max-w-md">
            <h1 className="text-4xl font-black leading-tight tracking-tight">
              {lang === 'bn'
                ? 'স্মার্ট প্রিন্টার সার্ভিস ও ইনভেন্টরি ম্যানেজমেন্ট'
                : 'Enterprise Service & Stock Control in One Place'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? 'মাল্টি-প্রিন্টার ভিজিট রিপোর্ট, রিয়েল-টাইম পার্টস রিজার্ভেশন, কম্প্যাটিবিলিটি ভ্যালিডেশন ও পূর্ণাঙ্গ রোল-ভিত্তিক সিকিউরিটি।'
                : 'Manage multi-printer service visits, atomic parts reservations, two-tier compatibility rules, and granular team permissions effortlessly.'}
            </p>

            <div className="space-y-3 pt-2">
              {[
                { icon: FileCheck2, text: lang === 'bn' ? 'মাল্টি-প্রিন্টার রিপোর্ট ও অনুমোদন ওয়ার্কফ্লো' : 'Multi-printer visits & approval workflow' },
                { icon: Boxes, text: lang === 'bn' ? 'অ্যাটমিক স্টক রিজার্ভেশন ও ট্রাঙ্ক ডিসপ্যাচ' : 'Atomic stock locking & trunk dispatch' },
                { icon: Layers, text: lang === 'bn' ? 'পার্টস কম্প্যাটিবিলিটি ও সম্পূর্ণ অডিট লগ' : 'Compatibility matrix & immutable audit trail' },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={idx} className="flex items-center gap-3 text-sm text-blue-100">
                    <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-blue-300" />
                    </div>
                    <span>{item.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Role-Based Access Control • Encrypted Sanctum API</span>
          </div>
        </div>

        {/* Right login form */}
        <div className="flex flex-col justify-center items-center p-6 sm:p-12 relative">
          {onToggleLang && (
            <button
              onClick={onToggleLang}
              className="absolute top-6 right-6 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-xs"
            >
              <Languages className="w-4 h-4 text-slate-500" />
              <span className="uppercase">{lang}</span>
            </button>
          )}

          <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xl shadow-slate-200/60 space-y-6">
            <div className="text-center lg:text-left">
              <div className="lg:hidden w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center mx-auto mb-3 shadow-lg">
                <Printer className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                {lang === 'bn' ? 'স্বাগতম! লগইন করুন' : 'Welcome Back'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {lang === 'bn'
                  ? 'আপনার অনুমোদিত ইমেইল ও পাসওয়ার্ড দিয়ে ড্যাশবোর্ডে প্রবেশ করুন।'
                  : 'Sign in with your authorized email and password to continue.'}
              </p>
            </div>

            {formContent}

            <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-400">
              {lang === 'bn'
                ? 'অ্যাকাউন্টের প্রয়োজন হলে আপনার সিস্টেম অ্যাডমিনের সাথে যোগাযোগ করুন।'
                : 'Need access? Contact your Glade PSMS system administrator.'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Modal mode for switching accounts
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 p-5 text-white relative">
          {onClose && (
            <button
              onClick={onClose}
              className="absolute right-4 top-4 p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-400/30 flex items-center justify-center">
              <Printer className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {lang === 'bn' ? 'অন্য অ্যাকাউন্টে লগইন' : 'Switch Account'}
              </h2>
              <p className="text-[11px] text-blue-200/80">
                {lang === 'bn' ? 'ইমেইল ও পাসওয়ার্ড প্রদান করুন' : 'Enter credentials to switch session'}
              </p>
            </div>
          </div>
        </div>
        <div className="p-6">{formContent}</div>
      </div>
    </div>
  );
};
