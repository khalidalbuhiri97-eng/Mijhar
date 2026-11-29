import { ServiceProfile, Prospect, AgentRun } from '../types';

const INITIAL_PROFILES: ServiceProfile[] = [
  {
    id: 'prof_1',
    user_id: 'demo_user',
    service_name: 'تصميم وتطوير المواقع والمتاجر الإلكترونية',
    category: 'تطوير البرمجيات',
    target_audience: 'أصحاب المتاجر والشركات الناشئة والمطاعم',
    target_location: 'المملكة العربية السعودية والخليج',
    demand_signals: ['أبحث عن مطور', 'برمجة متجر سلة وزد', 'تصميم موقع تجاري', 'تطوير تطبيق ولاء'],
    offer_summary: 'تصميم وبرمجة متاجر وتطبيقات سريعة مع ربط الدفع وشات واتساب الذكي.',
    outreach_tone: 'مختصر، مهني ومباشر لمحادثات الواتساب والتليجرام',
    min_fit_score: 70,
    is_active: true,
    created_at: new Date().toISOString()
  },
  {
    id: 'prof_2',
    user_id: 'demo_user',
    service_name: 'استشارات محاسبية وضريبية معتمدة',
    category: 'الخدمات المالية والمحاسبية',
    target_audience: 'المنشآت التجارية ورواد الأعمال',
    target_location: 'الرياض، جدة، المنطقة الشرقية',
    demand_signals: ['محاسب قانوني', 'إقرار ضريبة القيمة المضافة', 'قوائم مالية سنوية', 'مسك دفاتر'],
    offer_summary: 'خدمات الزكاة والضريبة وإعداد القوائم المالية المعتمدة للشركات.',
    outreach_tone: 'مختصر ومباشر ورسمي لمحادثات واتساب',
    min_fit_score: 75,
    is_active: false,
    created_at: new Date().toISOString()
  }
];

const INITIAL_PROSPECTS: Prospect[] = [
  {
    id: 'pros_1',
    user_id: 'demo_user',
    service_profile_id: 'prof_1',
    full_name: 'عبدالله السعيد',
    entity_name: 'مقهى سحاب البن المختص',
    role_or_title: 'المؤسس والمدير العام',
    location: 'الرياض، حي السليمانية',
    platform: 'telegram',
    source_url: 'https://t.me/riyadh_business/4921',
    whatsapp_number: '+966501234567',
    telegram_username: 'abdullah_saeed',
    demand_signal: 'أبحث عن مطور لتصميم نظام طلبات سريع وولاء عبر الواتساب',
    raw_snippet: 'السلام عليكم يا إخوان، نبي مطور محترف لتجهيز منيو إلكتروني ونظام طلبات مربوط بالواتساب لنشاط الكافيه الخاص بنا بالرياض. تواصلوا معي واتساب أو خاص تليجرام.',
    fit_score: 95,
    fit_reason: 'طلب مباشر ومحدد لنظام ويب وواتساب لكافيه تجاري قائم برقم هاتف وتليجرام متاحين',
    suggested_message: 'مرحباً أستاذ عبدالله، شفت طلبكم بخصوص نظام الطلبات والولاء لكافيه سحاب البن. قمنا ببرمجة حلول مشابهة لكافيهات بالرياض تزيد المبيعات بنسبة 35%. يسعدني إرسال نموذج سريع لك على الواتساب.',
    status: 'qualified',
    discovered_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 3).toISOString()
  },
  {
    id: 'pros_2',
    user_id: 'demo_user',
    service_profile_id: 'prof_1',
    full_name: 'سارة القحطاني',
    entity_name: 'بوتيك رداء النخبة',
    role_or_title: 'مالكة البوتيك',
    location: 'جدة، الروضة',
    platform: 'web',
    source_url: 'https://instagram.com/p/redaelnokhba',
    whatsapp_number: '0559876543',
    telegram_username: null,
    demand_signal: 'برمجة متجر سلة وزد وتطوير الهوية',
    raw_snippet: 'نبحث عن مبرمج يصمم لنا متجر سلة متكامل بهوية فاخرة ويربط بوابات الدفع تابي وتمارا خلال أسبوعين.',
    fit_score: 90,
    fit_reason: 'طلب تطوير متجر سلة عاجل مع رقم واتساب مباشر للمالكة',
    suggested_message: 'أهلاً أستاذة سارة، تخصصنا تطوير متاجر سلة وزد الاحترافية مع تفعيل تابي وتمارا وتصميم فاخر. يسعدنا تنفيذ متجر رداء النخبة خلال المدة المحددة. متى يناسبك نتواصل؟',
    status: 'qualified',
    discovered_at: new Date(Date.now() - 3600000 * 6).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 6).toISOString()
  },
  {
    id: 'pros_3',
    user_id: 'demo_user',
    service_profile_id: 'prof_1',
    full_name: 'فيصل الشمري',
    entity_name: 'حلول الإمداد اللوجستي',
    role_or_title: 'مدير العمليات',
    location: 'الدمام',
    platform: 'telegram',
    source_url: 'https://t.me/logistics_sa/1092',
    whatsapp_number: null,
    telegram_username: 'faisal_logistic',
    demand_signal: 'تصميم موقع تجاري تعريفي للشركة',
    raw_snippet: 'مطلوب مصمم ومطور مواقع لإنشاء بورتفوليو وموقع رسمي لشركة خدمات شحن ونقل بضائع.',
    fit_score: 82,
    fit_reason: 'طلب موقع تجاري تعريفي، مع توفر حساب تليجرام رسمي',
    suggested_message: 'مرحباً أستاذ فيصل، اطلعت على طلبكم لتصميم الموقع الرسمي لشركة الإمداد اللوجستي. طورنا مواقع شركات نقل متوافقة مع الجوال ومحركات البحث. هل تود الاطلاع على سابقة أعمالنا؟',
    status: 'contacted',
    discovered_at: new Date(Date.now() - 3600000 * 18).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 'pros_4',
    user_id: 'demo_user',
    service_profile_id: 'prof_1',
    full_name: 'د. طارق الحازمي',
    entity_name: 'مجمع واحة الابتسامة الطبي',
    role_or_title: 'المشرف الإداري',
    location: 'المدينة المنورة',
    platform: 'directory',
    source_url: 'https://maps.google.com/?cid=984920',
    whatsapp_number: '966540011223',
    telegram_username: 'dr_tareq_h',
    demand_signal: 'تطوير موقع حجز مواعيد إلكتروني',
    raw_snippet: 'المجمع الطبي يعلن عن رغبته في التعاقد مع مطور لتحديث نظام الحجوزات والموقع التعريفي.',
    fit_score: 88,
    fit_reason: 'حاجة واضحة لمنصة حجز طبي مع توفر رقم واتساب وتليجرام معاً',
    suggested_message: 'السلام عليكم دكتور طارق، بخصوص تحديث نظام حجز المواعيد لمجمع واحة الابتسامة، لدينا منصة حجز سلسة تريح المرضى وموظفي الاستقبال. يشرفنا تزويدكم بنسخة تجريبية مباشرة.',
    status: 'replied',
    discovered_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 1).toISOString()
  },
  {
    id: 'pros_5',
    user_id: 'demo_user',
    service_profile_id: 'prof_1',
    full_name: 'خالد المطيري',
    entity_name: 'ورشة الفرسان للمعدات',
    role_or_title: 'صاحب المنشأة',
    location: 'القصيم، بريدة',
    platform: 'web',
    source_url: 'https://haraj.com.sa/users/khaled_alfursan',
    whatsapp_number: '0567788990',
    telegram_username: null,
    demand_signal: 'تصميم متجر لقطع غيار المعدات',
    raw_snippet: 'أبي أحد يسوي لي صفحة إنترنت أو متجر لعرض المكائن والقطع مع رقم الواتس للتواصل والطلب.',
    fit_score: 79,
    fit_reason: 'طلب متجر قطع غيار مع رقم واتساب مباشر وموقع واضح',
    suggested_message: 'مرحباً أبو وليد، نقدر نجهز لك متجر سهل وسريع لعرض قطع الغيار ومعدات الورشة بحيث العميل يطلب بضغطة زر وتوصلك الطلبات على الواتساب مباشرة. تحب تشوف نموذج؟',
    status: 'qualified',
    discovered_at: new Date(Date.now() - 3600000 * 30).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 30).toISOString()
  },
  {
    id: 'pros_6',
    user_id: 'demo_user',
    service_profile_id: 'prof_1',
    full_name: 'منشور عام بدون وسيلة تواصل',
    entity_name: 'فكرة تطبيق توصيل',
    role_or_title: 'مستفسر',
    location: 'السعودية',
    platform: 'web',
    source_url: null,
    whatsapp_number: null,
    telegram_username: null,
    demand_signal: 'كم تكلفة تطبيق توصيل؟',
    raw_snippet: 'يا شباب كم تقريباً يكلف تطبيق زي جاهز وهنقرستيشن؟',
    fit_score: 62,
    fit_reason: 'استفسار عام دون بيانات تواصل مباشرة أو نية شراء حاسمة',
    suggested_message: 'مرحباً، تكلفة تطبيقات التوصيل تبدأ من مبالغ متفاوتة حسب المميزات، يسعدنا تزويدك بدراسة أولية.',
    status: 'new',
    discovered_at: new Date(Date.now() - 3600000 * 40).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 40).toISOString()
  }
];

const INITIAL_RUNS: AgentRun[] = [
  {
    id: 'run_1',
    service_profile_id: 'prof_1',
    run_type: 'collect_and_analyze',
    status: 'completed',
    fetched_count: 12,
    with_contact_count: 5,
    qualified_count: 5,
    error_message: null,
    started_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    finished_at: new Date(Date.now() - 3600000 * 5 + 3500).toISOString()
  }
];

class DemoLocalStorageStore {
  private getStorage<T>(key: string, initial: T): T {
    try {
      const val = localStorage.getItem(`majhaar_v2_${key}`);
      return val ? JSON.parse(val) : initial;
    } catch {
      return initial;
    }
  }

  private setStorage<T>(key: string, data: T): void {
    try {
      localStorage.setItem(`majhaar_v2_${key}`, JSON.stringify(data));
    } catch {}
  }

  getProfiles(): ServiceProfile[] {
    return this.getStorage('profiles', INITIAL_PROFILES);
  }
  saveProfiles(profiles: ServiceProfile[]): void {
    this.setStorage('profiles', profiles);
  }

  getProspects(): Prospect[] {
    return this.getStorage('prospects', INITIAL_PROSPECTS);
  }
  saveProspects(prospects: Prospect[]): void {
    this.setStorage('prospects', prospects);
  }

  getRuns(): AgentRun[] {
    return this.getStorage('runs', INITIAL_RUNS);
  }
  saveRuns(runs: AgentRun[]): void {
    this.setStorage('runs', runs);
  }

  getActiveProfileId(): string {
    const profiles = this.getProfiles();
    const active = profiles.find(p => p.is_active);
    return active ? active.id : (profiles[0]?.id || 'prof_1');
  }

  setActiveProfileId(id: string): void {
    const profiles = this.getProfiles().map(p => ({
      ...p,
      is_active: p.id === id
    }));
    this.saveProfiles(profiles);
  }
}

export const demoStore = new DemoLocalStorageStore();
