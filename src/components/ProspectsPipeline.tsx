import React, { useState } from 'react';
import { 
  Search, Users, MessageCircle, Send, ExternalLink, Edit3, Copy, Check, 
  Filter, Sparkles, Phone, AtSign, CheckCircle2, UserCheck, MessageSquare, 
  X, AlertCircle, Trash2, Wand2
} from 'lucide-react';
import { Prospect, ProspectStatus, ServiceProfile } from '../types';
import { getWhatsAppUrl, getTelegramUrl, cleanWhatsAppNumber, cleanTelegramUsername } from '../utils/contactHelpers';
import { cleanupDemoRecords } from '../services/supabaseClient';

interface ProspectsPipelineProps {
  activeProfile: ServiceProfile;
  prospects: Prospect[];
  onUpdateProspect: (updated: Prospect) => void;
  onGoToCollect: () => void;
  onRefreshData: () => void;
}

export const ProspectsPipeline: React.FC<ProspectsPipelineProps> = ({
  activeProfile,
  prospects,
  onUpdateProspect,
  onGoToCollect,
  onRefreshData
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [onlyWithContact, setOnlyWithContact] = useState<boolean>(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState('');
  
  // Modals and Toasts
  const [editingContactProspect, setEditingContactProspect] = useState<Prospect | null>(null);
  const [editWhatsApp, setEditWhatsApp] = useState('');
  const [editTelegram, setEditTelegram] = useState('');
  
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isCleaning, setIsCleaning] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Filter prospects for active profile
  const profileProspects = prospects.filter(p => p.service_profile_id === activeProfile.id);

  const stats = {
    total: profileProspects.length,
    qualified: profileProspects.filter(p => p.fit_score >= (activeProfile.min_fit_score || 70)).length,
    withContact: profileProspects.filter(p => Boolean(p.whatsapp_number || p.telegram_username)).length,
    contacted: profileProspects.filter(p => p.status === 'contacted').length,
    repliedOrConverted: profileProspects.filter(p => p.status === 'replied' || p.status === 'approved').length,
  };

  const filteredProspects = profileProspects.filter(p => {
    const hasContact = Boolean(p.whatsapp_number || p.telegram_username);
    if (onlyWithContact && !hasContact) return false;

    const query = searchTerm.toLowerCase().trim();
    const matchesSearch = !query || 
      p.full_name.toLowerCase().includes(query) ||
      (p.entity_name && p.entity_name.toLowerCase().includes(query)) ||
      (p.location && p.location.toLowerCase().includes(query)) ||
      (p.whatsapp_number && p.whatsapp_number.includes(query)) ||
      (p.telegram_username && p.telegram_username.toLowerCase().includes(query)) ||
      (p.demand_signal && p.demand_signal.toLowerCase().includes(query));

    if (statusFilter === 'all') return matchesSearch;
    return matchesSearch && p.status === statusFilter;
  });

  const handleCopyMessage = (text: string | null) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    showToast('تم نسخ الرسالة المقترحة إلى الحافظة بنجاح');
  };

  const handleSaveMessage = (p: Prospect) => {
    onUpdateProspect({ 
      ...p, 
      suggested_message: editingMessageText, 
      updated_at: new Date().toISOString() 
    });
    setEditingMessageId(null);
    showToast('تم حفظ الرسالة المقترحة في Supabase');
  };

  const handleStatusChange = (p: Prospect, status: ProspectStatus) => {
    onUpdateProspect({ ...p, status, updated_at: new Date().toISOString() });
    showToast(`تم تحديث حالة العميل إلى: ${getStatusLabel(status).label}`);
  };

  const handleSaveContact = () => {
    if (!editingContactProspect) return;
    onUpdateProspect({
      ...editingContactProspect,
      whatsapp_number: editWhatsApp.trim() ? cleanWhatsAppNumber(editWhatsApp) : null,
      telegram_username: editTelegram.trim() ? cleanTelegramUsername(editTelegram) : null,
      updated_at: new Date().toISOString()
    });
    setEditingContactProspect(null);
    showToast('تم حفظ بيانات التواصل في Supabase');
  };

  const handleOpenWhatsApp = (p: Prospect) => {
    const url = getWhatsAppUrl(p.whatsapp_number, p.suggested_message);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      if (p.status === 'new' || p.status === 'qualified') {
        handleStatusChange(p, 'contacted');
      }
    }
  };

  const handleOpenTelegram = (p: Prospect) => {
    const url = getTelegramUrl(p.telegram_username);
    if (url) {
      if (p.suggested_message) {
        navigator.clipboard.writeText(p.suggested_message);
        showToast('تم نسخ الرسالة المقترحة! جارِ فتح تليجرام...');
      }
      setTimeout(() => {
        window.open(url, '_blank', 'noopener,noreferrer');
        if (p.status === 'new' || p.status === 'qualified') {
          handleStatusChange(p, 'contacted');
        }
      }, 400);
    }
  };

  const handleQuickCleanupDemo = async () => {
    if (!confirm('هل تريد حذف أي سجلات تجريبية أو وهمية من قاعدة البيانات؟')) return;
    setIsCleaning(true);
    try {
      const res = await cleanupDemoRecords(activeProfile.id);
      showToast(`تم تنظيف ${res.deletedProspects} سجل تجريبي من Supabase بنجاح`);
      onRefreshData();
    } catch (err: any) {
      showToast('خطأ أثناء حذف السجلات التجريبية: ' + err.message);
    } finally {
      setIsCleaning(false);
    }
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 80) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    if (score >= 70) return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
    return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
  };

  const getStatusLabel = (status: ProspectStatus) => {
    switch (status) {
      case 'new': return { label: 'جديد', color: 'bg-slate-800 text-slate-300' };
      case 'qualified': return { label: 'مؤهل', color: 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40' };
      case 'contacted': return { label: 'تم التواصل', color: 'bg-blue-950/70 text-blue-300 border border-blue-500/40' };
      case 'replied': return { label: 'ردّ على الرسالة', color: 'bg-purple-950/70 text-purple-300 border border-purple-500/40' };
      case 'approved': return { label: 'معتمد للتواصل', color: 'bg-emerald-600 text-white shadow-sm' };
      case 'rejected': return { label: 'مرفوض', color: 'bg-slate-900 text-slate-500' };
      case 'do_not_contact': return { label: 'عدم التواصل', color: 'bg-red-950 text-red-300' };
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 animate-fadeIn">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-emerald-300 border border-emerald-500/50 px-5 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 space-x-reverse text-xs font-bold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Quick Stats for Active Profile */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-md">
          <div className="text-[11px] text-slate-400 font-bold mb-1">إجمالي المستخرجين الحقيقيين</div>
          <div className="text-2xl font-black text-white">{stats.total}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-md">
          <div className="text-[11px] text-slate-400 font-bold mb-1">العملاء المؤهلون</div>
          <div className="text-2xl font-black text-emerald-400">{stats.qualified}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-md col-span-2 sm:col-span-1">
          <div className="text-[11px] text-slate-400 font-bold mb-1">متاح واتساب أو تليجرام</div>
          <div className="text-2xl font-black text-teal-300">{stats.withContact}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-md">
          <div className="text-[11px] text-slate-400 font-bold mb-1">تم التواصل</div>
          <div className="text-2xl font-black text-blue-400">{stats.contacted}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-md">
          <div className="text-[11px] text-slate-400 font-bold mb-1">الردود والتحويل</div>
          <div className="text-2xl font-black text-purple-400">{stats.repliedOrConverted}</div>
        </div>
      </div>

      {/* Search & Fast Contact Filters */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Search input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
          <input
            type="text"
            placeholder="بحث بالاسم، المنشأة، الهاتف، أو المعرّف..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-10 pl-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          
          {/* Quick Toggle: Only with WhatsApp or Telegram */}
          <button
            onClick={() => setOnlyWithContact(!onlyWithContact)}
            className={`flex items-center space-x-2 space-x-reverse px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              onlyWithContact
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/50 shadow-sm'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${onlyWithContact ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
            <span>لديهم واتساب أو تليجرام فقط</span>
            <span className="bg-slate-900 px-1.5 py-0.5 rounded text-[10px] text-slate-300">
              {stats.withContact}
            </span>
          </button>

          {/* Status Filter Tabs */}
          <div className="flex items-center space-x-1 space-x-reverse overflow-x-auto max-w-full">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'qualified', label: 'مؤهل' },
              { id: 'contacted', label: 'تم التواصل' },
              { id: 'replied', label: 'ردّ' },
              { id: 'approved', label: 'معتمد' },
              { id: 'rejected', label: 'مرفوض' },
              { id: 'do_not_contact', label: 'عدم التواصل' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Cleanup demo records button */}
          <button
            onClick={handleQuickCleanupDemo}
            disabled={isCleaning}
            title="حذف أي سجلات تجريبية أو وهمية من Supabase"
            className="p-2 rounded-xl bg-slate-950 hover:bg-red-950/60 text-slate-400 hover:text-red-300 border border-slate-800 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>

        </div>
      </div>

      {/* Prospects Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredProspects.length === 0 ? (
          <div className="col-span-full bg-slate-900 border border-slate-800 rounded-3xl p-10 sm:p-14 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-800/80 text-slate-500 rounded-3xl mx-auto flex items-center justify-center border border-slate-700/60">
              <Users className="w-8 h-8" />
            </div>
            
            <div className="space-y-1">
              <h3 className="text-lg font-black text-white">لا توجد سجلات في قاعدة البيانات حالياً</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                لم يتم استخراج عملاء لخدمة «{activeProfile.service_name}» بعد. ابدأ البحث والتحليل بالذكاء الاصطناعي أو ألصق منشوراتك لاستخراج أرقام الواتساب والتليجرام الحقيقية.
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={onGoToCollect}
                className="inline-flex items-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-2xl shadow-xl shadow-emerald-600/30 transition"
              >
                <Wand2 className="w-4 h-4" />
                <span>بدء البحث والتحليل بالذكاء الاصطناعي</span>
              </button>
            </div>
          </div>
        ) : (
          filteredProspects.map(p => {
            const statusInfo = getStatusLabel(p.status);
            const cleanPhone = cleanWhatsAppNumber(p.whatsapp_number);
            const cleanUser = cleanTelegramUsername(p.telegram_username);
            const hasWhatsApp = Boolean(cleanPhone);
            const hasTelegram = Boolean(cleanUser);

            return (
              <div 
                key={p.id} 
                className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between space-y-4 hover:border-slate-700 transition"
              >
                
                {/* Header Info */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="flex items-center space-x-2 space-x-reverse flex-wrap gap-y-1">
                        <h3 className="text-base font-black text-white">{p.full_name}</h3>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${getScoreBadgeColor(p.fit_score)}`}>
                          ملاءمة {p.fit_score}%
                        </span>
                        <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full font-medium">
                          {p.platform === 'telegram' ? 'تليجرام' : p.platform === 'directory' ? 'دليل أعمال' : 'ويب'}
                        </span>
                      </div>
                      
                      <div className="text-xs text-slate-400 mt-1 font-medium">
                        {p.entity_name ? <strong className="text-slate-200">{p.entity_name} — </strong> : ''}
                        <span>{p.role_or_title || 'صاحب نشاط / عميل'}</span>
                        {p.location ? <span className="text-slate-400"> • {p.location}</span> : ''}
                      </div>
                    </div>

                    <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold shrink-0 ${statusInfo.color}`}>
                      {statusInfo.label}
                    </span>
                  </div>

                  {/* Extracted Contact Details Badges */}
                  <div className="flex flex-wrap items-center gap-2 my-3 pt-1">
                    {hasWhatsApp ? (
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-emerald-950/40 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded-xl text-xs font-mono font-bold">
                        <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span dir="ltr">{p.whatsapp_number}</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500 bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-800">
                        لا يوجد واتساب
                      </span>
                    )}

                    {hasTelegram ? (
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-blue-950/40 text-blue-300 border border-blue-500/30 px-2.5 py-1 rounded-xl text-xs font-mono font-bold">
                        <AtSign className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span dir="ltr">@{cleanUser}</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500 bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-800">
                        لا يوجد تليجرام
                      </span>
                    )}

                    <button
                      onClick={() => {
                        setEditingContactProspect(p);
                        setEditWhatsApp(p.whatsapp_number || '');
                        setEditTelegram(p.telegram_username || '');
                      }}
                      className="text-[11px] text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700/60 font-medium transition"
                    >
                      تعديل الوسائل
                    </button>
                  </div>

                  {/* Demand Signal & Fit Reason */}
                  <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-2 mt-2">
                    <div className="text-xs">
                      <span className="font-bold text-emerald-400">إشارة الحاجة: </span>
                      <span className="text-slate-300">{p.demand_signal || p.raw_snippet}</span>
                    </div>
                    {p.fit_reason && (
                      <div className="text-[11px] text-slate-400 border-t border-slate-900 pt-2">
                        <span className="font-bold text-slate-300">سبب التقييم: </span>
                        {p.fit_reason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Suggested Message Box */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300 flex items-center space-x-1.5 space-x-reverse">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span>الرسالة المقترحة (WhatsApp & Telegram):</span>
                    </span>
                    <div className="flex items-center space-x-2 space-x-reverse">
                      <button
                        onClick={() => handleCopyMessage(p.suggested_message)}
                        className="text-slate-400 hover:text-white flex items-center space-x-1 space-x-reverse text-[11px] font-medium"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </button>
                      <button
                        onClick={() => {
                          setEditingMessageId(p.id);
                          setEditingMessageText(p.suggested_message || '');
                        }}
                        className="text-slate-400 hover:text-white flex items-center space-x-1 space-x-reverse text-[11px] font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                    </div>
                  </div>

                  {editingMessageId === p.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editingMessageText}
                        onChange={(e) => setEditingMessageText(e.target.value)}
                        className="w-full bg-slate-950 border border-emerald-500 rounded-xl p-3 text-xs text-white focus:outline-none"
                      />
                      <div className="flex justify-end space-x-2 space-x-reverse">
                        <button
                          onClick={() => setEditingMessageId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 text-slate-300"
                        >
                          إلغاء
                        </button>
                        <button
                          onClick={() => handleSaveMessage(p)}
                          className="px-3 py-1.5 rounded-lg text-xs bg-emerald-600 text-white font-bold"
                        >
                          حفظ التعديل
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
                      "{p.suggested_message || 'لا توجد رسالة مقترحة'}"
                    </div>
                  )}
                </div>

                {/* Instant Outreach Action Buttons */}
                <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  
                  {/* WhatsApp & Telegram Instant Action Buttons */}
                  <div className="flex items-center space-x-2 space-x-reverse">
                    {hasWhatsApp ? (
                      <button
                        onClick={() => handleOpenWhatsApp(p)}
                        className="flex-1 sm:flex-none flex items-center justify-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 transition group"
                      >
                        <MessageCircle className="w-4 h-4 text-white group-hover:scale-110 transition" />
                        <span>تواصل واتساب</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingContactProspect(p);
                          setEditWhatsApp('');
                          setEditTelegram(p.telegram_username || '');
                        }}
                        className="flex-1 sm:flex-none flex items-center justify-center space-x-1.5 space-x-reverse bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs font-medium px-3 py-2.5 rounded-xl border border-slate-700 transition"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>إضافة هاتف</span>
                      </button>
                    )}

                    {hasTelegram && (
                      <button
                        onClick={() => handleOpenTelegram(p)}
                        className="flex-1 sm:flex-none flex items-center justify-center space-x-2 space-x-reverse bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/30 transition group"
                      >
                        <Send className="w-4 h-4 text-white group-hover:scale-110 transition" />
                        <span>فتح تليجرام</span>
                      </button>
                    )}
                  </div>

                  {/* Status Dropdown & Source Link */}
                  <div className="flex items-center space-x-2 space-x-reverse justify-end">
                    <select
                      value={p.status}
                      onChange={(e) => handleStatusChange(p, e.target.value as ProspectStatus)}
                      className="bg-slate-950 border border-slate-800 text-[11px] font-bold text-slate-300 rounded-xl px-2.5 py-2 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="new">جديد</option>
                      <option value="qualified">مؤهل</option>
                      <option value="contacted">تم التواصل</option>
                      <option value="replied">ردّ على الرسالة</option>
                      <option value="approved">معتمد للتواصل</option>
                      <option value="rejected">مرفوض</option>
                      <option value="do_not_contact">عدم التواصل</option>
                    </select>

                    {p.source_url && (
                      <a
                        href={p.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        title="رابط المصدر"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>

                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Edit Contact Modal */}
      {editingContactProspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-white space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-black">تعديل بيانات التواصل المباشر</h3>
              <button 
                onClick={() => setEditingContactProspect(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center space-x-1 space-x-reverse">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span>رقم الواتساب (WhatsApp Number)</span>
              </label>
              <input
                type="text"
                placeholder="050XXXXXXX أو 96650XXXXXXX"
                value={editWhatsApp}
                onChange={(e) => setEditWhatsApp(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:border-emerald-500 font-mono"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center space-x-1 space-x-reverse">
                <AtSign className="w-3.5 h-3.5 text-blue-400" />
                <span>اسم مستخدم التليجرام (Telegram @username)</span>
              </label>
              <input
                type="text"
                placeholder="username أو @username"
                value={editTelegram}
                onChange={(e) => setEditTelegram(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:border-blue-500 font-mono"
                dir="ltr"
              />
            </div>

            <div className="flex justify-end space-x-2 space-x-reverse pt-2">
              <button
                onClick={() => setEditingContactProspect(null)}
                className="px-4 py-2 rounded-xl text-xs bg-slate-800 text-slate-300"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveContact}
                className="px-5 py-2 rounded-xl text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                حفظ في Supabase
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
