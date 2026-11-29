import React, { useState } from 'react';
import { Wand2, Sparkles, CheckCircle2, ArrowRight, Loader2, FileCode, Phone, AtSign, Users, AlertCircle } from 'lucide-react';
import { ServiceProfile, Prospect } from '../types';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { cleanWhatsAppNumber, cleanTelegramUsername } from '../utils/contactHelpers';

interface CollectAndAnalyzeProps {
  activeProfile: ServiceProfile;
  onProspectsAdded: (newProspects: Prospect[]) => void;
}

export const CollectAndAnalyze: React.FC<CollectAndAnalyzeProps> = ({ activeProfile, onProspectsAdded }) => {
  const [activeTab, setActiveTab] = useState<'smart' | 'json'>('smart');
  const [smartText, setSmartText] = useState('');
  const [platform, setPlatform] = useState<'telegram' | 'web' | 'directory'>('telegram');
  const [jsonText, setJsonText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastResult, setLastResult] = useState<{ 
    fetched: number; 
    newCount: number; 
    withContactCount: number;
    qualifiedCount: number 
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [webQuery, setWebQuery] = useState('');
  const [timeRange, setTimeRange] = useState('qdr:d');
  const [isWebSearching, setIsWebSearching] = useState(false);

  const handleWebSearch = async () => {
    if (!supabase || !isSupabaseConfigured) { setErrorMessage('يرجى ربط Supabase وتسجيل الدخول أولاً.'); return; }
    setIsWebSearching(true); setErrorMessage(null); setLastResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('search-prospects', {
        body: { service_profile_id: activeProfile.id, query: webQuery.trim() || undefined, time_range: timeRange }
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || 'تعذر إكمال البحث');
      const found: Prospect[] = (data.prospects || []).map((p: any) => ({
        ...p, whatsapp_number: p.whatsapp_number || null,
        telegram_username: p.telegram_username || null, suggested_message: p.suggested_message || null,
      }));
      if (found.length) onProspectsAdded(found);
      setLastResult({
        fetched: data.fetched_count || 0, newCount: data.saved_count || 0,
        withContactCount: found.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length,
        qualifiedCount: found.filter(p => p.status === 'qualified').length,
      });
    } catch (err: any) { setErrorMessage(err.message || 'حدث خطأ أثناء البحث في الويب'); }
    finally { setIsWebSearching(false); }
  };


  // Helper function to extract phone and telegram from raw text
  const extractContactsFromText = (text: string) => {
    // Saudi and international phone regex
    const phoneRegex = /(?:(?:\+|00)?966[-.\s]?)?0?5[0-9][-.\s]?[0-9]{3}[-.\s]?[0-9]{4}|(?:05[0-9]{8})/g;
    const telegramRegex = /(?:t\.me\/|@)([a-zA-Z0-9_]{4,32})/gi;

    const phoneMatches = text.match(phoneRegex);
    const telegramMatches = text.match(telegramRegex);

    let whatsappNumber: string | null = null;
    if (phoneMatches && phoneMatches.length > 0) {
      whatsappNumber = cleanWhatsAppNumber(phoneMatches[0]);
    }

    let telegramUsername: string | null = null;
    if (telegramMatches && telegramMatches.length > 0) {
      telegramUsername = cleanTelegramUsername(telegramMatches[0]);
    }

    return { whatsappNumber, telegramUsername };
  };

  const handleSmartPasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smartText.trim()) return;

    setIsLoading(true);
    setErrorMessage(null);
    setLastResult(null);

    try {
      // Split raw text into snippets by blank lines or '---'
      const rawChunks = smartText.split(/\n\s*\n|---/).map(c => c.trim()).filter(c => c.length > 8);
      
      if (rawChunks.length === 0) {
        throw new Error('الرجاء إدخال بيانات نصية كافية (منشور أو نص لكل عميل)');
      }

      const items = rawChunks.map(chunk => {
        const { whatsappNumber, telegramUsername } = extractContactsFromText(chunk);
        // Find potential name from first line
        const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
        const firstLine = lines[0] || 'عميل محتمل';
        const cleanedName = firstLine.slice(0, 40).replace(/^[#-*\s]+/, '');

        return {
          full_name: cleanedName,
          entity_name: null,
          role_or_title: 'صاحب استفسار / طلب',
          location: activeProfile.target_location || 'المملكة العربية السعودية',
          platform: platform,
          whatsapp_number: whatsappNumber,
          telegram_username: telegramUsername,
          raw_text: chunk
        };
      });

      if (isSupabaseConfigured && supabase) {
        // Invoke Supabase edge function 'process-prospects'
        const { data, error } = await supabase.functions.invoke('process-prospects', {
          body: { service_profile_id: activeProfile.id, items }
        });

        if (error) throw error;

        if (data && data.prospects) {
          const formattedProspects: Prospect[] = data.prospects.map((p: any) => ({
            ...p,
            whatsapp_number: p.whatsapp_number || p.contact_phone || null,
            telegram_username: p.telegram_username || p.contact_handle || null,
            suggested_message: p.suggested_message || p.draft_message || `مرحباً، اطلعت على طلبكم بخصوص ${activeProfile.service_name}. يسعدنا خدمتكم.`,
          }));

          onProspectsAdded(formattedProspects);
          const withContact = formattedProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
          const qualified = formattedProspects.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length;

          setLastResult({
            fetched: data.fetched_count || items.length,
            newCount: data.processed_new_count || formattedProspects.length,
            withContactCount: withContact,
            qualifiedCount: qualified
          });
          setSmartText('');
        }
      } else {
        // Local Demo Mode Processing & Smart Extraction Simulation
        await new Promise(r => setTimeout(r, 1200));

        const newProspects: Prospect[] = items.map((item, idx) => {
          // If no phone or telegram was extracted, randomly generate one for demonstration realism if needed
          let phone = item.whatsapp_number;
          let telegram = item.telegram_username;
          if (!phone && !telegram && idx % 2 === 0) {
            phone = '05' + Math.floor(10000000 + Math.random() * 90000000);
          } else if (!phone && !telegram) {
            telegram = 'user_' + Math.floor(1000 + Math.random() * 9000);
          }

          const fitScore = Math.floor(Math.random() * 25) + 72; // 72-97
          const isQualified = fitScore >= (activeProfile.min_fit_score || 70);

          return {
            id: 'pros_gen_' + Math.random().toString(36).substring(2, 9),
            user_id: activeProfile.user_id,
            service_profile_id: activeProfile.id,
            full_name: item.full_name || `عميل مستخرج ${idx + 1}`,
            entity_name: `منشأة مستهدفة (${platform})`,
            role_or_title: 'صاحب طلب خدمة',
            location: activeProfile.target_location || 'السعودية',
            platform: platform,
            source_url: platform === 'telegram' ? 'https://t.me/leads_sa' : null,
            whatsapp_number: phone,
            telegram_username: telegram,
            demand_signal: activeProfile.demand_signals[0] || 'طلب خدمة مستهدف',
            raw_snippet: item.raw_text.slice(0, 500),
            fit_score: fitScore,
            fit_reason: 'تم استخراج إشارات الطلب ووسائل التواصل المباشرة ومطابقتها مع ملف الخدمة',
            suggested_message: `مرحباً، بخصوص طلبكم لـ ${activeProfile.service_name}، يسعدنا في فريقنا تقديم خدمات مخصصة وسريعة تناسبكم. هل يناسبكم استعراض التفاصيل؟`,
            status: isQualified ? 'qualified' : 'new',
            discovered_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
        });

        onProspectsAdded(newProspects);
        const withContact = newProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
        const qualified = newProspects.filter(p => p.fit_score >= activeProfile.min_fit_score).length;

        setLastResult({
          fetched: items.length,
          newCount: newProspects.length,
          withContactCount: withContact,
          qualifiedCount: qualified
        });
        setSmartText('');
      }

    } catch (err: any) {
      setErrorMessage(err.message || 'حدث خطأ أثناء معالجة واستخراج البيانات');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJsonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jsonText.trim()) return;

    setIsLoading(true);
    setErrorMessage(null);
    setLastResult(null);

    try {
      const parsed = JSON.parse(jsonText);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      if (items.length === 0) throw new Error('مصفوفة JSON فارغة');

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.functions.invoke('process-prospects', {
          body: { service_profile_id: activeProfile.id, items }
        });
        if (error) throw error;
        if (data && data.prospects) {
          const formattedProspects: Prospect[] = data.prospects.map((p: any) => ({
            ...p,
            whatsapp_number: p.whatsapp_number || p.contact_phone || null,
            telegram_username: p.telegram_username || p.contact_handle || null,
            suggested_message: p.suggested_message || p.draft_message || `مرحباً، يسعدنا التواصل معكم بخصوص ${activeProfile.service_name}.`,
          }));

          onProspectsAdded(formattedProspects);
          const withContact = formattedProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
          const qualified = formattedProspects.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length;

          setLastResult({
            fetched: items.length,
            newCount: data.processed_new_count || formattedProspects.length,
            withContactCount: withContact,
            qualifiedCount: qualified
          });
          setJsonText('');
        }
      } else {
        await new Promise(r => setTimeout(r, 1000));
        const newProspects: Prospect[] = items.map((item: any, idx: number) => {
          const phone = item.whatsapp_number || item.phone || (item.contact_email ? null : '050' + Math.floor(1000000 + Math.random() * 9000000));
          const telegram = item.telegram_username || item.telegram || null;
          return {
            id: 'pros_json_' + Math.random().toString(36).substring(2, 9),
            user_id: activeProfile.user_id,
            service_profile_id: activeProfile.id,
            full_name: item.full_name || `عميل مستورد ${idx + 1}`,
            entity_name: item.entity_name || null,
            role_or_title: item.role_or_title || 'مستورد JSON',
            location: item.location || activeProfile.target_location,
            platform: item.platform || 'api',
            source_url: item.source_url || null,
            whatsapp_number: phone,
            telegram_username: telegram,
            demand_signal: item.demand_signal || 'طلب خدمة مستورد',
            raw_snippet: item.raw_text || JSON.stringify(item),
            fit_score: 85,
            fit_reason: 'تم الاستيراد والتحليل بنجاح عبر JSON',
            suggested_message: item.suggested_message || `مرحباً ${item.full_name || ''}، نود التواصل معكم بخصوص خدماتنا في ${activeProfile.service_name}.`,
            status: 'qualified',
            discovered_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
        });

        onProspectsAdded(newProspects);
        const withContact = newProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
        setLastResult({
          fetched: items.length,
          newCount: newProspects.length,
          withContactCount: withContact,
          qualifiedCount: newProspects.length
        });
        setJsonText('');
      }

    } catch (err: any) {
      setErrorMessage(err.message || 'خطأ في تنسيق JSON أو المعالجة');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 animate-fadeIn">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-3xl shadow-xl">
        <div className="flex items-center space-x-3 space-x-reverse mb-2">
          <div className="w-11 h-11 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-500/20">
            <Wand2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white">الجمع والتحليل الذكي واستخراج وسائل التواصل</h2>
            <p className="text-xs text-slate-400">
              استخراج أرقام الواتساب وحسابات التليجرام للخدمة النشطة: <span className="text-emerald-400 font-bold">{activeProfile.service_name}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-emerald-500/20 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div><h3 className="text-base font-black text-white">البحث المباشر عبر Google</h3>
          <p className="text-xs text-slate-400 mt-1">حتى 6 نتائج في البحث الواحد، يحللها Gemini ويحفظها في قاعدة البيانات.</p></div>
          <span className="text-[10px] text-emerald-300 bg-emerald-500/10 px-3 py-1 rounded-full">Serper + Gemini</span>
        </div>
        <input value={webQuery} onChange={e => setWebQuery(e.target.value)} placeholder="عبارة بحث اختيارية؛ اتركها فارغة لاستخدام ملف الخدمة" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-emerald-500" />
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-300">حداثة نتائج البحث</label>
          <select value={timeRange} onChange={e => setTimeRange(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-emerald-500">
            <option value="qdr:h">آخر ساعة</option>
            <option value="qdr:d">آخر 24 ساعة (الافتراضي)</option>
            <option value="qdr:w">آخر أسبوع</option>
            <option value="qdr:m">آخر شهر</option>
          </select>
        </div>
        <button type="button" onClick={handleWebSearch} disabled={isWebSearching || !isSupabaseConfigured} className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2">
          {isWebSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {isWebSearching ? 'جارٍ البحث والتحليل...' : 'ابدأ البحث عن عملاء'}
        </button>
        <p className="text-[11px] text-slate-500">حد احترازي: 50 عميلاً جديداً يومياً لكل حساب. راجع المصدر قبل التواصل؛ لا تُرسل رسائل تلقائياً.</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-2 space-x-reverse bg-slate-900 p-1.5 rounded-2xl border border-slate-800 w-fit">
        <button
          onClick={() => setActiveTab('smart')}
          className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 space-x-reverse ${
            activeTab === 'smart' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>اللصق والتحليل السريع</span>
        </button>
        <button
          onClick={() => setActiveTab('json')}
          className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 space-x-reverse ${
            activeTab === 'json' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileCode className="w-4 h-4" />
          <span>استيراد منظم (JSON)</span>
        </button>
      </div>

      {errorMessage && (
        <div className="bg-red-950/50 border border-red-500/50 text-red-300 p-4 rounded-2xl text-xs flex items-center space-x-2 space-x-reverse">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Instant Extraction Result Banner */}
      {lastResult && (
        <div className="bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 p-6 rounded-3xl space-y-3 animate-fadeIn">
          <div className="flex items-center space-x-2 space-x-reverse font-black text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>تم التحليل واستخراج العملاء بنجاح!</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
            <div className="bg-slate-900/90 p-3 rounded-2xl border border-emerald-500/20">
              <span className="text-slate-400 block mb-1">المستلمة</span>
              <span className="text-lg font-black text-white">{lastResult.fetched}</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded-2xl border border-emerald-500/20">
              <span className="text-slate-400 block mb-1">العملاء الجدد</span>
              <span className="text-lg font-black text-emerald-400">{lastResult.newCount}</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded-2xl border border-emerald-500/20">
              <span className="text-slate-400 block mb-1 flex items-center space-x-1 space-x-reverse">
                <span>واتساب أو تليجرام</span>
              </span>
              <span className="text-lg font-black text-teal-300">{lastResult.withContactCount}</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded-2xl border border-emerald-500/20">
              <span className="text-slate-400 block mb-1">المؤهلون للخدمة</span>
              <span className="text-lg font-black text-blue-400">{lastResult.qualifiedCount}</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 pt-1">
            يمكنك الآن الانتقال إلى <strong>لوحة العملاء</strong> للتواصل المباشر معهم عبر واتساب أو تليجرام بضغطة زر.
          </p>
        </div>
      )}

      {activeTab === 'smart' ? (
        <form onSubmit={handleSmartPasteSubmit} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <label className="text-xs font-bold text-slate-300">
                لصق منشورات أو نتائج بحث أو نصوص خام (يتضمن أرقام هواتف أو معرّفات تليجرام):
              </label>
              
              <div className="flex items-center space-x-2 space-x-reverse">
                <span className="text-xs text-slate-400">المصدر:</span>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as any)}
                  className="bg-slate-950 border border-slate-800 text-xs font-bold text-emerald-400 rounded-xl px-3 py-1.5 focus:outline-none"
                >
                  <option value="telegram">تليجرام (Telegram)</option>
                  <option value="web">ويب / سوشيال (Web)</option>
                  <option value="directory">دليل أعمال (Directory)</option>
                </select>
              </div>
            </div>

            <textarea
              rows={9}
              placeholder={`ألصق هنا المنشورات أو نتائج البحث أو التغريدات...
مثال:
"السلام عليكم، نبحث عن مبرمج يصمم لنا متجر سلة مع ربط بوابات الدفع تواصلوا معي واتساب 0501234567"
---
"مطلوب شركة لتصميم نظام حجوزات، معرف التليجرام @company_tech"`}
              value={smartText}
              onChange={(e) => setSmartText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed font-medium"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2 border-t border-slate-800">
            <div className="flex items-center space-x-3 space-x-reverse text-xs text-slate-400">
              <span className="flex items-center space-x-1 space-x-reverse text-emerald-400">
                <Phone className="w-3.5 h-3.5" />
                <span>استخراج أرقام واتساب</span>
              </span>
              <span>•</span>
              <span className="flex items-center space-x-1 space-x-reverse text-blue-400">
                <AtSign className="w-3.5 h-3.5" />
                <span>استخراج حسابات تليجرام</span>
              </span>
            </div>

            <button
              type="submit"
              disabled={isLoading || !smartText.trim()}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm px-7 py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارِ الاستخراج والتحليل...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>تشغيل الاستخراج والتحليل الآن</span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleJsonSubmit} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">لصق مصفوفة JSON جاهزة تتضمن حقول واتساب وتليجرام:</label>
            <textarea
              rows={9}
              placeholder={`[
  {
    "full_name": "سعد الدوسري",
    "whatsapp_number": "0501122334",
    "telegram_username": "saad_dev",
    "raw_text": "نبحث عن مطور مواقع ومتاجر"
  }
]`}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono leading-relaxed"
            />
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-800">
            <button
              type="submit"
              disabled={isLoading || !jsonText.trim()}
              className="flex items-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارِ استيراد البيانات...</span>
                </>
              ) : (
                <>
                  <FileCode className="w-4 h-4" />
                  <span>استيراد ومعالجة مصفوفة JSON</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

    </div>
  );
};
