import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

// Retrieve Supabase credentials from environment or localStorage
export const getSupabaseConfig = () => {
  let url = '';
  let anonKey = '';
  try {
    url = localStorage.getItem('majhaar_supabase_url') || '';
    anonKey = localStorage.getItem('majhaar_supabase_key') || '';
  } catch {}

  // Fallback to import.meta.env if available
  if (!url && typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_URL) {
    url = (import.meta as any).env.VITE_SUPABASE_URL;
  }
  if (!anonKey && typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_ANON_KEY) {
    anonKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY;
  }

  return { url: url.trim(), anonKey: anonKey.trim() };
};

const config = getSupabaseConfig();
export const isSupabaseConfigured = Boolean(config.url && config.anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      }
    })
  : null;

export const saveSupabaseConfig = (url: string, key: string) => {
  localStorage.setItem('majhaar_supabase_url', url.trim());
  localStorage.setItem('majhaar_supabase_key', key.trim());
  window.location.reload();
};

export const clearSupabaseConfig = () => {
  localStorage.removeItem('majhaar_supabase_url');
  localStorage.removeItem('majhaar_supabase_key');
  window.location.reload();
};

/**
 * Cleanup demo or test records directly from the connected Supabase database
 */
import { isValidUUID } from '../utils/uuid';

export async function cleanupDemoRecords(serviceProfileId?: string): Promise<{ deletedProspects: number; deletedProfiles: number }> {
  if (!supabase) {
    throw new Error('قاعدة بيانات Supabase غير متصلة حالياً.');
  }

  let deletedProspects = 0;
  let deletedProfiles = 0;

  // 1. Delete prospects that match demo / test keywords
  let prospectsQuery = supabase.from('prospects').delete();
  if (serviceProfileId && isValidUUID(serviceProfileId)) {
    prospectsQuery = prospectsQuery.eq('service_profile_id', serviceProfileId);
  }

  const { data: prosData, error: prosError } = await prospectsQuery.or(
    'full_name.ilike.%تجريب%,full_name.ilike.%demo%,full_name.ilike.%test%,raw_snippet.ilike.%تجريب%'
  ).select('id');

  if (prosError) {
    console.error('Error deleting demo prospects:', prosError);
  } else {
    deletedProspects = prosData?.length || 0;
  }

  // 2. Delete service profiles with demo markers
  const { data: profsData, error: profsError } = await supabase.from('service_profiles').delete().or(
    'service_name.ilike.%تجريب%,service_name.ilike.%demo%'
  ).select('id');

  if (profsError) {
    console.error('Error deleting demo profiles:', profsError);
  } else {
    deletedProfiles = profsData?.length || 0;
  }

  return { deletedProspects, deletedProfiles };
}
