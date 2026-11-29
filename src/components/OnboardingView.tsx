import React, { useState } from 'react';
import { Database, Key, ShieldCheck, ArrowRight, Sparkles, AlertCircle, Plus, Check } from 'lucide-react';
import { saveSupabaseConfig, isSupabaseConfigured, supabase } from '../services/supabaseClient';

interface OnboardingViewProps {
  onServiceProfileCreated?: () => void;
  onCreateFirstProfile: () => void;
  hasProfiles: boolean;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  onCreateFirstProfile,
  hasProfiles
}) => {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Auth state if Supabase is connected
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !anonKey.trim()) {
      setErrorMsg('الرجاء إدخال رابط المشروع والمفتاح العام لـ Supabase');
      return;
    }
    saveSupabaseConfig(url, anonKey);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthLoading(true);
    setErrorMsg(null);
    setAuthSuccess(null);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setAuthSuccess('تم إنشاء الحساب بنجاح! إذا كان التأكيد عبر البريد مفعلاً، يرجى مراجعة بريدك، أو يمكنك المتابعة الآن.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.reload();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'حدث خطأ أثناء المصادقة');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 animate-fadeIn">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 rounded-3xl mx-auto flex items-center justify-center border border-emerald-500/20">
            <Database className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">ربط محرك «مِجْهَار» بقاعدة بيانات Supabase</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-2 max-w-lg mx-auto leading-relaxed">
              يعمل نظام «مِجْهَار» حصراً مع قاعدة بياناتك الحقيقية في Supabase بدون أي بيانات وهمية. يرجى إدخال بيانات الربط للبدء في استخراج العملاء وأرقام الواتساب والتليجرام.
            </p>
          </div>

          {errorMsg && (
            <div className="bg-red-950/50 border border-red-500/50 text-red-300 p-3.5 rounded-2xl text-xs flex items-center space-x-2 space-x-reverse text-right">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleConnect} className="space-y-4 text-right">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                رابط مشروع Supabase (Project URL)
              </label>
              <input
                type="url"
                required
                placeholder="https://your-project-id.supabase.co"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                المفتاح العام (anon / public key)
              </label>
              <input
                type="password"
                required
                placeholder="eyJhbGciOiJIUzI1NiIsIn..."
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                dir="ltr"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-2xl font-black text-sm bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-600/30 transition flex items-center justify-center space-x-2 space-x-reverse"
              >
                <span>حفظ الاتصال والبدء</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="border-t border-slate-800/80 pt-4 text-[11px] text-slate-500">
            تُحفظ بيانات المفاتيح محلياً في متصفحك بشكل آمن، ويتصل التطبيق مباشرة بدوال وجداول Supabase السحابية الخاصة بك.
          </div>
        </div>
      </div>
    );
  }

  // If connected, but no profiles exist yet
  if (!hasProfiles) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4 animate-fadeIn">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-10 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 rounded-3xl mx-auto flex items-center justify-center border border-emerald-500/20">
            <Plus className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-2xl font-black text-white">قاعدة البيانات متصلة بنجاح!</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">
              لا توجد ملفات خدمات محفوظة في جدول <code className="text-emerald-400 font-mono">service_profiles</code> بعد.
              أنشئ أول ملف خدمة لتبدأ بالبحث والتحليل واستخراج أرقام الواتساب والتليجرام.
            </p>
          </div>

          <button
            onClick={onCreateFirstProfile}
            className="w-full py-3.5 px-6 rounded-2xl font-black text-sm bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-600/30 transition flex items-center justify-center space-x-2 space-x-reverse"
          >
            <Plus className="w-5 h-5" />
            <span>إنشاء أول ملف خدمة الآن</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
};
