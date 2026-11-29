import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Retrieve Supabase credentials from environment or localStorage
const getSupabaseConfig = () => {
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

  return { url, anonKey };
};

const config = getSupabaseConfig();
export const isSupabaseConfigured = Boolean(config.url && config.anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(config.url, config.anonKey)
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
