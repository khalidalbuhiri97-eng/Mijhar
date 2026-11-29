export interface ServiceProfile {
  id: string;
  user_id: string;
  service_name: string;
  category: string;
  target_audience: string;
  target_location: string;
  demand_signals: string[];
  search_queries?: string[];
  offer_summary: string;
  outreach_tone: string;
  min_fit_score: number;
  is_active: boolean;
  created_at: string;
}

export type ProspectStatus = 'new' | 'qualified' | 'contacted' | 'replied' | 'converted' | 'ignored';

export interface Prospect {
  id: string;
  user_id: string;
  service_profile_id: string;
  full_name: string;
  entity_name: string | null;
  role_or_title: string | null;
  location: string | null;
  platform: 'telegram' | 'web' | 'directory' | 'api';
  source_url: string | null;
  whatsapp_number: string | null;
  telegram_username: string | null;
  demand_signal: string | null;
  raw_snippet: string;
  fit_score: number;
  fit_reason: string | null;
  suggested_message: string | null;
  status: ProspectStatus;
  discovered_at: string;
  updated_at: string;
}

export interface AgentRun {
  id: string;
  service_profile_id: string;
  run_type: string;
  status: 'running' | 'completed' | 'failed';
  fetched_count: number;
  with_contact_count: number;
  qualified_count: number;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
}
