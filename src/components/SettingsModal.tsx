import React, { useState } from 'react';
import { X, Database, Shield, Sparkles, Check, Trash2 } from 'lucide-react';
import { isSupabaseConfigured, saveSupabaseConfig, clearSupabaseConfig } from '../services/supabaseClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const [url, setUrl] = useState(localStorage.getItem('majhaar_supabase_url') || '');
  const [key, setKey] = useState(localStorage.getItem('majhaar_supabase_key') || '');
  const [successMsg, setSuccessMsg] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url || !key) return;
    saveSupabaseConfig(url, key);
  };

  const handleClear = () => {
    clearSupabaseConfig();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative text-white">
        
        <button 
          onClick={onClose}
          className="absolute top-5 left-5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 p-2 rounded-xl transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 space-x-reverse mb-6">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-500/20">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-black text-white">إعدادات اتصال Supabase والوضع التجريبي</h3>
            <p className="text-xs text-slate-400 mt-0.5">اربط تطبيق «مِجْهَار» بقاعدة بياناتك السحابية أو استمر بالوضع التجريبي المحلي</p>
          </div>
        </div>

        <div className="mb-6 p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-center justify-between">
          <div>
            <span className="font-bold text-slate-300">الحالة الحالية: </span>
            <span className={isSupabaseConfigured ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {isSupabaseConfigured ? 'متصل بقاعدة بيانات Supabase حقيقية' : 'يعمل في وضع العرض التجريبي (Demo Mode)'}
            </span>
          </div>
          {isSupabaseConfigured && (
            <button
              onClick={handleClear}
              className="text-red-400 hover:text-red-300 flex items-center space-x-1 space-x-reverse font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>إلغاء الربط</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Supabase Project URL</label>
            <input
              type="text"
              placeholder="https://xyzproject.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1">Supabase Anon / Public Key</label>
            <input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsIn..."
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div className="pt-4 flex items-center justify-end space-x-3 space-x-reverse">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              إغلاق
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition"
            >
              حفظ وتحديث الاتصال
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
