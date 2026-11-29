import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { ProspectsPipeline } from './components/ProspectsPipeline';
import { CollectAndAnalyze } from './components/CollectAndAnalyze';
import { ServiceProfilesManager } from './components/ServiceProfilesManager';
import { SettingsModal } from './components/SettingsModal';
import { OnboardingView } from './components/OnboardingView';
import { ServiceProfile, Prospect } from './types';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { isValidUUID } from './utils/uuid';
import { AuthView } from './components/AuthView';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pipeline');
  const [profiles, setProfiles] = useState<ServiceProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [authUser, setAuthUser] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setAuthUser(data.session?.user ?? null);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
      setAuthReady(true);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (authUser?.id) loadRealSupabaseData();
    else { setProfiles([]); setProspects([]); setIsLoading(false); }
  }, [authUser?.id]);

  const loadRealSupabaseData = async () => {
    setIsLoading(true);
    if (!isSupabaseConfigured || !supabase || !authUser?.id) {
      setProfiles([]);
      setProspects([]);
      setIsLoading(false);
      return;
    }

    try {
      // 1. Fetch real service profiles
      const { data: profsData, error: profsError } = await supabase
        .from('service_profiles')
        .select('*')
        .eq('user_id', authUser.id)
        .order('created_at', { ascending: false });

      if (profsError) {
        console.error('Error fetching service_profiles:', profsError);
      }

      const loadedProfiles = (profsData as ServiceProfile[]) || [];
      setProfiles(loadedProfiles);

      let currentActiveId = activeProfileId;
      if (loadedProfiles.length > 0) {
        if (!currentActiveId || !loadedProfiles.some(p => p.id === currentActiveId)) {
          const activeProf = loadedProfiles.find(p => p.is_active) || loadedProfiles[0];
          currentActiveId = activeProf.id;
          setActiveProfileId(currentActiveId);
        }
      } else {
        setActiveProfileId('');
      }

      // 2. Fetch real prospects
      const { data: prosData, error: prosError } = await supabase
        .from('prospects')
        .select('*')
        .eq('user_id', authUser.id)
        .order('discovered_at', { ascending: false });

      if (prosError) {
        console.error('Error fetching prospects:', prosError);
      }

      const loadedProspects = ((prosData as any[]) || []).map(p => ({
        ...p,
        whatsapp_number: p.whatsapp_number || p.contact_phone || null,
        telegram_username: p.telegram_username || p.contact_handle || null,
        suggested_message: p.suggested_message || p.draft_message || null,
      })) as Prospect[];

      setProspects(loadedProspects);

    } catch (err) {
      console.error('Failed to load data from Supabase:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    setProfiles(prev => prev.map(p => ({ ...p, is_active: p.id === id })));
  };

  const handleSaveProfile = async (savedProfile: ServiceProfile) => {
    if (!isSupabaseConfigured || !supabase) return;

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error('يجب تسجيل الدخول قبل حفظ ملف الخدمة.');
      const isExisting = Boolean(
        savedProfile.id &&
        isValidUUID(savedProfile.id) &&
        profiles.some(p => p.id === savedProfile.id)
      );
      
      // Get current user id if available and valid UUID
      const currentUserId = authData.user.id;
      const validUserId = isValidUUID(currentUserId) ? currentUserId : null;
      if (!validUserId) throw new Error('معرّف المستخدم غير صالح. أعد تسجيل الدخول.');

      const profilePayload: Record<string, any> = {
        name: savedProfile.service_name.trim(),
        service_name: savedProfile.service_name.trim(),
        user_id: validUserId,
        category: savedProfile.category?.trim() || '',
        target_audience: savedProfile.target_audience?.trim() || '',
        target_location: savedProfile.target_location?.trim() || 'المملكة العربية السعودية',
        demand_signals: savedProfile.demand_signals || [],
        search_queries: savedProfile.search_queries || [],
        offer_summary: savedProfile.offer_summary?.trim() || '',
        outreach_tone: savedProfile.outreach_tone?.trim() || 'مختصر ومباشر لمحادثات الواتساب والتليجرام',
        min_fit_score: Number(savedProfile.min_fit_score) || 70,
        is_active: Boolean(savedProfile.is_active || profiles.length === 0),
      };


      let data: ServiceProfile | null = null;
      let error: any = null;

      if (isExisting) {
        const res = await supabase
          .from('service_profiles')
          .update(profilePayload)
          .eq('id', savedProfile.id)
          .select()
          .single();
        data = res.data as ServiceProfile;
        error = res.error;
      } else {
        // Only include id if it's already a valid UUID; otherwise let PostgreSQL auto-generate
        if (savedProfile.id && isValidUUID(savedProfile.id)) {
          profilePayload.id = savedProfile.id;
        }
        const res = await supabase
          .from('service_profiles')
          .insert(profilePayload)
          .select()
          .single();
        data = res.data as ServiceProfile;
        error = res.error;
      }

      if (error) throw error;

      if (data) {
        if (isExisting) {
          setProfiles(prev => prev.map(p => p.id === data!.id ? data! : p));
        } else {
          setProfiles(prev => [data!, ...prev]);
        }
        if (data.is_active || profiles.length === 0) {
          setActiveProfileId(data.id);
        }
      }
    } catch (err) {
      console.error('Failed to save service profile:', err);
      alert('خطأ أثناء حفظ ملف الخدمة في Supabase: ' + (err as any).message);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!isSupabaseConfigured || !supabase) return;

    try {
      if (isValidUUID(id)) {
        const { error } = await supabase
          .from('service_profiles')
          .delete()
          .eq('id', id);

        if (error) throw error;
      }

      const remaining = profiles.filter(p => p.id !== id);
      setProfiles(remaining);
      if (activeProfileId === id) {
        setActiveProfileId(remaining[0]?.id || '');
      }
    } catch (err) {
      console.error('Failed to delete profile:', err);
      alert('خطأ أثناء حذف ملف الخدمة من Supabase: ' + (err as any).message);
    }
  };

  const handleUpdateProspect = async (updated: Prospect) => {
    // Optimistic UI update
    setProspects(prev => prev.map(p => p.id === updated.id ? updated : p));

    if (isSupabaseConfigured && supabase && isValidUUID(updated.id)) {
      try {
        await supabase.from('prospects').update({
          whatsapp_number: updated.whatsapp_number,
          telegram_username: updated.telegram_username,
          suggested_message: updated.suggested_message,
          status: updated.status,
          updated_at: updated.updated_at
        }).eq('id', updated.id);
      } catch (e) {
        console.error('Failed to update prospect in Supabase:', e);
      }
    }
  };

  const handleProspectsAdded = (newProspects: Prospect[]) => {
    setProspects(prev => {
      const existingIds = new Set(prev.map(p => p.id));
      const freshOnly = newProspects.filter(p => !existingIds.has(p.id));
      return [...freshOnly, ...prev];
    });

    // Automatically navigate to Prospects Pipeline to view results
    setActiveTab('pipeline');
  };

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0];

  const profileProspects = activeProfile 
    ? prospects.filter(p => p.service_profile_id === activeProfile.id)
    : [];
  const qualifiedCount = profileProspects.filter(p => p.fit_score >= (activeProfile?.min_fit_score || 70)).length;
  const withContactCount = profileProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-emerald-500 selection:text-slate-950 flex flex-col justify-between" dir="rtl">
      
      <div>
        <Header
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSelectProfile={handleSelectProfile}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        {/* If Supabase is connected and we have at least one profile, show the tabs */}
        {isSupabaseConfigured && profiles.length > 0 && (
          <BottomNav
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            qualifiedCount={qualifiedCount}
            withContactCount={withContactCount}
          />
        )}

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {!isSupabaseConfigured ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-amber-700 bg-amber-950/40 p-6 text-center text-sm text-amber-200">اتصال Supabase غير مضبوط. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في إعدادات النشر ثم أعد النشر.</div>
          ) : !authReady ? (
            <div className="py-16 text-center text-slate-400">جارٍ التحقق من جلسة الدخول...</div>
          ) : !authUser ? (
            <AuthView />
          ) : (
          <>
          {/* 1. Onboarding if Supabase is not configured or no profiles exist */}
          {(!isSupabaseConfigured || profiles.length === 0) ? (
            <OnboardingView
              hasProfiles={profiles.length > 0}
              onCreateFirstProfile={() => {
                setActiveTab('profiles');
              }}
            />
          ) : (
            <>
              {activeTab === 'pipeline' && activeProfile && (
                <ProspectsPipeline
                  activeProfile={activeProfile}
                  prospects={prospects}
                  onUpdateProspect={handleUpdateProspect}
                  onGoToCollect={() => setActiveTab('collect')}
                  onRefreshData={loadRealSupabaseData}
                />
              )}

              {activeTab === 'collect' && activeProfile && (
                <CollectAndAnalyze
                  activeProfile={activeProfile}
                  onProspectsAdded={handleProspectsAdded}
                />
              )}

              {activeTab === 'profiles' && (
                <ServiceProfilesManager
                  profiles={profiles}
                  activeProfileId={activeProfileId}
                  onSelectProfile={handleSelectProfile}
                  onSaveProfile={handleSaveProfile}
                  onDeleteProfile={handleDeleteProfile}
                />
              )}
            </>
          )}

          {/* Fallback to show Profiles Manager if user clicked to create first profile */}
          {isSupabaseConfigured && profiles.length === 0 && activeTab === 'profiles' && (
            <ServiceProfilesManager
              profiles={profiles}
              activeProfileId={activeProfileId}
              onSelectProfile={handleSelectProfile}
              onSaveProfile={handleSaveProfile}
              onDeleteProfile={handleDeleteProfile}
            />
          )}

          </>
          )}
        </main>
      </div>

      <footer className="bg-slate-900 border-t border-slate-800 py-6 mt-16 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            <span className="font-bold text-white">مِجْهَار | Majhaar Lead Engine</span> — نظام استخراج أرقام الواتساب والتليجرام الحقيقي
          </div>
          <div className="flex items-center space-x-3 space-x-reverse text-slate-400 text-[11px]">
            <span>Supabase PostgreSQL</span>
            <span>•</span>
            <span>search-and-analyze Edge Function</span>
            <span>•</span>
            <span>لا توجد بيانات وهمية</span>
          </div>
        </div>
      </footer>

      {/* Settings Modal */}
      {authUser && <button onClick={() => supabase?.auth.signOut()} className="mx-auto mb-5 block text-xs text-slate-500 hover:text-white">تسجيل الخروج</button>}
      {authUser && <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        activeProfileId={activeProfileId}
        onDataCleared={loadRealSupabaseData}
      />}

    </div>
  );
}
