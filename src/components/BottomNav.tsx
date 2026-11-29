import React from 'react';
import { Users, Wand2, Briefcase } from 'lucide-react';

export type ActiveTab = 'pipeline' | 'collect' | 'profiles';

interface BottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  qualifiedCount: number;
  withContactCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ 
  activeTab, 
  setActiveTab, 
  qualifiedCount,
  withContactCount
}) => {
  return (
    <>
      {/* Desktop Tabs Header Sub-bar */}
      <div className="hidden md:block bg-slate-900/80 border-b border-slate-800 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-2 space-x-reverse py-3">
            <button
              onClick={() => setActiveTab('pipeline')}
              className={`flex items-center space-x-2 space-x-reverse px-5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'pipeline'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>العملاء والتواصل المباشر</span>
              {withContactCount > 0 && (
                <span className="bg-white/20 text-white text-[10px] px-2 py-0.5 rounded-full font-black">
                  {withContactCount} متاح
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('collect')}
              className={`flex items-center space-x-2 space-x-reverse px-5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'collect'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Wand2 className="w-4 h-4" />
              <span>الجمع والتحليل الذكي</span>
            </button>

            <button
              onClick={() => setActiveTab('profiles')}
              className={`flex items-center space-x-2 space-x-reverse px-5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'profiles'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              <span>ملفات الخدمات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (Mobile-First) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-slate-800 px-3 py-2 flex items-center justify-around shadow-2xl backdrop-blur-xl">
        <button
          onClick={() => setActiveTab('pipeline')}
          className={`flex flex-col items-center space-y-1 py-1.5 px-3 rounded-xl transition ${
            activeTab === 'pipeline' ? 'text-emerald-400 font-black' : 'text-slate-400 font-medium'
          }`}
        >
          <div className="relative">
            <Users className="w-5 h-5" />
            {withContactCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-emerald-500 text-slate-950 text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                {withContactCount}
              </span>
            )}
          </div>
          <span className="text-[10px]">العملاء والتواصل</span>
        </button>

        <button
          onClick={() => setActiveTab('collect')}
          className={`flex flex-col items-center space-y-1 py-1.5 px-3 rounded-xl transition ${
            activeTab === 'collect' ? 'text-emerald-400 font-black' : 'text-slate-400 font-medium'
          }`}
        >
          <Wand2 className="w-5 h-5" />
          <span className="text-[10px]">الجمع والتحليل</span>
        </button>

        <button
          onClick={() => setActiveTab('profiles')}
          className={`flex flex-col items-center space-y-1 py-1.5 px-3 rounded-xl transition ${
            activeTab === 'profiles' ? 'text-emerald-400 font-black' : 'text-slate-400 font-medium'
          }`}
        >
          <Briefcase className="w-5 h-5" />
          <span className="text-[10px]">ملفات الخدمات</span>
        </button>
      </div>
    </>
  );
};
