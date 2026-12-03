export type AiProvider = 'gemini' | 'openai' | 'claude';
export type ChatMode = 'chat' | 'extract_preview' | 'briefing' | 'report';
export type BriefingType =
  | 'morning_briefing'
  | 'evening_briefing'
  | 'weekly_recap'
  | 'deadline_alert'
  | 'boss_report';

export type Bindings = {
  GEMINI_API_KEY: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  ALLOWED_ORIGINS?: string;
};

export interface ProfileRow {
  id: string;
  display_name: string;
  assistant_name: string;
  timezone: string;
  morning_briefing_time: string;
  evening_briefing_time: string;
  weekly_recap_day: number;
  custom_personality_prompt: string;
  ai_provider: AiProvider;
  preferred_model: string;
  plan_tier: string;
}

export interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  status: string;
  priority: string;
  tags: string[];
  project_or_client: string | null;
  requester: string | null;
  source_type: string;
  notes: string | null;
  external_links: unknown[];
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  updated_at: string;
  created_at: string;
}

export interface ChatMessageRow {
  role: string;
  content: string;
  created_at: string;
}

export interface ChatRequestBody {
  mode?: ChatMode;
  message?: string;
  input_mode?: 'text' | 'voice' | 'paste';
  briefing_type?: BriefingType;
  report_options?: {
    scope?: 'today' | 'week' | 'all_active' | 'client';
    client_filter?: string;
    save_to_history?: boolean;
  };
}

export interface TestAiRequestBody {
  ai_provider?: AiProvider;
  preferred_model?: string;
}

export interface TranscribeRequestBody {
  audio_base64: string;
  mime_type?: string;
  ai_provider?: AiProvider;
}

export interface AiTaskInput {
  id?: string;
  title?: string;
  status?: string;
  priority?: string;
  tags?: string[];
  project_or_client?: string | null;
  requester?: string | null;
  source_type?: string;
  raw_source_text?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  completed_at?: string | null;
  notes?: string | null;
  external_links?: Array<string | { title: string; url: string }>;
}

export interface AiDecision {
  action: 'create' | 'update' | 'delete' | 'chat' | 'preview';
  tasks?: AiTaskInput[];
  reply_message: string;
  title?: string;
  wa_text?: string;
  email_text?: string;
}
