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
  name?: string;
  description?: string;
  ideal_customer_profile?: string;
  value_proposition?: string;
  daily_outreach_cap?: number;
  timezone?: string;
  auto_send_enabled?: boolean;
  allow_followups?: boolean;
}

export type ProspectStatus = 'new' | 'qualified' | 'approved' | 'contacted' | 'replied' | 'rejected' | 'do_not_contact';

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
  contact_email?: string | null;
  consent_basis?: string | null;
  opted_out?: boolean;
}

export interface AgentRun {
  id: string;
  service_profile_id: string;
  run_type: 'process' | 'outreach' | 'ingest';
  status: 'running' | 'completed' | 'partial' | 'failed';
  input_count: number;
  processed_count: number;
  inserted_count: number;
  duplicate_count: number;
  error_count: number;
  sent_count: number;
  error_summary?: unknown[];
  metadata?: Record<string, unknown>;
  started_at: string;
  finished_at: string | null;
}
