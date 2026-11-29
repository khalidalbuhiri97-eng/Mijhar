import React, { useState } from 'react';
import { Briefcase, Plus, Check, Edit3, Trash2, X, Sparkles, MessageCircle, Sliders, CheckCircle2 } from 'lucide-react';
import { ServiceProfile } from '../types';

interface ServiceProfilesManagerProps {
  profiles: ServiceProfile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onSaveProfile: (profile: ServiceProfile) => void;
  onDeleteProfile: (id: string) => void;
}

export const ServiceProfilesManager: React.FC<ServiceProfilesManagerProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Partial<ServiceProfile> | null>(null);
  const [signalInput, setSignalInput] = useState('');

  const handleOpenCreate = () => {
    setEditingProfile({
      id: '', // Leave empty so Supabase PostgreSQL generates a valid UUID
      user_id: '',
      service_name: '',
      category: '',
      target_audience: '',
      target_location: 'المملكة العربية السعودية',
      demand_signals: [],
      offer_summary: '',
      outreach_tone: 'مختصر ومباشر لمحادثات الواتساب والتليجرام',
      min_fit_score: 70,
      is_active: profiles.length === 0,
      created_at: new Date().toISOString()
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: ServiceProfile) => {
    setEditingProfile({ ...p });
    setIsModalOpen(true);
  };

  const handleAddSignal = () => {
    if (!signalInput.trim() || !editingProfile) return;
    const current = editingProfile.demand_signals || [];
    if (!current.includes(signalInput.trim())) {
      setEditingProfile({
        ...editingProfile,
        demand_signals: [...current, signalInput.trim()]
      });
    }
    setSignalInput('');
  };

  const handleRemoveSignal = (sig: string) => {
    if (!editingProfile) return;
    setEditingProfile({
      ...editingProfile,
      demand_signals: (editingProfile.demand_signals || []).filter(s => s !== sig)
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile || !editingProfile.service_name?.trim()) return;
    onSaveProfile(editingProfile as ServiceProfile);
    setIsModalOpen(false);
    setEditingProfile(null);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 animate-fadeIn">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-3xl shadow-xl">
        <div>
          <h2 className="text-2xl font-black text-white">إدارة ملفات الخدمات الحقيقية (Service Profiles)</h2>
          <p className="text-xs text-slate-400 mt-1">تحديد إشارات الحاجة، العرض المقدم، وأسلوب رسائل الواتساب والتليجرام المقترحة</p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="flex items-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة ملف خدمة جديد</span>
        </button>
      </div>

      {/* Profiles Grid */}
      {profiles.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 sm:p-14 text-center space-y-4">
          <div className="w-16 h-16 bg-slate-800 text-slate-500 rounded-3xl mx-auto flex items-center justify-center border border-slate-700/60">
            <Briefcase className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-black text-white">لا توجد ملفات خدمات محفوظة في Supabase بعد</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              أضف أول ملف خدمة لتحديد ما تقدمه وفئات العملاء المستهدفة، لتبدأ بالبحث والتحليل واستخراج أرقام الواتساب والتليجرام.
            </p>
          </div>
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center space-x-2 space-x-reverse bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء أول ملف خدمة الآن</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {profiles.map(p => {
            const isActive = p.id === activeProfileId;
            return (
              <div
                key={p.id}
                className={`bg-slate-900 border rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-5 transition ${
                  isActive ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center space-x-2 space-x-reverse">
                        <h3 className="text-lg font-black text-white">{p.service_name}</h3>
                        {isActive && (
                          <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-2.5 py-0.5 rounded-full font-bold border border-emerald-500/30">
                            النشط حالياً
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 font-medium mt-1">
                        القطاع: <span className="text-slate-200">{p.category || 'غير محدد'}</span> • السوق: <span className="text-slate-200">{p.target_location}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 space-x-reverse">
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        title="تعديل الملف"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {profiles.length > 1 && (
                        <button
                          onClick={() => onDeleteProfile(p.id)}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white transition"
                          title="حذف الملف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="text-xs text-slate-400 font-bold">الفئة المستهدفة: <span className="text-slate-200 font-normal">{p.target_audience}</span></div>
                    <p className="text-xs text-slate-300 bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 leading-relaxed">
                      {p.offer_summary}
                    </p>
                  </div>

                  {/* Tags for Demand Signals */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400">إشارات الطلب المحددة:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {p.demand_signals && p.demand_signals.length > 0 ? (
                        p.demand_signals.map((sig, idx) => (
                          <span key={idx} className="bg-slate-950 text-emerald-300 text-[10px] px-2.5 py-1 rounded-lg border border-slate-800 font-medium">
                            {sig}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500 text-xs italic">لم تُحدد إشارات بعد</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom bar */}
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                  <div className="text-slate-400">
                    <span>الحد الأدنى لدرجة الملاءمة: </span>
                    <span className="font-bold text-emerald-400">{p.min_fit_score}%</span>
                  </div>

                  {!isActive && (
                    <button
                      onClick={() => onSelectProfile(p.id)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition shadow-md"
                    >
                      تفعيل كخدمة نشطة
                    </button>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && editingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 text-white space-y-6 my-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-6 left-6 text-slate-400 hover:text-white bg-slate-800 p-2 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-xl font-black">
                {editingProfile.id && profiles.some(p => p.id === editingProfile.id) ? 'تعديل ملف الخدمة' : 'إنشاء ملف خدمة جديد'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">تحديد معايير استهداف واستخراج العملاء لخدمتك</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">اسم الخدمة (service_name)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: تطوير متاجر، استشارات ضريبية، تسويق..."
                    value={editingProfile.service_name || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, service_name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">القطاع (category)</label>
                  <input
                    type="text"
                    placeholder="مثال: برمجيات، محاسبة، عقارات..."
                    value={editingProfile.category || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">الفئة المستهدفة (target_audience)</label>
                  <input
                    type="text"
                    placeholder="مثال: أصحاب الكافيهات، الشركات الناشئة..."
                    value={editingProfile.target_audience || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, target_audience: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">الموقع والسوق المستهدف (target_location)</label>
                  <input
                    type="text"
                    placeholder="مثال: الرياض، السعودية، دول الخليج..."
                    value={editingProfile.target_location || ''}
                    onChange={(e) => setEditingProfile({ ...editingProfile, target_location: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">ملخص العرض والقيمة المضافة (offer_summary)</label>
                <textarea
                  rows={2}
                  placeholder="وصف موجز لعرضك وما يميزه عن غيرك..."
                  value={editingProfile.offer_summary || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, offer_summary: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">أسلوب الرسالة المقترحة (outreach_tone)</label>
                <input
                  type="text"
                  placeholder="مثال: مختصر ومباشر لمحادثات الواتساب والتليجرام"
                  value={editingProfile.outreach_tone || 'مختصر ومباشر لمحادثات الواتساب والتليجرام'}
                  onChange={(e) => setEditingProfile({ ...editingProfile, outreach_tone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-emerald-500"
                />
              </div>

              {/* Demand Signals Tags Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-400">إشارات الطلب والكلمات المفتاحية (demand_signals)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="اكتب إشارة واضغط إضافة (مثل: أبحث عن مطور، رقم محاسب...)"
                    value={signalInput}
                    onChange={(e) => setSignalInput(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:border-emerald-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSignal();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddSignal}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-xl"
                  >
                    إضافة وسْم
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(editingProfile.demand_signals || []).map((sig, idx) => (
                    <span key={idx} className="bg-slate-950 text-emerald-300 text-xs px-2.5 py-1 rounded-lg border border-slate-800 flex items-center space-x-1.5 space-x-reverse">
                      <span>{sig}</span>
                      <button type="button" onClick={() => handleRemoveSignal(sig)} className="text-slate-500 hover:text-red-400">×</button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Min Fit Score Slider */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-slate-400 mb-2">
                  الحد الأدنى لدرجة الملاءمة (min_fit_score): <span className="text-emerald-400 font-bold">{editingProfile.min_fit_score || 70}%</span>
                </label>
                <input
                  type="range"
                  min={50}
                  max={95}
                  value={editingProfile.min_fit_score || 70}
                  onChange={(e) => setEditingProfile({ ...editingProfile, min_fit_score: Number(e.target.value) })}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div className="flex justify-end space-x-3 space-x-reverse pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition"
                >
                  حفظ ملف الخدمة في Supabase
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
