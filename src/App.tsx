import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { ProspectsPipeline } from './components/ProspectsPipeline';
import { CollectAndAnalyze } from './components/CollectAndAnalyze';
import { ServiceProfilesManager } from './components/ServiceProfilesManager';
import { SettingsModal } from './components/SettingsModal';
import { ServiceProfile, Prospect, AgentRun } from './types';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { LogOut, Database, Loader2 } from 'lucide-react';

const errorText = (error: any) => error?.message || 'حدث خطأ غير متوقع. حاول مرة أخرى.';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pipeline');
  const [profiles, setProfiles] = useState<ServiceProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState('');
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [appError, setAppError] = useState('');

  const loadData = useCallback(async (userId: string) => {
    if (!supabase) throw new Error('إعدادات Supabase غير مكتملة.');
    setBusy(true);
    setAppError('');
    try {
      const [profileResult, prospectResult, runResult] = await Promise.all([
        supabase.from('service_profiles').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('prospects').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1000),
        supabase.from('agent_runs').select('*').eq('user_id', userId).order('started_at', { ascending: false }).limit(100)
      ]);
      if (profileResult.error) throw profileResult.error;
      if (prospectResult.error) throw prospectResult.error;
      if (runResult.error) throw runResult.error;

      const normalizedProfiles: ServiceProfile[] = (profileResult.data || []).map((p: any) => ({
        ...p,
        service_name: p.service_name || p.name || '',
        category: p.category || '',
        target_audience: p.target_audience || p.ideal_customer_profile || '',
        target_location: p.target_location || '',
        demand_signals: Array.isArray(p.demand_signals) ? p.demand_signals : [],
        offer_summary: p.offer_summary || p.value_proposition || p.description || '',
        outreach_tone: p.outreach_tone || 'ودود، عملي، ومختصر',
        min_fit_score: p.min_fit_score ?? 60,
        is_active: Boolean(p.is_active)
      }));
      const normalizedProspects: Prospect[] = (prospectResult.data || []).map((p: any) => ({
        ...p,
        whatsapp_number: p.whatsapp_number || null,
        telegram_username: p.telegram_username || p.contact_handle || null,
        suggested_message: p.suggested_message || p.draft_message || null,
        raw_snippet: p.raw_snippet || p.raw_data?.raw_snippet || '',
        discovered_at: p.discovered_at || p.created_at,
        updated_at: p.updated_at || p.created_at
      }));
      setProfiles(normalizedProfiles);
      setProspects(normalizedProspects);
      setAgentRuns((runResult.data || []) as AgentRun[]);
      setActiveProfileId(current => normalizedProfiles.some(p => p.id === current)
        ? current
        : (normalizedProfiles.find(p => p.is_active)?.id || normalizedProfiles[0]?.id || ''));
    } catch (error) {
      setAppError('تعذر تحميل البيانات من Supabase: ' + errorText(error));
      throw error;
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }
    let alive = true;
    const initialize = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (alive && data.session?.user) {
          setUser(data.session.user);
          await loadData(data.session.user.id);
        }
      } catch (error) {
        if (alive) setAppError(errorText(error));
      } finally {
        if (alive) setAuthLoading(false);
      }
    };
    void initialize();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      setUser(session?.user || null);
      if (session?.user) void loadData(session.user.id).catch(() => undefined);
      else {
        setProfiles([]); setProspects([]); setAgentRuns([]); setActiveProfileId('');
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [loadData]);

  const handleAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setAuthLoading(true); setAppError(''); setNotice('');
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) setNotice('تم إنشاء الحساب. افتح بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.');
        else setNotice('تم إنشاء الحساب وتسجيل الدخول.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) {
      setAppError(errorText(error));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSelectProfile = async (id: string) => {
    if (!supabase || !user) return;
    setAppError('');
    const { error } = await supabase.from('service_profiles').update({ is_active: false }).eq('user_id', user.id);
    if (error) { setAppError(error.message); return; }
    const selected = await supabase.from('service_profiles').update({ is_active: true }).eq('id', id).eq('user_id', user.id);
    if (selected.error) { setAppError(selected.error.message); return; }
    setProfiles(prev => prev.map(p => ({ ...p, is_active: p.id === id })));
    setActiveProfileId(id);
  };

  const handleSaveProfile = async (input: ServiceProfile) => {
    if (!supabase || !user) { setAppError('سجّل الدخول أولاً لحفظ ملف الخدمة.'); return; }
    setBusy(true); setAppError('');
    try {
      const id = input.id && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(input.id) ? input.id : crypto.randomUUID();
      const name = input.service_name.trim();
      const row = {
        id, user_id: user.id, name,
        description: input.offer_summary || '',
        ideal_customer_profile: input.target_audience || '',
        value_proposition: input.offer_summary || '',
        service_name: name, category: input.category || '',
        target_audience: input.target_audience || '',
        target_location: input.target_location || '',
        demand_signals: input.demand_signals || [],
        offer_summary: input.offer_summary || '',
        outreach_tone: input.outreach_tone || 'ودود، عملي، ومختصر',
        min_fit_score: Math.max(0, Math.min(100, Number(input.min_fit_score) || 60)),
        is_active: Boolean(input.is_active || profiles.length === 0),
        daily_outreach_cap: input.daily_outreach_cap ?? 20,
        timezone: input.timezone || 'Asia/Aden',
        auto_send_enabled: input.auto_send_enabled ?? false,
        allow_followups: input.allow_followups ?? false
      };
      const { data, error } = await supabase.from('service_profiles').upsert(row).select('*').single();
      if (error) throw error;
      const saved = { ...data, service_name: data.service_name || data.name, target_audience: data.target_audience || data.ideal_customer_profile, offer_summary: data.offer_summary || data.value_proposition } as ServiceProfile;
      setProfiles(prev => [saved, ...prev.filter(p => p.id !== saved.id)].map(p => ({ ...p, is_active: p.id === saved.id ? saved.is_active : (saved.is_active ? false : p.is_active) })));
      if (saved.is_active) setActiveProfileId(saved.id);
      setNotice('تم حفظ ملف الخدمة في قاعدة البيانات.');
    } catch (error) { setAppError('تعذر حفظ ملف الخدمة: ' + errorText(error)); }
    finally { setBusy(false); }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!supabase || !user) return;
    if (!window.confirm('هل تريد حذف ملف الخدمة؟ قد تحذف قاعدة البيانات العملاء المرتبطين به إذا كان المفتاح الأجنبي مضبوطاً على CASCADE.')) return;
    const { error } = await supabase.from('service_profiles').delete().eq('id', id).eq('user_id', user.id);
    if (error) { setAppError(error.message); return; }
    const remaining = profiles.filter(p => p.id !== id);
    setProfiles(remaining);
    if (activeProfileId === id) setActiveProfileId(remaining[0]?.id || '');
  };

  const handleUpdateProspect = async (updated: Prospect) => {
    if (!supabase || !user) return;
    const payload = {
      whatsapp_number: updated.whatsapp_number,
      telegram_username: updated.telegram_username,
      contact_handle: updated.telegram_username,
      suggested_message: updated.suggested_message,
      draft_message: updated.suggested_message,
      status: updated.status,
      updated_at: new Date().toISOString(),
      opted_out: updated.status === 'do_not_contact'
    };
    const { data, error } = await supabase.from('prospects').update(payload).eq('id', updated.id).eq('user_id', user.id).select('id').maybeSingle();
    if (error) { setAppError('لم يتم حفظ التعديل: ' + error.message); return; }
    if (!data) { setAppError('لم يتم تحديث السجل؛ تحقق من ملكيته وصلاحيات RLS.'); return; }
    setProspects(prev => prev.map(p => p.id === updated.id ? updated : p));
  };

  const handleProspectsAdded = async (newProspects: Prospect[]) => {
    if (!supabase || !user) return;
    setAppError('');
    try {
      const { data, error } = await supabase.from('prospects').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1000);
      if (error) throw error;
      setProspects((data || []).map((p: any) => ({
        ...p, telegram_username: p.telegram_username || p.contact_handle || null,
        suggested_message: p.suggested_message || p.draft_message || null,
        raw_snippet: p.raw_snippet || p.raw_data?.raw_snippet || '',
        discovered_at: p.discovered_at || p.created_at
      })));
      const inserted = newProspects.length;
      const withContact = newProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
      const run = await supabase.from('agent_runs').insert({
        user_id: user.id, service_profile_id: activeProfileId, run_type: 'process',
        status: 'completed', input_count: inserted, processed_count: inserted,
        inserted_count: inserted, duplicate_count: 0, error_count: 0, sent_count: 0,
        metadata: { with_contact_count: withContact, source: 'client_callback' },
        finished_at: new Date().toISOString()
      });
      if (run.error) throw run.error;
      const { data: runs } = await supabase.from('agent_runs').select('*').eq('user_id', user.id).order('started_at', { ascending: false }).limit(100);
      setAgentRuns((runs || []) as AgentRun[]);
      setActiveTab('pipeline');
    } catch (error) { setAppError('تم حفظ النتائج أو تعذر تحديث سجل التشغيل: ' + errorText(error)); }
  };

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0];
  const profileProspects = useMemo(() => prospects.filter(p => p.service_profile_id === activeProfile?.id), [prospects, activeProfile?.id]);
  const qualifiedCount = profileProspects.filter(p => p.fit_score >= (activeProfile?.min_fit_score || 70)).length;
  const withContactCount = profileProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;

  if (authLoading) return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center gap-3" dir="rtl"><Loader2 className="animate-spin" /> جارٍ الاتصال...</div>;

  if (!isSupabaseConfigured || !supabase) {
    return <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-5" dir="rtl"><div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-7 space-y-4"><Database className="w-10 h-10 text-emerald-400" /><h1 className="text-2xl font-black">مِجْهَار</h1><p className="text-sm text-slate-300">يلزم إعداد رابط Supabase والمفتاح العام من زر الإعدادات حتى لا تُعرض بيانات تجريبية على أنها بيانات حقيقية.</p><button onClick={() => setIsSettingsOpen(true)} className="bg-emerald-600 rounded-xl px-5 py-3 font-bold">إعداد الاتصال</button><SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} /></div></div>;
  }

  if (!user) return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-5" dir="rtl">
      <form onSubmit={handleAuth} className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-7 space-y-5">
        <div><h1 className="text-3xl font-black text-emerald-400">مِجْهَار</h1><p className="text-sm text-slate-400 mt-2">{authMode === 'signin' ? 'سجّل الدخول للوصول إلى بياناتك' : 'أنشئ حسابك للبدء'}</p></div>
        {appError && <p className="bg-red-950/50 border border-red-500/40 text-red-300 rounded-xl p-3 text-xs">{appError}</p>}
        {notice && <p className="bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 rounded-xl p-3 text-xs">{notice}</p>}
        <label className="block text-xs text-slate-300">البريد الإلكتروني<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm" dir="ltr" /></label>
        <label className="block text-xs text-slate-300">كلمة المرور<input required type="password" minLength={8} autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm" dir="ltr" /></label>
        <button disabled={authLoading} className="w-full bg-emerald-600 disabled:opacity-50 rounded-xl p-3 font-bold">{authLoading ? 'جارٍ التنفيذ...' : authMode === 'signin' ? 'تسجيل الدخول' : 'إنشاء حساب'}</button>
        <button type="button" onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAppError(''); setNotice(''); }} className="w-full text-sm text-emerald-300">{authMode === 'signin' ? 'ليس لديك حساب؟ أنشئ حساباً' : 'لديك حساب؟ سجّل الدخول'}</button>
        <button type="button" onClick={() => setIsSettingsOpen(true)} className="w-full text-xs text-slate-400">إعدادات الاتصال</button>
      </form>
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col justify-between" dir="rtl">
      <div>
        <Header profiles={profiles} activeProfileId={activeProfileId} onSelectProfile={handleSelectProfile} onOpenSettings={() => setIsSettingsOpen(true)} />
        <div className="max-w-7xl mx-auto px-4 pt-3 flex justify-end"><button onClick={() => supabase.auth.signOut()} className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-2"><LogOut className="w-4 h-4" /> تسجيل الخروج ({user.email})</button></div>
        <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} qualifiedCount={qualifiedCount} withContactCount={withContactCount} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {appError && <div className="mb-4 bg-red-950/50 border border-red-500/40 text-red-300 rounded-xl p-3 text-xs">{appError}</div>}
          {notice && <div className="mb-4 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 rounded-xl p-3 text-xs">{notice}</div>}
          {busy && <div className="mb-4 text-xs text-slate-400">جارٍ مزامنة البيانات...</div>}
          {activeTab === 'profiles' && <ServiceProfilesManager profiles={profiles} activeProfileId={activeProfileId} onSelectProfile={handleSelectProfile} onSaveProfile={handleSaveProfile} onDeleteProfile={handleDeleteProfile} />}
          {activeTab === 'pipeline' && (activeProfile ? <ProspectsPipeline activeProfile={activeProfile} prospects={prospects} onUpdateProspect={handleUpdateProspect} /> : <div className="text-center bg-slate-900 rounded-2xl p-10"><h2 className="font-bold">ابدأ بإنشاء ملف الخدمة الأول</h2><button onClick={() => setActiveTab('profiles')} className="mt-4 bg-emerald-600 rounded-xl px-5 py-2">إنشاء ملف خدمة</button></div>)}
          {activeTab === 'collect' && (activeProfile ? <CollectAndAnalyze activeProfile={activeProfile} onProspectsAdded={handleProspectsAdded} /> : <div className="text-center p-10 text-slate-400">أنشئ ملف خدمة قبل بدء البحث.</div>)}
        </main>
      </div>
      <footer className="bg-slate-900 border-t border-slate-800 py-6 mt-16 text-center text-xs text-slate-400"><span className="font-bold text-white">مِجْهَار</span> — محرك البحث والتحليل واستخراج العملاء المحتملين</footer>
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} activeProfileId={activeProfileId} onDataCleared={() => user && loadData(user.id)} />
    </div>
  );
}
