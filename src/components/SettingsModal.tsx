import React, { useEffect, useState } from 'react';
import { 
  X, Database, Shield, Trash2, CheckCircle2, AlertTriangle, 
  RotateCcw, Sparkles, RefreshCw, Key 
} from 'lucide-react';
import { 
  isSupabaseConfigured, 
  saveSupabaseConfig, 
  clearSupabaseConfig, 
  cleanupDemoRecords 
} from '../services/supabaseClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProfileId?: string;
  onDataCleared?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, 
  onClose,
  activeProfileId,
  onDataCleared 
}) => {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  useEffect(() => {
    if (!isOpen) return;
    try { setUrl(localStorage.getItem('majhaar_supabase_url') || ''); setKey(localStorage.getItem('majhaar_supabase_key') || ''); }
    catch { setUrl(''); setKey(''); }
  }, [isOpen]);
  if (!isOpen) return null;
  
  // Cleanup confirmation state
  const [isCleaning, setIsCleaning] = useState(false);
  const [showCleanupConfirm, setShowCleanupConfirm] = useState(false);
  const [cleanupResult, setCleanupResult] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    const cleanKey = key.trim();
    if (!/^https:\/\/[a-z0-9-]+\\.supabase\\.co$/i.test(cleanUrl) || !cleanKey) { setCleanupResult('تحقق من رابط Supabase والمفتاح العام.'); return; }
    saveSupabaseConfig(cleanUrl, cleanKey);
  };

  const handleClear = () => {
    clearSupabaseConfig();
  };

  const handleExecuteCleanup = async () => {
    setIsCleaning(true);
    setCleanupResult(null);

    try {
      const result = await cleanupDemoRecords(activeProfileId);
      setCleanupResult(`تم حذف ${result.deletedProspects} سجل عميل تجريبي و ${result.deletedProfiles} ملف تجريبي من قاعدة البيانات.`);
      setShowCleanupConfirm(false);
      if (onDataCleared) {
        onDataCleared();
      }
    } catch (err: any) {
      setCleanupResult(`خطأ أثناء التنظيف: ${err.message || 'حدث خطأ'}`);
    } finally {
      setIsCleaning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative text-white space-y-6">
        
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-5 left-5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-2 rounded-xl transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center space-x-3 space-x-reverse">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-500/20 shadow-md">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-black text-white">إعدادات قاعدة بيانات Supabase الحقيقية</h3>
            <p className="text-xs text-slate-400 mt-0.5">إدارة الربط وتنظيف السجلات التجريبية</p>
          </div>
        </div>

        {/* Connection Status Indicator */}
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs flex items-center justify-between">
          <div>
            <span className="font-bold text-slate-300">حالة الربط: </span>
            <span className={isSupabaseConfigured ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {isSupabaseConfigured ? 'متصل بقاعدة بيانات Supabase الخاصة بك' : 'غير متصل (الرجاء إدخال الرابط والمفتاح)'}
            </span>
          </div>
          {isSupabaseConfigured && (
            <button
              onClick={handleClear}
              className="text-red-400 hover:text-red-300 flex items-center space-x-1 space-x-reverse font-bold text-[11px]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>فصل الربط</span>
            </button>
          )}
        </div>

        {/* Credentials Form */}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">
              Supabase Project URL
            </label>
            <input
              type="text"
              placeholder="https://xyzproject.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
              dir="ltr"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">
              Supabase Anon / Public Key
            </label>
            <input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsIn..."
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
              dir="ltr"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition"
            >
              حفظ وتحديث الاتصال
            </button>
          </div>
        </form>

        {/* Database Demo Cleanup Section */}
        {isSupabaseConfigured && (
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black text-white flex items-center space-x-1.5 space-x-reverse">
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  <span>تنظيف وحذف السجلات التجريبية</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  حذف أي سجلات تحمل وسماً أو اسماً تجريبياً (مثل demo أو تجريبي أو test) من جداول Supabase.
                </p>
              </div>
            </div>

            {cleanupResult && (
              <div className="p-3 bg-slate-950 border border-emerald-500/40 rounded-xl text-xs text-emerald-300">
                {cleanupResult}
              </div>
            )}

            {!showCleanupConfirm ? (
              <button
                type="button"
                onClick={() => setShowCleanupConfirm(true)}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-red-950/40 hover:bg-red-950/60 text-red-300 border border-red-500/30 transition flex items-center justify-center space-x-2 space-x-reverse"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف السجلات التجريبية من قاعدة البيانات</span>
              </button>
            ) : (
              <div className="p-4 bg-red-950/30 border border-red-500/40 rounded-2xl space-y-3 animate-fadeIn text-xs">
                <div className="flex items-center space-x-2 space-x-reverse text-red-300 font-bold">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>هل أنت متأكد من حذف السجلات التجريبية نهائياً من Supabase؟</span>
                </div>
                <div className="flex justify-end space-x-2 space-x-reverse">
                  <button
                    type="button"
                    onClick={() => setShowCleanupConfirm(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isCleaning}
                    onClick={handleExecuteCleanup}
                    className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold transition flex items-center space-x-1 space-x-reverse"
                  >
                    {isCleaning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>نعم، حذف البيانات التجريبية</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
