import React, { useEffect, useState } from 'react';
import { X, Database, Trash2 } from 'lucide-react';
import { isSupabaseConfigured, saveSupabaseConfig, clearSupabaseConfig } from '../services/supabaseClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    try {
      setUrl(localStorage.getItem('majhaar_supabase_url') || '');
      setKey(localStorage.getItem('majhaar_supabase_key') || '');
    } catch {
      setUrl('');
      setKey('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanUrl = url.trim();
    const cleanKey = key.trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cleanUrl) || !cleanKey) {
      window.alert('تحقق من رابط مشروع Supabase والمفتاح العام.');
      return;
    }
    saveSupabaseConfig(cleanUrl, cleanKey);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative text-white space-y-5">
        <button onClick={onClose} className="absolute top-5 left-5 text-slate-400 hover:text-white bg-slate-800 p-2 rounded-xl"><X className="w-5 h-5" /></button>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center"><Database className="w-6 h-6" /></div>
          <div><h3 className="text-xl font-black">إعدادات اتصال Supabase</h3><p className="text-xs text-slate-400 mt-1">استخدم المفتاح العام فقط. لا تضع service_role أو مفاتيح Gemini وSerper هنا.</p></div>
        </div>
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs">
          <span className="font-bold text-slate-300">حالة الإعداد: </span>
          <span className={isSupabaseConfigured ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>{isSupabaseConfigured ? 'إعداد الاتصال محفوظ' : 'غير مربوط'}</span>
          {isSupabaseConfigured && <button onClick={clearSupabaseConfig} className="mr-4 text-red-400 inline-flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /> فصل الاتصال</button>}
        </div>
        <form onSubmit={handleSave} className="space-y-4">
          <label className="block text-xs font-bold text-slate-400">رابط المشروع<input required type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://project.supabase.co" className="mt-1 w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono" dir="ltr" /></label>
          <label className="block text-xs font-bold text-slate-400">المفتاح العام (Publishable / Anon)<input required type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} className="mt-1 w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono" dir="ltr" /></label>
          <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800">إغلاق</button><button type="submit" className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white">حفظ وإعادة الاتصال</button></div>
        </form>
      </div>
    </div>
  );
};
