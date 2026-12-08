<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { fromTzDateTimeInput, getTzOffset, toTzDateTimeInput } from '$lib/utils/datetime';
  import Icon from '$lib/components/Icon.svelte';
  import BrandLogo from '$lib/components/BrandLogo.svelte';
  import SkeletonWorkspace from '$lib/components/SkeletonWorkspace.svelte';
  import AssistantHub from '$lib/components/AssistantHub.svelte';
  import UrgencyRadar from '$lib/components/UrgencyRadar.svelte';
  import BoardView from '$lib/components/BoardView.svelte';
  import TaskDetailModal from '$lib/components/TaskDetailModal.svelte';
  import TaskFormModal from '$lib/components/TaskFormModal.svelte';
  import ReportGeneratorModal from '$lib/components/ReportGeneratorModal.svelte';
  import StorageDrawer from '$lib/components/StorageDrawer.svelte';
  import NotificationsDrawer from '$lib/components/NotificationsDrawer.svelte';
  import SettingsModal from '$lib/components/SettingsModal.svelte';
  import UpgradeModal from '$lib/components/UpgradeModal.svelte';
  import OnboardingTour from '$lib/components/OnboardingTour.svelte';
  import ConfirmToast from '$lib/components/ConfirmToast.svelte';
  import type {
    BriefingItem,
    BriefingType,
    ByokKeys,
    ChatMessage,
    ConfirmState,
    ExtractedTaskPreview,
    ServerStatus,
    Task,
    TaskFormState,
    TaskLog,
    ToastMsg,
    UsageSummary,
    UserProfile
  } from '$lib/types';

  interface WorkspaceData {
    user: {
      id: string;
      email?: string | null;
      user_metadata?: Record<string, unknown>;
    } | null;
    profile: UserProfile | null;
  }

  let { data }: { data: WorkspaceData } = $props();

  const initialProfile = untrack((): UserProfile => {
    const base: UserProfile = {
      id: data.user?.id || '',
      email: data.user?.email || null,
      display_name: (data.user?.user_metadata?.full_name as string) || 'Bos',
      avatar_url: (data.user?.user_metadata?.avatar_url as string) || null,
      assistant_name: 'Asisten',
      timezone: 'Asia/Jakarta',
      morning_briefing_time: '07:00',
      evening_briefing_time: '17:00',
      weekly_recap_day: 5,
      custom_personality_prompt: '',
      ai_provider: 'gemini',
      preferred_model: 'gemini-3.5-flash-lite',
      plan_tier: 'free',
      ui_theme: 'light',
      telegram_chat_id: null,
      telegram_enabled: false,
      web_push_enabled: false
    };
    return data.profile ? { ...base, ...data.profile } : base;
  });

  let profile = $state<UserProfile>(initialProfile);
  let byokKeys = $state<ByokKeys>({ gemini: '', openai: '', claude: '' });
  let usage = $state<UsageSummary | null>(null);
  let showUpgrade = $state(false);
  let showTour = $state(false);

  function getTourStorageKey() {
    return `hava_tour_v1_done_${profile.id || 'default'}`;
  }

  function startTour() {
    activeView = 'assistant';
    showTour = true;
  }

  function finishTour() {
    showTour = false;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getTourStorageKey(), '1');
    }
  }

  let tasks = $state<Task[]>([]);
  let chatHistory = $state<ChatMessage[]>([]);
  let briefings = $state<BriefingItem[]>([]);
  let pendingPreview = $state<ExtractedTaskPreview[]>([]);

  let activeView = $state<'assistant' | 'board'>('assistant');
  let inputMessage = $state<string>('');
  let pasteMode = $state<boolean>(false);
  let isLoading = $state<boolean>(false);
  let isFetchingData = $state<boolean>(true);
  let currentHour = $state<number>(new Date().getHours());

  let assistantHubRef: AssistantHub | undefined = $state();

  let selectedTask = $state<Task | null>(null);
  let taskLogs = $state<TaskLog[]>([]);
  let showForm = $state<boolean>(false);
  let isEditing = $state<boolean>(false);
  let formTask = $state<TaskFormState>({
    title: '',
    status: 'todo',
    priority: 'medium',
    project_or_client: '',
    requester: '',
    notes: '',
    tags: '',
    links: [],
    start_date: '',
    due_date: ''
  });

  let showHiddenPanel = $state<boolean>(false);
  let showNotifications = $state<boolean>(false);
  let showSettings = $state<boolean>(false);
  let showReportModal = $state<boolean>(false);

  let draggedTask = $state<Task | null>(null);
  let selectedArchiveIds = $state<string[]>([]);
  let deleteBeforeDate = $state<string>('');

  let isListening = $state<boolean>(false);
  let isTranscribing = $state<boolean>(false);
  let recognition: any;
  let mediaRecorder: MediaRecorder | null = null;
  let audioChunks: BlobPart[] = [];

  let toasts = $state<ToastMsg[]>([]);
  let confirmState = $state<ConfirmState>({
    isOpen: false,
    message: '',
    onConfirm: null,
    onCancel: null
  });

  let serverStatus = $state<ServerStatus>('checking');
  let serverMessage = $state<string>('Menghubungkan ke server AI...');

  let unreadCount = $derived(briefings.filter((b) => !b.is_read).length);
  let pendingTasks = $derived(tasks.filter((t) => (t.status || '').toLowerCase() === 'pending'));
  let archivedTasks = $derived(tasks.filter((t) => (t.status || '').toLowerCase() === 'archived'));
  let activeTasks = $derived(
    tasks.filter((t) => ['todo', 'doing', 'pending'].includes((t.status || '').toLowerCase()))
  );
  let availableClients = $derived(
    [
      ...new Set(
        tasks
          .flatMap((t) => [t.project_or_client, t.requester, ...(t.tags || [])])
          .filter((v): v is string => Boolean(v && v.trim()))
      )
    ]
  );

  let dynamicGreeting = $derived.by(() => {
    if (currentHour >= 3 && currentHour < 11) return 'Selamat Pagi';
    if (currentHour >= 11 && currentHour < 15) return 'Selamat Siang';
    if (currentHour >= 15 && currentHour < 19) return 'Selamat Sore';
    return 'Selamat Malam';
  });

  let currentByokKey = $derived(byokKeys[profile.ai_provider]?.trim() || '');
  let usingByok = $derived(Boolean(currentByokKey));

  function applyTheme(theme: string) {
    if (typeof document === 'undefined') return;
    const resolved =
      theme === 'dark'
        ? 'dark'
        : theme === 'light'
          ? 'light'
          : window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
  }

  $effect(() => {
    applyTheme(profile.ui_theme);
  });

  $effect(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('hava_byok_keys', JSON.stringify(byokKeys));
    }
  });

  function showToast(
    message: string,
    type: 'info' | 'error' | 'success' = 'info',
    undo?: { label: string; action: () => void }
  ) {
    const id = Date.now() + Math.floor(Math.random() * 100);
    toasts = [...toasts, { id, message, type, undoLabel: undo?.label, onUndo: undo?.action }];
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id);
    }, undo ? 5000 : 3200);
  }

  function dismissToast(id: number) {
    toasts = toasts.filter((t) => t.id !== id);
  }

  function askConfirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      confirmState = {
        isOpen: true,
        message,
        onConfirm: () => {
          confirmState.isOpen = false;
          resolve(true);
        },
        onCancel: () => {
          confirmState.isOpen = false;
          resolve(false);
        }
      };
    });
  }

  function buildAiHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (currentByokKey) {
      headers['x-byok-api-key'] = currentByokKey;
    }
    return headers;
  }

  async function fetchTasks() {
    const res = await fetch('/api/tasks');
    const { data: rows, error } = await res.json();
    if (!error && Array.isArray(rows)) tasks = rows;
  }

  async function fetchMessages() {
    const res = await fetch('/api/messages');
    const { data: rows, error } = await res.json();
    if (!error && Array.isArray(rows)) chatHistory = rows;
  }

  async function fetchBriefings() {
    const res = await fetch('/api/briefings');
    const { data: rows, error } = await res.json();
    if (!error && Array.isArray(rows)) briefings = rows;
  }

  async function fetchUsage() {
    try {
      const res = await fetch('/api/usage');
      if (!res.ok) return;
      const result = await res.json();
      if (result.success && result.usage) {
        usage = result.usage as UsageSummary;
        if (usage.is_pro && profile.plan_tier !== 'pro') {
          profile.plan_tier = 'pro';
        }
      }
    } catch {
      // Abaikan error sementara saat memuat kuota
    }
  }

  async function refreshPlanStatus(): Promise<boolean> {
    try {
      const [profRes] = await Promise.all([fetch('/api/profile'), fetchUsage()]);
      if (profRes.ok) {
        const { data: updated } = await profRes.json();
        if (updated) {
          profile = { ...profile, ...updated };
        }
      }
      return profile.plan_tier === 'pro' || Boolean(usage?.is_pro);
    } catch {
      return false;
    }
  }

  async function checkServerHealth() {
    try {
      const res = await fetch('/api/ping');
      const result = await res.json();
      if (res.ok && result.status === 'online') {
        serverStatus = 'online';
        serverMessage = result.message || 'AI Aktif';
      } else {
        serverStatus = 'offline';
        serverMessage = result.error || 'AI bermasalah';
      }
    } catch {
      serverStatus = 'offline';
      serverMessage = 'Server tidak terjangkau';
    }
  }

  async function toggleTheme() {
    const nextTheme = profile.ui_theme === 'dark' ? 'light' : 'dark';
    profile.ui_theme = nextTheme;
    await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ui_theme: nextTheme })
    });
  }

  async function saveProfile() {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        display_name: profile.display_name,
        assistant_name: profile.assistant_name,
        timezone: profile.timezone,
        morning_briefing_time: profile.morning_briefing_time,
        evening_briefing_time: profile.evening_briefing_time,
        weekly_recap_day: Number(profile.weekly_recap_day),
        custom_personality_prompt: profile.custom_personality_prompt,
        ai_provider: profile.ai_provider,
        preferred_model: profile.preferred_model,
        ui_theme: profile.ui_theme,
        telegram_chat_id: profile.telegram_chat_id?.trim() || null,
        telegram_enabled: Boolean(profile.telegram_enabled),
        web_push_enabled: Boolean(profile.web_push_enabled)
      })
    });
    const { data: updated, error } = await res.json();
    if (error) {
      showToast('⚠️ Gagal menyimpan pengaturan.', 'error');
    } else if (updated) {
      profile = { ...profile, ...updated };
      showToast('✨ Pengaturan tersimpan & tersinkron!', 'success');
    }
  }

  async function testNotificationChannel(
    channel: 'telegram' | 'web_push'
  ): Promise<{ ok: boolean; message: string }> {
    try {
      const res = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          telegram_chat_id: profile.telegram_chat_id?.trim() || undefined
        })
      });
      const result = await res.json();
      if (result.success) {
        return { ok: true, message: result.message || 'Notifikasi tes berhasil dikirim!' };
      }
      return { ok: false, message: result.error || 'Gagal mengirim notifikasi tes.' };
    } catch {
      return { ok: false, message: 'Gagal menghubungi server notifikasi.' };
    }
  }

  async function sendMessage(overrideText?: string, forceMode?: 'chat' | 'extract_preview') {
    const text = (overrideText ?? inputMessage).trim();
    if (!text) return;

    const mode = forceMode ?? (pasteMode ? 'extract_preview' : 'chat');
    const inputMode = mode === 'extract_preview' ? 'paste' : isListening ? 'voice' : 'text';

    if (!overrideText) {
      inputMessage = '';
      pasteMode = false;
    }

    chatHistory = [...chatHistory, { role: 'user', input_mode: inputMode, content: text }];
    isLoading = true;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({ mode, message: text, input_mode: inputMode })
      });
      const result = await res.json();

      if (result.success) {
        chatHistory = [
          ...chatHistory,
          {
            role: 'assistant',
            content: result.reply,
            action_taken: result.action_taken,
            affected_task_ids: Array.isArray(result.affected_task_ids) ? result.affected_task_ids : []
          }
        ];
        if (result.mode === 'extract_preview' && Array.isArray(result.preview_tasks)) {
          pendingPreview = result.preview_tasks;
        } else if (result.action_taken !== 'chat') {
          await fetchTasks();
        }
        if (result.usage) {
          usage = result.usage as UsageSummary;
        } else {
          await fetchUsage();
        }
      } else {
        chatHistory = [
          ...chatHistory,
          { role: 'assistant', content: `⚠️ ${result.error || result.reply || 'Terjadi kesalahan.'}` }
        ];
        if (result.code === 'QUOTA_EXCEEDED') {
          showToast('Kuota AI harian habis.', 'error', {
            label: 'Upgrade Pro',
            action: () => (showUpgrade = true)
          });
        }
      }
    } catch {
      chatHistory = [
        ...chatHistory,
        { role: 'assistant', content: '⚠️ Gagal menghubungi server AI.' }
      ];
    }

    isLoading = false;
  }

  async function savePreviewTasks() {
    const selected = pendingPreview.filter((t) => t.selected !== false && t.title.trim());
    if (selected.length === 0) return;

    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(selected)
    });
    const { data: created, error } = await res.json();
    if (error) {
      showToast('⚠️ Gagal menyimpan tugas dari preview.', 'error');
      return;
    }

    pendingPreview = [];
    await fetchTasks();
    showToast(`✅ ${created?.length || selected.length} tugas berhasil ditambahkan!`, 'success');
  }

  async function clearChatHistory() {
    const ok = await askConfirm('Hapus seluruh riwayat percakapan dengan asisten?');
    if (!ok) return;
    await fetch('/api/messages', { method: 'DELETE' });
    chatHistory = [];
    pendingPreview = [];
    showToast('Riwayat chat dibersihkan.', 'info');
  }

  async function openTaskModal(task: Task) {
    selectedTask = task;
    taskLogs = [];
    if (!task.id) return;
    const res = await fetch(`/api/logs?taskId=${task.id}`);
    const { data: rows, error } = await res.json();
    if (!error && rows) taskLogs = rows;
  }

  function openAddForm() {
    formTask = {
      title: '',
      status: 'todo',
      priority: 'medium',
      project_or_client: '',
      requester: '',
      notes: '',
      tags: '',
      links: [{ title: '', url: '' }],
      start_date: '',
      due_date: ''
    };
    isEditing = false;
    showForm = true;
  }

  function openEditForm(taskToEdit: Task | null = null, event: Event | null = null) {
    if (event) event.stopPropagation();
    const target = taskToEdit || selectedTask;
    if (!target) return;

    const parsedLinks = Array.isArray(target.external_links)
      ? target.external_links.map((l) => (typeof l === 'string' ? { title: 'Link', url: l } : l))
      : [];

    formTask = {
      id: target.id,
      title: target.title || '',
      status: target.status || 'todo',
      priority: target.priority || 'medium',
      project_or_client: target.project_or_client || '',
      requester: target.requester || '',
      notes: target.notes || '',
      tags: target.tags ? target.tags.join(', ') : '',
      links: parsedLinks,
      start_date: toTzDateTimeInput(target.start_date, profile.timezone),
      due_date: toTzDateTimeInput(target.due_date, profile.timezone)
    };
    isEditing = true;
    showForm = true;
    selectedTask = null;
  }

  async function saveManual() {
    if (!formTask.title.trim()) {
      showToast('⚠️ Judul tugas tidak boleh kosong!', 'error');
      return;
    }

    const validLinks = formTask.links.filter((l) => l.url && l.url.trim() !== '');
    const payload = {
      title: formTask.title.trim(),
      status: formTask.status,
      priority: formTask.priority,
      project_or_client: formTask.project_or_client.trim() || null,
      requester: formTask.requester.trim() || null,
      notes: formTask.notes,
      tags: formTask.tags ? formTask.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      external_links: validLinks,
      start_date: fromTzDateTimeInput(formTask.start_date, profile.timezone),
      due_date: fromTzDateTimeInput(formTask.due_date, profile.timezone)
    };

    if (isEditing && formTask.id) {
      await fetch('/api/tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: formTask.id, payload })
      });
    } else {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    showForm = false;
    await fetchTasks();
    showToast('✅ Tugas tersimpan.', 'success');
  }

  async function updateTaskStatusOptimistic(task: Task, newStatus: string, label: string) {
    if (!task.id || task.status === newStatus) return;
    const prevStatus = task.status;
    task.status = newStatus;
    tasks = [...tasks];

    const res = await fetch('/api/tasks', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: task.id, payload: { status: newStatus } })
    });
    const { error } = await res.json();

    if (error) {
      task.status = prevStatus;
      tasks = [...tasks];
      showToast('⚠️ Gagal memperbarui status.', 'error');
      return;
    }

    await fetchTasks();
    showToast(`${label}: "${task.title}"`, 'success', {
      label: 'Undo',
      action: async () => {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: task.id, payload: { status: prevStatus } })
        });
        await fetchTasks();
      }
    });
  }

  function quickArchive(task: Task, event: Event | null = null) {
    if (event) event.stopPropagation();
    if (selectedTask?.id === task.id) selectedTask = null;
    updateTaskStatusOptimistic(task, 'archived', 'Diarsipkan');
  }

  async function postponeTomorrow(task: Task) {
    if (!task.id) return;
    const tz = profile.timezone || 'Asia/Jakarta';
    const prevDueDate = task.due_date ?? null;
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrowYmd = toTzDateTimeInput(tomorrow.toISOString(), tz).slice(0, 10);
    const timePart = prevDueDate ? toTzDateTimeInput(prevDueDate, tz).slice(11, 16) : '17:00';
    const nextDueDate = `${tomorrowYmd}T${timePart}:00${getTzOffset(tz)}`;

    task.due_date = nextDueDate;
    tasks = [...tasks];

    const res = await fetch('/api/tasks', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: task.id, payload: { due_date: nextDueDate } })
    });
    const { error } = await res.json();

    if (error) {
      task.due_date = prevDueDate;
      tasks = [...tasks];
      showToast('⚠️ Gagal mengundur deadline.', 'error');
      return;
    }

    await fetchTasks();
    showToast(`Diundur ke besok: "${task.title}"`, 'success', {
      label: 'Undo',
      action: async () => {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: task.id, payload: { due_date: prevDueDate } })
        });
        await fetchTasks();
      }
    });
  }

  async function testAiConnection(params: {
    ai_provider: UserProfile['ai_provider'];
    preferred_model: string;
    apiKey: string;
  }): Promise<{ ok: boolean; message: string }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (params.apiKey.trim()) headers['x-byok-api-key'] = params.apiKey.trim();

      const res = await fetch('/api/test-ai', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ai_provider: params.ai_provider,
          preferred_model: params.preferred_model
        })
      });
      const result = await res.json();
      if (res.ok && result.success) {
        return {
          ok: true,
          message: `✅ Terhubung ke ${String(result.provider).toUpperCase()} (${result.model}) ${result.usingByok ? 'via BYOK' : 'via Hosted'}`
        };
      }
      return { ok: false, message: `❌ ${result.error || 'Koneksi AI gagal.'}` };
    } catch {
      return { ok: false, message: '❌ Gagal menghubungi server AI.' };
    }
  }

  async function hardDelete(task: Task, event: Event | null = null) {
    if (event) event.stopPropagation();
    const ok = await askConfirm(`Hapus permanen tugas "${task.title}"? Data akan lenyap selamanya.`);
    if (!ok) return;

    await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'single', id: task.id })
    });
    if (selectedTask?.id === task.id) selectedTask = null;
    await fetchTasks();
  }

  async function deleteSelectedArchives() {
    if (selectedArchiveIds.length === 0) return;
    const ok = await askConfirm(`Hapus permanen ${selectedArchiveIds.length} tugas terpilih?`);
    if (!ok) return;

    await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'bulk', ids: selectedArchiveIds })
    });
    selectedArchiveIds = [];
    await fetchTasks();
  }

  async function deleteAllArchives() {
    if (archivedTasks.length === 0) return;
    const ok = await askConfirm('Kosongkan seluruh arsip secara permanen?');
    if (!ok) return;

    await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'empty_archive' })
    });
    selectedArchiveIds = [];
    await fetchTasks();
  }

  async function deleteArchivesByDate() {
    if (!deleteBeforeDate) return;
    const ok = await askConfirm(`Hapus permanen arsip sebelum tanggal ${deleteBeforeDate}?`);
    if (!ok) return;

    await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'by_date', date: new Date(deleteBeforeDate).toISOString() })
    });
    await fetchTasks();
  }

  function handleDragStart(e: DragEvent, task: Task) {
    draggedTask = task;
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    const target = e.currentTarget as HTMLElement | null;
    setTimeout(() => target?.classList.add('dragging'), 0);
  }

  function handleDragEnd(e: DragEvent) {
    (e.currentTarget as HTMLElement | null)?.classList.remove('dragging');
    draggedTask = null;
  }

  async function handleDrop(e: DragEvent, newStatus: string) {
    e.preventDefault();
    if (!draggedTask || draggedTask.status === newStatus) return;
    const moved = draggedTask;
    draggedTask = null;
    await updateTaskStatusOptimistic(moved, newStatus, `Dipindah ke ${newStatus.toUpperCase()}`);
  }

  async function triggerBriefing(type: BriefingType) {
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({ mode: 'briefing', briefing_type: type })
      });
      const result = await res.json();
      if (result.success) {
        if (result.usage) {
          usage = result.usage as UsageSummary;
          await fetchBriefings();
        } else {
          await Promise.all([fetchBriefings(), fetchUsage()]);
        }
        showToast('✨ Briefing baru siap dibaca di panel Briefing.', 'info');
      } else if (result.code === 'QUOTA_EXCEEDED') {
        showToast(result.error || 'Kuota briefing paket Free sudah terpakai.', 'error', {
          label: 'Upgrade Pro',
          action: () => (showUpgrade = true)
        });
      } else {
        showToast(`⚠️ ${result.error || 'Gagal membuat briefing.'}`, 'error');
      }
    } catch {
      showToast('⚠️ Gagal menghubungi server AI.', 'error');
    }
  }

  async function generateReport(params: {
    scope: 'today' | 'week' | 'all_active' | 'client';
    client_filter: string;
    save_to_history: boolean;
  }) {
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({ mode: 'report', report_options: params })
      });
      const result = await res.json();
      if (result.success) {
        if (params.save_to_history) await fetchBriefings();
        return { title: result.title, wa_text: result.wa_text, email_text: result.email_text };
      }
      showToast(`⚠️ ${result.error || 'Gagal membuat laporan.'}`, 'error');
    } catch {
      showToast('⚠️ Gagal menghubungi server AI.', 'error');
    }
    return null;
  }

  function getLocalDateAndHHMM(date: Date, timeZone: string): { dateStr: string; hhmm: string } {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timeZone || 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(date);
      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      const hour = map.hour === '24' ? '00' : map.hour;
      return { dateStr: `${map.year}-${map.month}-${map.day}`, hhmm: `${hour}:${map.minute}` };
    } catch {
      return { dateStr: date.toISOString().slice(0, 10), hhmm: date.toTimeString().slice(0, 5) };
    }
  }

  function hasBriefingToday(type: BriefingType): boolean {
    const tz = profile.timezone || 'Asia/Jakarta';
    const todayStr = getLocalDateAndHHMM(new Date(), tz).dateStr;
    return briefings.some(
      (b) => b.type === type && getLocalDateAndHHMM(new Date(b.created_at), tz).dateStr === todayStr
    );
  }

  function checkBriefingTime() {
    if (serverStatus === 'offline') return;
    const tz = profile.timezone || 'Asia/Jakarta';
    const { hhmm } = getLocalDateAndHHMM(new Date(), tz);
    const morning = profile.morning_briefing_time.slice(0, 5);
    const evening = profile.evening_briefing_time.slice(0, 5);

    if (hhmm >= morning && hhmm < '12:00' && !hasBriefingToday('morning_briefing')) {
      triggerBriefing('morning_briefing');
    } else if (hhmm >= evening && hhmm < '23:59' && !hasBriefingToday('evening_briefing')) {
      triggerBriefing('evening_briefing');
    }
  }

  async function markAllBriefingsRead() {
    briefings = briefings.map((b) => ({ ...b, is_read: true }));
    await fetch('/api/briefings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true })
    });
  }

  async function deleteBriefings(payload: { type: 'single' | 'bulk' | 'all'; id?: string; ids?: string[] }) {
    await fetch('/api/briefings', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    await fetchBriefings();
  }

  function exportToCSV() {
    if (tasks.length === 0) {
      showToast('⚠️ Tidak ada tugas untuk diexport!', 'error');
      return;
    }
    const headers = ['Title', 'Status', 'Priority', 'Client', 'Requester', 'Start Date', 'Due Date', 'Notes'];
    const rows = tasks.map((t) =>
      [
        `"${t.title || ''}"`,
        `"${t.status || ''}"`,
        `"${t.priority || ''}"`,
        `"${t.project_or_client || ''}"`,
        `"${t.requester || ''}"`,
        `"${t.start_date || ''}"`,
        `"${t.due_date || ''}"`,
        `"${(t.notes || '').replace(/"/g, '""')}"`
      ].join(',')
    );

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `tugas_asisten_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('✨ Data berhasil diexport ke CSV!', 'success');
  }

  function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result || '');
        resolve(dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl);
      };
      reader.onerror = () => reject(new Error('Gagal membaca rekaman audio.'));
      reader.readAsDataURL(blob);
    });
  }

  async function toggleMediaRecorderFallback() {
    if (isListening && mediaRecorder) {
      mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('⚠️ Perangkat/browser tidak mendukung perekam suara.', 'error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      audioChunks = [];
      mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunks.push(ev.data);
      };

      mediaRecorder.onstop = async () => {
        isListening = false;
        stream.getTracks().forEach((t) => t.stop());

        const blob = new Blob(audioChunks, { type: mediaRecorder?.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        isTranscribing = true;
        try {
          const base64 = await blobToBase64(blob);
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: buildAiHeaders(),
            body: JSON.stringify({
              audio_base64: base64,
              mime_type: blob.type || 'audio/webm',
              ai_provider: profile.ai_provider
            })
          });
          const result = await res.json();
          if (result.success && result.transcript) {
            inputMessage = inputMessage ? `${inputMessage} ${result.transcript}` : result.transcript;
          } else {
            showToast(`⚠️ ${result.error || 'Gagal mentranskrip suara.'}`, 'error');
          }
        } catch {
          showToast('⚠️ Gagal mengirim audio ke server.', 'error');
        } finally {
          isTranscribing = false;
        }
      };

      mediaRecorder.start();
      isListening = true;
    } catch {
      isListening = false;
      showToast('⚠️ Izin mikrofon ditolak atau tidak tersedia.', 'error');
    }
  }

  function toggleVoiceInput() {
    if (recognition) {
      if (isListening) {
        recognition.stop();
      } else {
        inputMessage = '';
        recognition.start();
      }
      return;
    }

    toggleMediaRecorderFallback();
  }

  function handleGlobalKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      activeView = 'assistant';
      assistantHubRef?.focusComposer();
    } else if (e.key === 'Escape') {
      showHiddenPanel = false;
      showNotifications = false;
      showSettings = false;
      showReportModal = false;
      showForm = false;
      selectedTask = null;
    }
  }

  onMount(() => {
    const savedKeys =
      localStorage.getItem('hava_byok_keys') ?? localStorage.getItem('byuti_byok_keys');
    if (savedKeys) {
      try {
        byokKeys = { ...byokKeys, ...JSON.parse(savedKeys) };
      } catch {
        // abaikan JSON rusak
      }
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.lang = 'id-ID';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onstart = () => { isListening = true; };
      recognition.onend = () => { isListening = false; };
      recognition.onresult = (event: any) => {
        inputMessage = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join('');
      };
      recognition.onerror = () => { isListening = false; };
    }

    const initApp = async () => {
      isFetchingData = true;
      await Promise.all([fetchTasks(), fetchMessages(), fetchBriefings(), fetchUsage(), checkServerHealth()]);
      isFetchingData = false;
      checkBriefingTime();

      if (typeof localStorage !== 'undefined' && !localStorage.getItem(getTourStorageKey())) {
        setTimeout(() => {
          if (activeView === 'assistant') showTour = true;
        }, 380);
      }
    };

    initApp();

    const healthTimer = setInterval(checkServerHealth, 30000);
    const briefingTimer = setInterval(checkBriefingTime, 60000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        currentHour = new Date().getHours();
        checkBriefingTime();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(healthTimer);
      clearInterval(briefingTimer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  });
</script>

<svelte:head>
  <title>{profile.assistant_name} — Asisten Tugas Harian</title>
</svelte:head>

<svelte:window onkeydown={handleGlobalKeydown} />

<div class="app-shell">
  <header class="topbar">
    <div class="brand-area">
      <a href="/" class="brand-badge-link" data-tooltip="Beranda Hava" data-tooltip-pos="bottom-start" aria-label="Beranda Hava">
        <BrandLogo size={30} showText={false} />
      </a>
      <div>
        <div class="greeting">{dynamicGreeting}, {profile.display_name}</div>
        <div class="greeting-sub tabular-nums">{activeTasks.length} tugas aktif</div>
      </div>
    </div>

    <nav class="view-tabs" aria-label="Navigasi tampilan">
      <button class:active={activeView === 'assistant'} onclick={() => (activeView = 'assistant')}>
        <Icon name="sparkle" />
        <span>Assistant</span>
      </button>
      <button
        class:active={activeView === 'board'}
        data-tour="board-tab"
        onclick={() => (activeView = 'board')}
      >
        <Icon name="kanban" />
        <span>Board</span>
      </button>
    </nav>

    <div class="topbar-actions">
      <button
        type="button"
        class="tier-pill tabular-nums"
        class:pro={profile.plan_tier === 'pro' || Boolean(usage?.is_pro)}
        onclick={() => (showUpgrade = true)}
        data-tooltip={profile.plan_tier === 'pro'
          ? 'Status Hava Pro Selamanya'
          : 'Lihat kuota & Upgrade ke Pro Selamanya (Rp29.000)'}
      >
        {#if profile.plan_tier === 'pro' || usage?.is_pro}
          ✨ Pro
        {:else if usage}
          Free · {usage.chat_used}/{usage.chat_limit}
        {:else}
          Upgrade Pro
        {/if}
      </button>
      <button
        class="icon-btn"
        onclick={toggleTheme}
        data-tooltip={profile.ui_theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
        aria-label="Ganti tema Light / Dark"
      >
        <Icon name={profile.ui_theme === 'dark' ? 'sun' : 'moon'} />
      </button>
      <button
        class="icon-btn relative"
        onclick={() => (showNotifications = true)}
        data-tooltip="Briefing & Laporan"
        aria-label="Briefing & Laporan"
      >
        <Icon name="bell" />
        {#if unreadCount > 0}<span class="badge-dot"></span>{/if}
      </button>
      <button
        class="icon-btn"
        onclick={() => (showHiddenPanel = true)}
        data-tooltip="Pending & Arsip"
        aria-label="Pending & Arsip"
      >
        <Icon name="archive" />
      </button>
      <button
        class="icon-btn"
        onclick={exportToCSV}
        data-tooltip="Export ke CSV"
        aria-label="Export ke CSV"
      >
        <Icon name="download" />
      </button>
      <button
        class="icon-btn"
        onclick={startTour}
        data-tooltip="Panduan singkat"
        aria-label="Panduan singkat"
      >
        <span class="help-q" aria-hidden="true">?</span>
      </button>
      <button
        class="icon-btn"
        onclick={() => (showSettings = true)}
        data-tooltip="Pengaturan & BYOK"
        aria-label="Pengaturan & BYOK"
      >
        <Icon name="gear" />
      </button>
      <form method="POST" action="/auth/logout">
        <button
          class="icon-btn"
          type="submit"
          data-tooltip="Keluar"
          data-tooltip-pos="bottom-end"
          aria-label="Keluar"
        >
          <Icon name="logout" />
        </button>
      </form>
    </div>
  </header>

  <main class="main-content">
    {#if isFetchingData}
      <SkeletonWorkspace />
    {:else if activeView === 'assistant'}
      <div class="assistant-grid">
        <AssistantHub
          bind:this={assistantHubRef}
          assistantName={profile.assistant_name}
          aiProvider={profile.ai_provider}
          {usingByok}
          {tasks}
          {chatHistory}
          bind:inputMessage
          bind:pasteMode
          {isLoading}
          {isListening}
          {isTranscribing}
          {serverStatus}
          {serverMessage}
          bind:pendingPreview
          onSend={sendMessage}
          onToggleVoice={toggleVoiceInput}
          onSavePreview={savePreviewTasks}
          onDismissPreview={() => (pendingPreview = [])}
          onOpenReport={() => (showReportModal = true)}
          onClearChat={clearChatHistory}
          onSelectTask={openTaskModal}
          onOpenBoard={() => (activeView = 'board')}
        />

        <UrgencyRadar
          {tasks}
          onSelectTask={openTaskModal}
          onMarkDone={(task) => updateTaskStatusOptimistic(task, 'done', 'Selesai')}
          onSetDoing={(task) => updateTaskStatusOptimistic(task, 'doing', 'Mulai dikerjakan')}
          onPostponeTomorrow={postponeTomorrow}
          onAddManual={openAddForm}
          onOpenBoard={() => (activeView = 'board')}
        />
      </div>
    {:else}
      <BoardView
        {tasks}
        onSelectTask={openTaskModal}
        onEditTask={openEditForm}
        onArchiveTask={quickArchive}
        onHardDeleteTask={hardDelete}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDropColumn={handleDrop}
        onAddManual={openAddForm}
      />
    {/if}
  </main>
</div>

<StorageDrawer
  bind:open={showHiddenPanel}
  {pendingTasks}
  {archivedTasks}
  bind:selectedArchiveIds
  bind:deleteBeforeDate
  onSelectTask={openTaskModal}
  onEditTask={openEditForm}
  onArchiveTask={quickArchive}
  onHardDeleteTask={hardDelete}
  onDeleteSelected={deleteSelectedArchives}
  onDeleteAll={deleteAllArchives}
  onDeleteByDate={deleteArchivesByDate}
/>

<NotificationsDrawer
  bind:open={showNotifications}
  {briefings}
  {unreadCount}
  onMarkAllRead={markAllBriefingsRead}
  onDeleteSelected={(ids) => deleteBriefings({ type: 'bulk', ids })}
  onDeleteAll={() => deleteBriefings({ type: 'all' })}
  onDeleteSingle={(id) => deleteBriefings({ type: 'single', id })}
/>

<TaskDetailModal
  task={selectedTask}
  {taskLogs}
  onClose={() => (selectedTask = null)}
  onEdit={() => openEditForm()}
  onArchive={(task) => quickArchive(task)}
/>

<TaskFormModal bind:open={showForm} {isEditing} bind:formTask onSave={saveManual} />

<ReportGeneratorModal
  bind:open={showReportModal}
  {availableClients}
  onGenerate={generateReport}
  onNotify={(msg, type) => showToast(msg, type)}
/>

<SettingsModal
  bind:open={showSettings}
  bind:profile
  bind:byokKeys
  {usage}
  onSaveProfile={saveProfile}
  onTestBriefing={triggerBriefing}
  onTestAiConnection={testAiConnection}
  onTestNotification={testNotificationChannel}
  onOpenUpgrade={() => (showUpgrade = true)}
/>

<UpgradeModal
  bind:open={showUpgrade}
  {profile}
  {usage}
  onRefreshPlan={refreshPlanStatus}
/>

<OnboardingTour bind:open={showTour} onFinish={finishTour} />

<ConfirmToast {confirmState} {toasts} onDismissToast={dismissToast} />

<style>
  .app-shell {
    width: 100%;
    max-width: 1380px;
    margin: 0 auto;
    padding: 18px 24px 28px;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .brand-area {
    display: flex;
    align-items: center;
    gap: 11px;
  }

  .brand-badge-link {
    display: inline-flex;
    text-decoration: none;
    flex-shrink: 0;
  }

  .greeting {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }

  .greeting-sub {
    font-size: 12.5px;
    color: var(--text-faint);
    margin-top: 2px;
  }

  .view-tabs {
    display: inline-flex;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 11px;
    padding: 3px;
    gap: 3px;
  }

  .view-tabs button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 13px;
    border-radius: 8px;
    border: none;
    background: transparent;
    color: var(--text-soft);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  .view-tabs button.active {
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow-sm);
  }

  .view-tabs :global(svg) { width: 14px; height: 14px; }

  .topbar-actions {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .icon-btn {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-soft);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .icon-btn:hover { background: var(--surface-subtle); color: var(--text); }
  .icon-btn :global(svg) { width: 16px; height: 16px; }
  .icon-btn.relative { position: relative; }
  .help-q { font-size: 14px; font-weight: 800; line-height: 1; }

  .tier-pill {
    height: 36px;
    padding: 0 11px;
    border-radius: 10px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .tier-pill:hover {
    background: var(--surface-subtle);
    border-color: var(--accent);
  }

  .tier-pill.pro {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }

  .badge-dot {
    position: absolute;
    top: 7px;
    right: 7px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--danger);
    box-shadow: 0 0 0 2px var(--surface);
  }

  .assistant-grid {
    display: grid;
    grid-template-columns: 1.45fr 1fr;
    gap: 18px;
    align-items: start;
  }

  @media (max-width: 960px) {
    .app-shell { padding: 14px 14px 20px; }
    .assistant-grid {
      grid-template-columns: 1fr;
    }
    .assistant-grid > :global(:last-child) {
      order: -1;
    }
  }
</style>
