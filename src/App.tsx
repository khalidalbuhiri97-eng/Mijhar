import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { BottomNav, ActiveTab } from './components/BottomNav';
import { ProspectsPipeline } from './components/ProspectsPipeline';
import { CollectAndAnalyze } from './components/CollectAndAnalyze';
import { ServiceProfilesManager } from './components/ServiceProfilesManager';
import { SettingsModal } from './components/SettingsModal';
import { ServiceProfile, Prospect, AgentRun } from './types';
import { demoStore } from './services/demoStore';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pipeline');
  const [profiles, setProfiles] = useState<ServiceProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>('prof_1');
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data: profs } = await supabase.from('service_profiles').select('*');
        if (profs && profs.length > 0) {
          setProfiles(profs);
          const active = profs.find((p: ServiceProfile) => p.is_active) || profs[0];
          setActiveProfileId(active.id);
        } else {
          setProfiles(demoStore.getProfiles());
          setActiveProfileId(demoStore.getActiveProfileId());
        }

        const { data: pros } = await supabase.from('prospects').select('*');
        if (pros && pros.length > 0) {
          // Normalize column names if needed
          const normalized = pros.map((p: any) => ({
            ...p,
            whatsapp_number: p.whatsapp_number || p.contact_phone || null,
            telegram_username: p.telegram_username || p.contact_handle || null,
            suggested_message: p.suggested_message || p.draft_message || null,
          }));
          setProspects(normalized);
        } else {
          setProspects(demoStore.getProspects());
        }

        const { data: runs } = await supabase.from('agent_runs').select('*');
        if (runs) setAgentRuns(runs);
        else setAgentRuns(demoStore.getRuns());

        return;
      } catch (err) {
        console.error('Supabase load error, falling back to demo store:', err);
      }
    }

    // Demo Mode load
    const loadedProfiles = demoStore.getProfiles();
    setProfiles(loadedProfiles);
    setActiveProfileId(demoStore.getActiveProfileId());
    setProspects(demoStore.getProspects());
    setAgentRuns(demoStore.getRuns());
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    demoStore.setActiveProfileId(id);
    setProfiles(prev => prev.map(p => ({ ...p, is_active: p.id === id })));
  };

  const handleSaveProfile = async (savedProfile: ServiceProfile) => {
    const exists = profiles.some(p => p.id === savedProfile.id);
    let updatedProfiles: ServiceProfile[];
    if (exists) {
      updatedProfiles = profiles.map(p => p.id === savedProfile.id ? savedProfile : p);
    } else {
      updatedProfiles = [savedProfile, ...profiles];
    }
    setProfiles(updatedProfiles);
    demoStore.saveProfiles(updatedProfiles);
    if (savedProfile.is_active) {
      setActiveProfileId(savedProfile.id);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('service_profiles').upsert(savedProfile);
      } catch (e) {
        console.error('Failed to sync profile to Supabase:', e);
      }
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (profiles.length <= 1) return;
    const updatedProfiles = profiles.filter(p => p.id !== id);
    setProfiles(updatedProfiles);
    demoStore.saveProfiles(updatedProfiles);
    if (activeProfileId === id) {
      setActiveProfileId(updatedProfiles[0].id);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('service_profiles').delete().eq('id', id);
      } catch (e) {
        console.error('Failed to delete profile from Supabase:', e);
      }
    }
  };

  const handleUpdateProspect = async (updated: Prospect) => {
    const updatedList = prospects.map(p => p.id === updated.id ? updated : p);
    setProspects(updatedList);
    demoStore.saveProspects(updatedList);

    if (isSupabaseConfigured && supabase) {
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
    const combined = [...newProspects, ...prospects];
    setProspects(combined);
    demoStore.saveProspects(combined);

    const withContact = newProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
    const newRun: AgentRun = {
      id: 'run_' + Math.random().toString(36).substring(2, 9),
      service_profile_id: activeProfileId,
      run_type: 'collect_and_analyze',
      status: 'completed',
      fetched_count: newProspects.length,
      with_contact_count: withContact,
      qualified_count: newProspects.filter(p => p.fit_score >= 70).length,
      error_message: null,
      started_at: new Date().toISOString(),
      finished_at: new Date().toISOString()
    };
    const updatedRuns = [newRun, ...agentRuns];
    setAgentRuns(updatedRuns);
    demoStore.saveRuns(updatedRuns);

    // Switch to prospects pipeline to view newly added prospects
    setActiveTab('pipeline');
  };

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || {
    id: 'prof_1',
    user_id: 'demo_user',
    service_name: 'خدمة تجريبية',
    category: 'عام',
    target_audience: 'العملاء',
    target_location: 'السعودية',
    demand_signals: [],
    offer_summary: 'عرض تجريبي',
    outreach_tone: 'مختصر ومباشر لمحادثات الواتساب والتليجرام',
    min_fit_score: 70,
    is_active: true,
    created_at: new Date().toISOString()
  };

  const profileProspects = prospects.filter(p => p.service_profile_id === activeProfile.id);
  const qualifiedCount = profileProspects.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length;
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

        <BottomNav
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          qualifiedCount={qualifiedCount}
          withContactCount={withContactCount}
        />

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'pipeline' && (
            <ProspectsPipeline
              activeProfile={activeProfile}
              prospects={prospects}
              onUpdateProspect={handleUpdateProspect}
            />
          )}

          {activeTab === 'collect' && (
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
        </main>
      </div>

      <footer className="bg-slate-900 border-t border-slate-800 py-6 mt-16 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>
            <span className="font-bold text-white">مِجْهَار | Majhaar Lead Engine</span> — محرك البحث والتحليل واستخراج أرقام الواتساب والتليجرام
          </div>
          <div className="flex items-center space-x-3 space-x-reverse text-slate-400 text-[11px]">
            <span>WhatsApp &amp; Telegram Direct Connect</span>
            <span>•</span>
            <span>Supabase Database &amp; Edge Functions</span>
          </div>
        </div>
      </footer>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

    </div>
  );
}
