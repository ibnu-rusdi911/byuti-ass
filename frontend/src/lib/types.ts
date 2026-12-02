export interface TaskLink {
  title: string;
  url: string;
}

export interface Task {
  id?: string | number;
  title: string;
  status: string;
  priority: string;
  notes?: string | null;
  tags?: string[] | null;
  external_links?: Array<string | TaskLink> | null;
  start_date?: string | null;
  start_time?: string | null;
  due_date?: string | null;
  end_date?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

export interface TaskFormState {
  id?: string | number;
  title: string;
  status: string;
  priority: string;
  notes: string;
  tags: string;
  links: TaskLink[];
  start_date: string;
  due_date: string;
  end_date: string;
}

export interface TaskLog {
  id?: string | number;
  task_id?: string | number;
  old_status?: string | null;
  new_status: string;
  changed_at: string;
}

export interface ChatMessage {
  role: 'bot' | 'user';
  text: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  date: string;
  isRead: boolean;
}

export interface ToastMsg {
  id: number;
  message: string;
  type: 'info' | 'error' | 'success';
}

export interface UserSettings {
  userName: string;
  assistantName: string;
  morningTime: string;
  eveningTime: string;
}

export type ServerStatus = 'online' | 'offline' | 'checking';

export interface ConfirmState {
  isOpen: boolean;
  message: string;
  onConfirm: (() => void) | null;
  onCancel: (() => void) | null;
}
