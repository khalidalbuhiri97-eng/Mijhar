import React from 'react';
import { Target, Sparkles, Settings, Database, MessageCircle, Send } from 'lucide-react';
import { ServiceProfile } from '../types';
import { isSupabaseConfigured } from '../services/supabaseClient';

interface HeaderProps {
  profiles: ServiceProfile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onOpenSettings
}) => {
  return (
    <header className="bg-slate-900 text-white shadow-xl border-b border-slate-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Logo & Title */}
          <div className="flex items-center space-x-3 space-x-reverse">
            <div className="w-11 h-11 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-400/30">
              <Target className="w-6 h-6 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <h1 className="text-xl font-black tracking-tight bg-gradient-to-r from-white via-slate-100 to-emerald-300 bg-clip-text text-transparent">
                  مِجْهَار
                </h1>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold flex items-center space-x-1 space-x-reverse">
                  <span>واتساب &amp; تليجرام</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                محرك البحث والتحليل واستخراج وسائل التواصل الحقيقية
              </p>
            </div>
          </div>

          {/* Active Service Profile Selector (Desktop) */}
          {profiles.length > 0 && (
            <div className="hidden md:flex items-center space-x-3 space-x-reverse bg-slate-950/80 px-4 py-2 rounded-2xl border border-slate-800">
              <span className="text-xs text-slate-400 font-medium">الخدمة النشطة:</span>
              <select
                value={activeProfileId}
                onChange={(e) => onSelectProfile(e.target.value)}
                className="bg-transparent text-xs font-bold text-emerald-400 focus:outline-none cursor-pointer max-w-[220px] truncate"
              >
                {profiles.map(p => (
                  <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                    {p.service_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status & Settings Trigger */}
          <div className="flex items-center space-x-2 sm:space-x-3 space-x-reverse">
            <button
              onClick={onOpenSettings}
              className={`flex items-center space-x-1.5 space-x-reverse px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                isSupabaseConfigured
                  ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30 hover:bg-emerald-950/60'
                  : 'bg-amber-950/40 text-amber-300 border-amber-500/30 hover:bg-amber-950/60'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{isSupabaseConfigured ? 'قاعدة Supabase متصلة' : 'إعداد اتصال Supabase'}</span>
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Active Service Bar */}
      {profiles.length > 0 && (
        <div className="md:hidden flex items-center justify-between bg-slate-950 border-t border-slate-800 px-4 py-2.5">
          <div className="flex items-center space-x-2 space-x-reverse w-full">
            <span className="text-[11px] text-slate-400 shrink-0 font-medium">الخدمة:</span>
            <select
              value={activeProfileId}
              onChange={(e) => onSelectProfile(e.target.value)}
              className="bg-slate-900 text-xs font-bold text-emerald-400 focus:outline-none w-full py-1.5 px-2.5 rounded-xl border border-slate-800"
            >
              {profiles.map(p => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                  {p.service_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </header>
  );
};
