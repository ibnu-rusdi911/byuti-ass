export type AiProvider = 'gemini' | 'openai' | 'claude';
export type PlanTier = 'byok' | 'free' | 'pro';
export type UiTheme = 'light' | 'dark' | 'system';
export type TaskStatus = 'todo' | 'doing' | 'pending' | 'done' | 'archived';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskSourceType = 'manual' | 'chat' | 'voice' | 'wa_paste' | 'email_paste';
export type BriefingType =
  | 'morning_briefing'
  | 'evening_briefing'
  | 'weekly_recap'
  | 'deadline_alert'
  | 'boss_report';

export interface TaskLink {
  title: string;
  url: string;
}

export interface UserProfile {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  assistant_name: string;
  timezone: string;
  morning_briefing_time: string;
  evening_briefing_time: string;
  weekly_recap_day: number;
  custom_personality_prompt: string;
  ai_provider: AiProvider;
  preferred_model: string;
  plan_tier: PlanTier;
  plan_upgraded_at?: string | null;
  plan_source?: string | null;
  ui_theme: UiTheme;
  telegram_chat_id?: string | null;
  telegram_enabled?: boolean;
  web_push_enabled?: boolean;
}

export interface Task {
  id?: string;
  user_id?: string;
  title: string;
  status: TaskStatus | string;
  priority: TaskPriority | string;
  tags?: string[] | null;
  project_or_client?: string | null;
  requester?: string | null;
  source_type?: TaskSourceType | string;
  raw_source_text?: string | null;
  notes?: string | null;
  external_links?: Array<string | TaskLink> | null;
  start_date?: string | null;
  due_date?: string | null;
  completed_at?: string | null;
  last_reminded_at?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

export interface TaskFormState {
  id?: string;
  title: string;
  status: string;
  priority: string;
  project_or_client: string;
  requester: string;
  notes: string;
  tags: string;
  links: TaskLink[];
  start_date: string;
  due_date: string;
}

export interface ExtractedTaskPreview {
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  project_or_client?: string | null;
  requester?: string | null;
  source_type?: TaskSourceType;
  raw_source_text?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  notes?: string | null;
  external_links?: TaskLink[];
  selected?: boolean;
}

export interface TaskLog {
  id?: string;
  task_id?: string;
  old_status?: string | null;
  new_status: string;
  changed_by?: string;
  note?: string | null;
  changed_at: string;
}

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  input_mode?: 'text' | 'voice' | 'paste';
  content: string;
  action_taken?: string | null;
  ai_provider?: string | null;
  affected_task_ids?: string[];
  created_at?: string;
  preview_tasks?: ExtractedTaskPreview[];
}

export interface BriefingItem {
  id: string;
  type: BriefingType;
  title: string;
  content: string;
  is_read: boolean;
  period_start?: string | null;
  period_end?: string | null;
  created_at: string;
}

export interface ToastMsg {
  id: number;
  message: string;
  type: 'info' | 'error' | 'success';
  undoLabel?: string;
  onUndo?: () => void;
}

export type ServerStatus = 'online' | 'offline' | 'checking';

export interface ConfirmState {
  isOpen: boolean;
  message: string;
  onConfirm: (() => void) | null;
  onCancel: (() => void) | null;
}

export interface ByokKeys {
  gemini: string;
  openai: string;
  claude: string;
}

export interface UsageSummary {
  tier: 'free' | 'pro';
  is_pro: boolean;
  chat_used: number;
  chat_limit: number;
  chat_remaining: number;
  morning_briefing_used: number;
  morning_briefing_limit: number | null;
  evening_briefing_used: number;
  evening_briefing_limit: number | null;
  weekly_recap_used: number;
  weekly_recap_limit: number | null;
  usage_date: string;
  resets_at_wib: string;
  pro_price_idr: number;
}
