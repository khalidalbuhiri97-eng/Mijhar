import React, { useState } from 'react';
import { 
  Search, Wand2, Sparkles, CheckCircle2, ArrowRight, Loader2, 
  FileCode, Phone, AtSign, Globe, AlertCircle, RefreshCw, Clock, Flame 
} from 'lucide-react';
import { ServiceProfile, Prospect } from '../types';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { cleanWhatsAppNumber, cleanTelegramUsername } from '../utils/contactHelpers';
import { isValidUUID, generateUUID } from '../utils/uuid';

interface CollectAndAnalyzeProps {
  activeProfile: ServiceProfile;
  onProspectsAdded: (newProspects: Prospect[]) => void;
}

export type TimeRangeOption = 'qdr:h' | 'qdr:d' | 'qdr:w' | 'qdr:m';

export const TIME_RANGE_OPTIONS: { id: TimeRangeOption; label: string; badgeText: string }[] = [
  { id: 'qdr:h', label: 'آخر ساعة', badgeText: 'آخر ساعة • فوري وطازج' },
  { id: 'qdr:d', label: 'آخر 24 ساعة (افتراضي)', badgeText: 'آخر 24 ساعة • نتائج طازجة ونشطة' },
  { id: 'qdr:w', label: 'آخر أسبوع', badgeText: 'آخر أسبوع' },
  { id: 'qdr:m', label: 'آخر شهر', badgeText: 'آخر شهر' },
];

export const CollectAndAnalyze: React.FC<CollectAndAnalyzeProps> = ({ 
  activeProfile, 
  onProspectsAdded 
}) => {
  const [activeMode, setActiveMode] = useState<'liveSearch' | 'pasteText' | 'json'>('liveSearch');
  
  // Live Search state with 24 hours restriction as default (qdr:d)
  const [searchQuery, setSearchQuery] = useState(
    activeProfile.demand_signals?.[0] || activeProfile.service_name || ''
  );
  const [timeRange, setTimeRange] = useState<TimeRangeOption>('qdr:d');
  const [searchLimit, setSearchLimit] = useState<number>(10);
  
  // Paste text state
  const [smartText, setSmartText] = useState('');
  const [platform, setPlatform] = useState<'telegram' | 'web' | 'directory'>('telegram');
  
  // JSON state
  const [jsonText, setJsonText] = useState('');

  // Execution state
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  const [lastResult, setLastResult] = useState<{ 
    fetched: number; 
    newCount: number; 
    withContactCount: number;
    qualifiedCount: number;
    appliedTimeRange?: string;
    message?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Helper function to extract phone and telegram from raw text
  const extractContactsFromText = (text: string) => {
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

  const getTimeRangeLabel = (range: TimeRangeOption) => {
    const found = TIME_RANGE_OPTIONS.find(o => o.id === range);
    return found ? found.label : 'آخر 24 ساعة';
  };

  const getTimeRangeBadge = (range: TimeRangeOption) => {
    const found = TIME_RANGE_OPTIONS.find(o => o.id === range);
    return found ? found.badgeText : 'آخر 24 ساعة • نتائج طازجة ونشطة';
  };

  /**
   * 1. Live Search & Analyze using 'search-prospects' (Serper + Gemini)
   * Sends { service_profile_id, query, time_range, limit }
   */
  const handleLiveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage('يجب ربط Supabase أولاً لتشغيل دالة البحث والتحليل السحابية.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setLastResult(null);
    setLoadingStep(`جارِ إرسال طلب البحث المقيد بـ (${getTimeRangeLabel(timeRange)}) إلى دالة search-prospects...`);

    try {
      // 1. Invoke Supabase Edge Function 'search-prospects' with time_range
      const { data, error } = await supabase.functions.invoke('search-prospects', {
        body: { 
          service_profile_id: activeProfile.id,
          query: searchQuery.trim(),
          time_range: timeRange, // e.g. "qdr:d"
          limit: searchLimit
        }
      });

      if (error) {
        throw new Error(error.message || 'حدث خطأ أثناء استدعاء دالة search-prospects');
      }

      if (data && (data.prospects || Array.isArray(data))) {
        const rawList = Array.isArray(data) ? data : data.prospects;
        const formatted: Prospect[] = rawList.map((p: any) => ({
          id: (p.id && isValidUUID(p.id)) ? p.id : generateUUID(),
          user_id: isValidUUID(p.user_id) ? p.user_id : (isValidUUID(activeProfile.user_id) ? activeProfile.user_id : ''),
          service_profile_id: activeProfile.id,
          full_name: p.full_name || 'عميل مستخرج',
          entity_name: p.entity_name || null,
          role_or_title: p.role_or_title || null,
          location: p.location || activeProfile.target_location,
          platform: p.platform || 'web',
          source_url: p.source_url || null,
          whatsapp_number: p.whatsapp_number ? cleanWhatsAppNumber(p.whatsapp_number) : null,
          telegram_username: p.telegram_username ? cleanTelegramUsername(p.telegram_username) : null,
          demand_signal: p.demand_signal || searchQuery,
          raw_snippet: p.raw_snippet || p.raw_text || '',
          fit_score: (Number.isFinite(Number(p.fit_score)) ? Number(p.fit_score) : 0),
          fit_reason: p.fit_reason || `مطابق للبحث المنشور خلال ${getTimeRangeLabel(timeRange)}`,
          suggested_message: p.suggested_message || p.draft_message || `مرحباً، اطلعت على طلبكم الحديث بخصوص ${activeProfile.service_name}. يسعدنا خدمتكم.`,
          status: p.status || ((Number(p.fit_score) >= (activeProfile.min_fit_score || 70)) ? 'qualified' : 'new'),
          discovered_at: p.discovered_at || new Date().toISOString(),
          updated_at: p.updated_at || new Date().toISOString(),
        }));

        onProspectsAdded(formatted);
        const withContact = formatted.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
        const qualified = formatted.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length;

        setLastResult({
          fetched: data.fetched_count || formatted.length,
          newCount: data.saved_count ?? data.inserted_count ?? data.processed_new_count ?? formatted.length,
          withContactCount: withContact,
          qualifiedCount: qualified,
          appliedTimeRange: getTimeRangeLabel(timeRange),
          message: data.message || `تم استخراج وحفظ نتائج ${getTimeRangeLabel(timeRange)} في Supabase بنجاح.`
        });
      } else {
        setErrorMessage(`لم يتم العثور على نتائج جديدة خلال (${getTimeRangeLabel(timeRange)}). جرب توسيع الإطار الزمني أو تعديل كلمات البحث.`);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'فشل تشغيل دالة search-prospects');
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  };

  /**
   * 2. Manual Paste & Extract using 'process-prospects' or direct Supabase Insert
   */
  const handleSmartPasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smartText.trim()) return;

    if (!isSupabaseConfigured || !supabase) {
      setErrorMessage('يجب ربط Supabase أولاً لحفظ السجلات في قاعدة البيانات.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setLastResult(null);
    setLoadingStep('جارِ استخراج أرقام الواتساب والتليجرام ومطابقة ملاءمة الخدمة...');

    try {
      const rawChunks = smartText.split(/\n\s*\n|---/).map(c => c.trim()).filter(c => c.length > 5);
      
      if (rawChunks.length === 0) {
        throw new Error('الرجاء إدخال نص أو منشور واحد على الأقل');
      }

      const items = rawChunks.map(chunk => {
        const { whatsappNumber, telegramUsername } = extractContactsFromText(chunk);
        const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
        const firstLine = lines[0] || 'عميل مستخرج';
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

      // Try invoking 'process-prospects' or 'search-prospects'
      let edgeSuccess = false;
      try {
        const { data, error } = await supabase.functions.invoke('process-prospects', {
          body: { service_profile_id: activeProfile.id, items }
        });

        if (!error && data && data.prospects) {
          edgeSuccess = true;
          const formatted: Prospect[] = data.prospects.map((p: any) => ({
            ...p,
            id: (p.id && isValidUUID(p.id)) ? p.id : generateUUID(),
            user_id: isValidUUID(p.user_id) ? p.user_id : (isValidUUID(activeProfile.user_id) ? activeProfile.user_id : ''),
            whatsapp_number: p.whatsapp_number ? cleanWhatsAppNumber(p.whatsapp_number) : null,
            telegram_username: p.telegram_username ? cleanTelegramUsername(p.telegram_username) : null,
            suggested_message: p.suggested_message || p.draft_message || `مرحباً، يسعدنا التواصل معكم بخصوص ${activeProfile.service_name}.`,
          }));

          onProspectsAdded(formatted);
          const withContact = formatted.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
          const qualified = formatted.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length;

          setLastResult({
            fetched: data.fetched_count || items.length,
            newCount: data.processed_new_count || formatted.length,
            withContactCount: withContact,
            qualifiedCount: qualified
          });
          setSmartText('');
        }
      } catch (e) {
        edgeSuccess = false;
      }

      // If Edge function is not deployed yet, insert directly into Supabase 'prospects' table
      if (!edgeSuccess) {
        const rowsToInsert = items.map(item => {
          const fitScore = 80;
          const row: Record<string, any> = {
            service_profile_id: activeProfile.id,
            full_name: item.full_name,
            entity_name: null,
            role_or_title: item.role_or_title,
            location: item.location,
            platform: item.platform,
            source_url: null,
            whatsapp_number: item.whatsapp_number,
            telegram_username: item.telegram_username,
            demand_signal: activeProfile.demand_signals?.[0] || 'طلب خدمة',
            raw_snippet: item.raw_text,
            fit_score: fitScore,
            fit_reason: 'تم الاستخراج المباشر من النص وحفظه في Supabase',
            suggested_message: `مرحباً، اطلعت على استفساركم بخصوص ${activeProfile.service_name}. يسعدنا خدمتكم.`,
            status: fitScore >= (activeProfile.min_fit_score || 70) ? 'qualified' : 'new',
            discovered_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          if (isValidUUID(activeProfile.user_id)) {
            row.user_id = activeProfile.user_id;
          }
          return row;
        });

        const { data: insertedData, error: insertError } = await supabase
          .from('prospects')
          .insert(rowsToInsert)
          .select();

        if (insertError) {
          throw insertError;
        }

        if (insertedData) {
          onProspectsAdded(insertedData as Prospect[]);
          const withContact = insertedData.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
          const qualified = insertedData.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length;

          setLastResult({
            fetched: items.length,
            newCount: insertedData.length,
            withContactCount: withContact,
            qualifiedCount: qualified,
            message: 'تم حفظ العملاء المستخرجين في جدول prospects في Supabase بنجاح.'
          });
          setSmartText('');
        }
      }

    } catch (err: any) {
      setErrorMessage(err.message || 'حدث خطأ أثناء معالجة البيانات وحفظها في Supabase');
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  };

  /**
   * 3. Structured JSON Import
   */
  const handleJsonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jsonText.trim() || !supabase) return;

    setIsLoading(true);
    setErrorMessage(null);
    setLastResult(null);

    try {
      const parsed = JSON.parse(jsonText);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      const rowsToInsert = items.map((item: any) => {
        const row: Record<string, any> = {
          service_profile_id: activeProfile.id,
          full_name: item.full_name || 'عميل مستورد',
          entity_name: item.entity_name || null,
          role_or_title: item.role_or_title || null,
          location: item.location || activeProfile.target_location,
          platform: item.platform || 'api',
          source_url: item.source_url || null,
          whatsapp_number: item.whatsapp_number ? cleanWhatsAppNumber(item.whatsapp_number) : null,
          telegram_username: item.telegram_username ? cleanTelegramUsername(item.telegram_username) : null,
          demand_signal: item.demand_signal || 'استيراد JSON',
          raw_snippet: item.raw_text || JSON.stringify(item),
          fit_score: Number(item.fit_score) || 80,
          fit_reason: item.fit_reason || 'استيراد مباشر عبر JSON',
          suggested_message: item.suggested_message || `مرحباً، نود التواصل معكم بخصوص خدماتنا في ${activeProfile.service_name}.`,
          status: (Number(item.fit_score) || 80) >= (activeProfile.min_fit_score || 70) ? 'qualified' : 'new',
          discovered_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        if (item.id && isValidUUID(item.id)) {
          row.id = item.id;
        }
        if (isValidUUID(item.user_id)) {
          row.user_id = item.user_id;
        } else if (isValidUUID(activeProfile.user_id)) {
          row.user_id = activeProfile.user_id;
        }
        return row;
      });

      const { data: insertedData, error } = await supabase
        .from('prospects')
        .insert(rowsToInsert)
        .select();

      if (error) throw error;

      if (insertedData) {
        onProspectsAdded(insertedData as Prospect[]);
        const withContact = insertedData.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length;
        setLastResult({
          fetched: items.length,
          newCount: insertedData.length,
          withContactCount: withContact,
          qualifiedCount: insertedData.length
        });
        setJsonText('');
      }

    } catch (err: any) {
      setErrorMessage(err.message || 'خطأ في تنسيق JSON أو الحفظ في Supabase');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 animate-fadeIn">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-3xl shadow-xl">
        <div className="flex items-center space-x-3 space-x-reverse mb-2">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-500/20 shadow-md">
            <Wand2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              مركز البحث والتحليل واستخراج وسائل التواصل
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              استخراج أحدث المنشورات والطلبات مقيّدة بـ <strong className="text-emerald-400">آخر 24 ساعة (qdr:d)</strong> عبر <code className="text-emerald-400 font-mono">search-prospects</code>
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-slate-300">
            الخدمة المستهدفة: <strong className="text-emerald-400">{activeProfile.service_name}</strong>
          </div>
          <div className="text-slate-400">
            السوق: <span className="text-slate-200">{activeProfile.target_location}</span>
          </div>
        </div>
      </div>

      {/* Mode Navigation Tabs */}
      <div className="flex items-center space-x-2 space-x-reverse bg-slate-900 p-1.5 rounded-2xl border border-slate-800 w-fit overflow-x-auto max-w-full">
        <button
          onClick={() => setActiveMode('liveSearch')}
          className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 space-x-reverse whitespace-nowrap ${
            activeMode === 'liveSearch' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>البحث الحي بالذكاء الاصطناعي (search-prospects)</span>
        </button>

        <button
          onClick={() => setActiveMode('pasteText')}
          className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 space-x-reverse whitespace-nowrap ${
            activeMode === 'pasteText' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>لصق وتحليل المنشورات</span>
        </button>

        <button
          onClick={() => setActiveMode('json')}
          className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 space-x-reverse whitespace-nowrap ${
            activeMode === 'json' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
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

      {/* Result Summary Banner */}
      {lastResult && (
        <div className="bg-emerald-950/40 border border-emerald-500/50 text-emerald-300 p-6 rounded-3xl space-y-3 animate-fadeIn">
          <div className="flex items-center space-x-2 space-x-reverse font-black text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>تم اكتمال العملية بنجاح وحفظ النتائج في Supabase!</span>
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
              <span className="text-slate-400 block mb-1">واتساب أو تليجرام</span>
              <span className="text-lg font-black text-teal-300">{lastResult.withContactCount}</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded-2xl border border-emerald-500/20">
              <span className="text-slate-400 block mb-1">المؤهلون للخدمة</span>
              <span className="text-lg font-black text-blue-400">{lastResult.qualifiedCount}</span>
            </div>
          </div>

          {lastResult.appliedTimeRange && (
            <div className="text-[11px] text-emerald-200/90 flex items-center space-x-1.5 space-x-reverse font-medium">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span>نطاق البحث المطبق: {lastResult.appliedTimeRange}</span>
            </div>
          )}

          {lastResult.message && (
            <p className="text-[11px] text-slate-300 pt-1 font-medium">
              {lastResult.message}
            </p>
          )}
        </div>
      )}

      {/* Mode 1: Live Search & Analyze via search-prospects with default 24h constraint */}
      {activeMode === 'liveSearch' && (
        <form onSubmit={handleLiveSearch} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          
          {/* Query Input */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-2">
              استعلام البحث وإشارات الطلب (Search Query):
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-4 top-3.5" />
              <input
                type="text"
                required
                placeholder="مثال: أبحث عن مطور مواقع الرياض، مطلوب محاسب قانوني جدة..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pr-11 pl-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500 font-medium"
              />
            </div>
          </div>

          {/* Time Range Selector & Controls */}
          <div className="bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-800/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2 space-x-reverse">
                <Clock className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-slate-200">الإطار الزمني للبحث (Time Range):</span>
              </div>
              <span className="text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 rounded-full font-bold flex items-center space-x-1 space-x-reverse w-fit">
                <Flame className="w-3.5 h-3.5 text-emerald-400" />
                <span>الافتراضي: آخر 24 ساعة (qdr:d)</span>
              </span>
            </div>

            {/* Flexible Time Range Picker (Mobile-First Pill Buttons) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {TIME_RANGE_OPTIONS.map(opt => {
                const isSelected = timeRange === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimeRange(opt.id)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 space-x-reverse ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 ring-1 ring-emerald-400/40'
                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preset Queries from Active Profile */}
          {activeProfile.demand_signals && activeProfile.demand_signals.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] text-slate-400 font-bold">إشارات سريعة من ملف الخدمة الحالي:</span>
              <div className="flex flex-wrap gap-1.5">
                {activeProfile.demand_signals.map((sig, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSearchQuery(sig)}
                    className="bg-slate-950 text-emerald-300 hover:bg-emerald-950/60 text-xs px-3 py-1.5 rounded-xl border border-slate-800 transition"
                  >
                    {sig}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Execution Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-4 border-t border-slate-800">
            
            {/* Limit and Active Filter Pill Badge */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-400">
              
              <div className="flex items-center space-x-1.5 space-x-reverse bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[11px]">النتائج:</span>
                <select
                  value={searchLimit}
                  onChange={(e) => setSearchLimit(Number(e.target.value))}
                  className="bg-transparent text-xs font-bold text-emerald-400 focus:outline-none cursor-pointer"
                >
                  <option value={5} className="bg-slate-900">5 عملاء</option>
                  <option value={10} className="bg-slate-900">10 عملاء</option>
                  <option value={15} className="bg-slate-900">15 عميل</option>
                </select>
              </div>

              {/* Dynamic Badge showing time constraint status */}
              <div className="flex items-center space-x-1.5 space-x-reverse bg-emerald-950/50 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm">
                <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0 animate-pulse" />
                <span>{getTimeRangeBadge(timeRange)}</span>
              </div>

            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || !searchQuery.trim()}
              className="flex items-center justify-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm px-8 py-3.5 rounded-2xl shadow-xl shadow-emerald-600/30 transition disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{loadingStep || 'جارِ البحث والتحليل بالذكاء الاصطناعي...'}</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>بحث وتحليل ({getTimeRangeLabel(timeRange)})</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Mode 2: Paste Posts / Raw Text */}
      {activeMode === 'pasteText' && (
        <form onSubmit={handleSmartPasteSubmit} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <label className="text-xs font-bold text-slate-300">
                لصق منشورات أو نتائج بحث أو رسائل تليجرام خام:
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
              placeholder={`ألصق هنا المنشورات أو المحادثات...
افصل بين كل عميل أو منشور بسطر فارغ أو استخدم (---)...
سيتم استخراج أرقام الواتساب وحسابات التليجرام وحفظها فوراً في جدول prospects في Supabase.`}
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
                <span>استخراج تليجرام</span>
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
                  <span>{loadingStep || 'جارِ الاستخراج والحفظ...'}</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>استخراج وحفظ في Supabase</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Mode 3: JSON Import */}
      {activeMode === 'json' && (
        <form onSubmit={handleJsonSubmit} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">لصق مصفوفة JSON جاهزة:</label>
            <textarea
              rows={9}
              placeholder={`[
  {
    "full_name": "اسم العميل",
    "whatsapp_number": "050XXXXXXX",
    "telegram_username": "username",
    "raw_text": "نص الطلب أو المنشور"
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
                  <span>جارِ استيراد البيانات إلى Supabase...</span>
                </>
              ) : (
                <>
                  <FileCode className="w-4 h-4" />
                  <span>إدراج في جدول prospects</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

    </div>
  );
};
