import React, { useState } from 'react';
import { supabase } from '../services/supabaseClient';

export const AuthView: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } }
        });
        if (authError) throw authError;
        if (data.session) setMessage('تم إنشاء الحساب وتسجيل الدخول بنجاح.');
        else setMessage('تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيده، ثم سجل الدخول.');
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      }
    } catch (e: any) {
      setError(e?.message || 'تعذر إتمام العملية. تحقق من البيانات وإعدادات Supabase.');
    } finally { setBusy(false); }
  };

  return <div className="min-h-[75vh] flex items-center justify-center px-4" dir="rtl">
    <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-2xl space-y-5">
      <div className="text-center"><div className="text-3xl font-black text-white">مِجْهَار</div><p className="mt-2 text-sm text-slate-400">{mode === 'login' ? 'سجل الدخول إلى حسابك' : 'أنشئ حسابك للبدء'}</p></div>
      {mode === 'signup' && <div><label className="mb-1 block text-xs text-slate-300">الاسم الكامل</label><input required value={fullName} onChange={e=>setFullName(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white" /></div>}
      <div><label className="mb-1 block text-xs text-slate-300">البريد الإلكتروني</label><input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white" /></div>
      <div><label className="mb-1 block text-xs text-slate-300">كلمة المرور</label><input type="password" required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white" /></div>
      {error && <p className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-950/50 p-3 text-xs text-emerald-300">{message}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'يرجى الانتظار...' : mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب'}</button>
      <button type="button" onClick={()=>{setMode(mode === 'login' ? 'signup' : 'login');setError('');setMessage('');}} className="w-full text-sm text-emerald-400">{mode === 'login' ? 'ليس لديك حساب؟ أنشئ حساباً' : 'لديك حساب بالفعل؟ سجل الدخول'}</button>
    </form>
  </div>;
};
