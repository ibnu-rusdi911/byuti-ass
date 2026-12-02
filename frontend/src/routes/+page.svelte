<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import TaskCard from '$lib/components/TaskCard.svelte';
  import ChatDock from '$lib/components/ChatDock.svelte';
  import TaskDetailModal from '$lib/components/TaskDetailModal.svelte';
  import TaskFormModal from '$lib/components/TaskFormModal.svelte';
  import StorageDrawer from '$lib/components/StorageDrawer.svelte';
  import NotificationsDrawer from '$lib/components/NotificationsDrawer.svelte';
  import SettingsModal from '$lib/components/SettingsModal.svelte';
  import ConfirmToast from '$lib/components/ConfirmToast.svelte';
  import type {
    ChatMessage,
    ConfirmState,
    NotificationItem,
    ServerStatus,
    Task,
    TaskFormState,
    TaskLog,
    ToastMsg,
    UserSettings
  } from '$lib/types';

  // ==== STATE UTAMA ====
  let tasks = $state<Task[]>([]);
  let chatHistory = $state<ChatMessage[]>([{ role: 'bot', text: 'Halo bos! Ada tugas apa hari ini?' }]);
  let inputMessage = $state<string>('');
  let isLoading = $state<boolean>(false);
  let isFetchingData = $state<boolean>(true);
  let currentHour = $state<number>(new Date().getHours());
  let activeTab = $state<string>('todo');
  let chatOpen = $state<boolean>(false);

  let selectedTask = $state<Task | null>(null);
  let taskLogs = $state<TaskLog[]>([]);

  let selectedTag = $state<string>('');
  let showForm = $state<boolean>(false);
  let isEditing = $state<boolean>(false);
  let formTask = $state<TaskFormState>({
    title: '',
    status: 'todo',
    priority: 'medium',
    notes: '',
    tags: '',
    links: [],
    start_date: '',
    due_date: '',
    end_date: ''
  });

  let showHiddenPanel = $state<boolean>(false);
  let draggedTask = $state<Task | null>(null);
  let selectedArchiveIds = $state<Array<string | number>>([]);
  let deleteBeforeDate = $state<string>('');

  let isListening = $state<boolean>(false);
  let recognition: any;

  let userSettings = $state<UserSettings>({
    userName: 'Bos',
    assistantName: 'Asisten Kanban',
    morningTime: '07:00',
    eveningTime: '17:00'
  });
  let notifications = $state<NotificationItem[]>([]);
  let unreadCount = $derived(notifications.filter((n) => !n.isRead).length);
  let showSettings = $state<boolean>(false);
  let showNotifications = $state<boolean>(false);
  let lastBriefing = $state({ morning: '', evening: '' });

  let toasts = $state<ToastMsg[]>([]);
  let confirmState = $state<ConfirmState>({
    isOpen: false,
    message: '',
    onConfirm: null,
    onCancel: null
  });

  let serverStatus = $state<ServerStatus>('checking');
  let serverMessage = $state<string>('Menghubungkan ke server...');

  function statusIs(task: Task, value: string): boolean {
    return (task.status || '').toString().trim().toLowerCase() === value;
  }

  let mainBoardTasks = $derived(
    tasks.filter((t) => statusIs(t, 'todo') || statusIs(t, 'doing') || statusIs(t, 'done'))
  );
  let availableTags = $derived([...new Set(mainBoardTasks.flatMap((t) => t.tags || []))]);
  let filteredMainTasks = $derived(
    selectedTag ? mainBoardTasks.filter((t) => t.tags && t.tags.includes(selectedTag)) : mainBoardTasks
  );

  let todoTasks = $derived(filteredMainTasks.filter((t) => statusIs(t, 'todo')));
  let doingTasks = $derived(filteredMainTasks.filter((t) => statusIs(t, 'doing')));
  let doneTasks = $derived(filteredMainTasks.filter((t) => statusIs(t, 'done')));
  let pendingTasks = $derived(tasks.filter((t) => statusIs(t, 'pending')));
  let archivedTasks = $derived(tasks.filter((t) => statusIs(t, 'archived')));

  let dynamicGreeting = $derived.by(() => {
    if (currentHour >= 3 && currentHour < 11) return 'Selamat Pagi';
    if (currentHour >= 11 && currentHour < 15) return 'Selamat Siang';
    if (currentHour >= 15 && currentHour < 19) return 'Selamat Sore';
    return 'Selamat Malam';
  });

  function showToast(message: string, type: 'info' | 'error' | 'success' = 'info') {
    const id = Date.now();
    toasts = [...toasts, { id, message, type }];
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id);
    }, 3000);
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

  function buildTaskContext() {
    return tasks.map((t) => ({
      id: t.id,
      judul: t.title,
      status: t.status,
      prioritas: t.priority,
      tags: t.tags,
      updated_at: t.updated_at,
      deadline: t.due_date ? new Date(t.due_date).toLocaleDateString('id-ID') : 'tidak ada'
    }));
  }

  async function fetchTasks(isInitialLoad: boolean = false) {
    if (isInitialLoad) isFetchingData = true;
    try {
      const res = await fetch('/api/tasks');
      const { data, error } = await res.json();
      if (!error && Array.isArray(data)) tasks = data;
    } catch {
      if (isInitialLoad) showToast('⚠️ Gagal memuat daftar tugas.', 'error');
    } finally {
      if (isInitialLoad) isFetchingData = false;
    }
  }

  async function checkServerHealth() {
    try {
      const res = await fetch('/api/ping');
      const data = await res.json();

      if (res.ok && data.status === 'online') {
        serverStatus = 'online';
        serverMessage = data.message || 'AI Aktif';
      } else {
        serverStatus = 'offline';
        serverMessage = data.error || 'AI bermasalah';
      }
    } catch {
      serverStatus = 'offline';
      serverMessage = 'Server tidak terjangkau';
    }
  }

  async function openTaskModal(task: Task) {
    selectedTask = task;
    taskLogs = [];
    if (!task.id) return;
    const res = await fetch(`/api/logs?taskId=${task.id}`);
    const { data, error } = await res.json();
    if (!error && data) taskLogs = data;
  }

  function closeTaskModal() {
    selectedTask = null;
  }

  async function sendMessage() {
    if (!inputMessage.trim()) return;

    const userText = inputMessage;
    chatHistory = [...chatHistory, { role: 'user', text: userText }];
    inputMessage = '';
    isLoading = true;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          task_context: buildTaskContext(),
          user_name: userSettings.userName,
          assistant_name: userSettings.assistantName
        })
      });
      const data = await res.json();

      if (data.success) {
        chatHistory = [...chatHistory, { role: 'bot', text: data.reply }];
        if (data.action_taken !== 'chat') await fetchTasks();
      } else {
        chatHistory = [...chatHistory, { role: 'bot', text: 'Error: ' + data.error }];
      }
    } catch {
      chatHistory = [...chatHistory, { role: 'bot', text: 'Gagal menghubungi backend.' }];
    }
    isLoading = false;
  }

  function exportToCSV() {
    if (tasks.length === 0) {
      showToast('⚠️ Tidak ada tugas untuk diexport!', 'error');
      return;
    }
    const headers = ['Title', 'Status', 'Priority', 'Start Date', 'Due Date', 'Notes'];
    const rows = tasks.map((t) =>
      [
        `"${t.title || ''}"`,
        `"${t.status || ''}"`,
        `"${t.priority || ''}"`,
        `"${t.start_date || t.start_time || ''}"`,
        `"${t.due_date || ''}"`,
        `"${(t.notes || '').replace(/"/g, '""')}"`
      ].join(',')
    );

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `tugas_kanban_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('✨ Berhasil mengexport data ke CSV!', 'success');
  }

  function openAddForm() {
    formTask = {
      title: '',
      status: 'todo',
      priority: 'medium',
      notes: '',
      tags: '',
      links: [{ title: '', url: '' }],
      start_date: '',
      due_date: '',
      end_date: ''
    };
    isEditing = false;
    showForm = true;
  }

  function openEditForm(taskToEdit: Task | null = null, event: Event | null = null) {
    if (event) event.stopPropagation();
    const targetTask = taskToEdit || selectedTask;
    if (!targetTask) return;

    const parsedLinks = Array.isArray(targetTask.external_links)
      ? targetTask.external_links.map((l) => (typeof l === 'string' ? { title: 'Link Referensi', url: l } : l))
      : [];

    const startValue = targetTask.start_date || targetTask.start_time || '';

    formTask = {
      id: targetTask.id,
      title: targetTask.title || '',
      status: targetTask.status || 'todo',
      priority: targetTask.priority || 'medium',
      notes: targetTask.notes || '',
      tags: targetTask.tags ? targetTask.tags.join(', ') : '',
      links: parsedLinks,
      start_date: startValue ? startValue.slice(0, 16) : '',
      due_date: targetTask.due_date ? targetTask.due_date.slice(0, 16) : '',
      end_date: targetTask.end_date ? targetTask.end_date.slice(0, 16) : ''
    };
    isEditing = true;
    showForm = true;
    closeTaskModal();
  }

  async function saveManual() {
    if (!formTask.title || formTask.title.trim() === '') {
      showToast('⚠️ Judul tugas tidak boleh kosong!', 'error');
      return;
    }
    const validLinks = formTask.links.filter((l) => l.url && l.url.trim() !== '');
    const payload = {
      title: formTask.title.trim(),
      status: formTask.status,
      priority: formTask.priority,
      notes: formTask.notes,
      tags: formTask.tags ? formTask.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      external_links: validLinks,
      start_date: formTask.start_date ? new Date(formTask.start_date).toISOString() : null,
      due_date: formTask.due_date ? new Date(formTask.due_date).toISOString() : null,
      end_date: formTask.end_date ? new Date(formTask.end_date).toISOString() : null
    };

    if (isEditing) {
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
  }

  async function quickDelete(task: Task, event: Event | null = null) {
    if (event) event.stopPropagation();
    const ok = await askConfirm(`Yakin ingin mengarsipkan tugas "${task.title}"?`);
    if (!ok) return;

    await fetch('/api/tasks', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: task.id, payload: { status: 'archived' } })
    });
    if (selectedTask && selectedTask.id === task.id) closeTaskModal();
    await fetchTasks();
  }

  function handleDragStart(e: DragEvent, task: Task) {
    draggedTask = task;
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    const target = e.currentTarget as HTMLElement | null;
    setTimeout(() => target?.classList.add('dragging'), 0);
  }

  function handleDragEnd(e: DragEvent) {
    const target = e.currentTarget as HTMLElement | null;
    target?.classList.remove('dragging');
    draggedTask = null;
  }

  async function handleDrop(e: DragEvent, newStatus: string) {
    e.preventDefault();
    if (!draggedTask || draggedTask.status === newStatus) return;

    const previousStatus = draggedTask.status;
    draggedTask.status = newStatus;
    tasks = [...tasks];

    const res = await fetch('/api/tasks', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: draggedTask.id, payload: { status: newStatus } })
    });
    const { error } = await res.json();

    if (error) {
      draggedTask.status = previousStatus;
      tasks = [...tasks];
      showToast('⚠️ Gagal memindahkan tugas.', 'error');
    } else {
      await fetchTasks();
    }
  }

  async function hardDelete(task: Task, event: Event | null = null) {
    if (event) event.stopPropagation();
    const ok = await askConfirm(`HAPUS PERMANEN tugas "${task.title}"? Data akan lenyap selamanya.`);
    if (!ok) return;

    await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'single', id: task.id })
    });
    if (selectedTask && selectedTask.id === task.id) closeTaskModal();
    await fetchTasks();
  }

  async function deleteSelectedArchives() {
    if (selectedArchiveIds.length === 0) return;
    const ok = await askConfirm(`HAPUS PERMANEN ${selectedArchiveIds.length} tugas terpilih dari database?`);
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
    const ok = await askConfirm('Yakin ingin MENGOSONGKAN SELURUH ARSIP secara permanen?');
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
    const ok = await askConfirm(`Hapus permanen semua tugas arsip yang dibuat sebelum tanggal ${deleteBeforeDate}?`);
    if (!ok) return;

    const targetDate = new Date(deleteBeforeDate).toISOString();
    await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'by_date', date: targetDate })
    });
    await fetchTasks();
  }

  function toggleVoiceInput() {
    if (!recognition) {
      showToast('⚠️ Maaf, browser kamu tidak mendukung fitur voice input.', 'error');
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      inputMessage = '';
      recognition.start();
    }
  }

  async function triggerAutoBriefing(type: 'pagi' | 'sore') {
    const promptText =
      type === 'pagi'
        ? `SYSTEM_AUTO_BRIEFING: Ini briefing Pagi. Berikan sapaan selamat pagi yang menyemangati kepada ${userSettings.userName}. Fokus bacakan tugas-tugas yang berstatus 'todo' atau 'doing' yang bisa dikerjakan hari ini, beserta informasi deadline-nya jika ada. Jangan buat/update data.`
        : `SYSTEM_AUTO_BRIEFING: Ini briefing Sore. Berikan sapaan selamat sore kepada ${userSettings.userName}, dan berikan ringkasan tugas yang masih belum selesai serta tugas apa saja yang perlu disiapkan untuk besok. Jangan buat/update data.`;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptText,
          task_context: buildTaskContext(),
          user_name: userSettings.userName,
          assistant_name: userSettings.assistantName
        })
      });
      const data = await res.json();
      if (data.success) {
        notifications = [
          {
            id: Date.now(),
            title: `Briefing ${type === 'pagi' ? 'Pagi' : 'Sore'} dari ${userSettings.assistantName}`,
            message: data.reply,
            date: new Date().toISOString(),
            isRead: false
          },
          ...notifications
        ];
        showToast(`✨ Briefing ${type} berhasil dimuat!`, 'info');
      }
    } catch {
      showToast('⚠️ Gagal mengambil briefing dari AI.', 'error');
    }
  }

  function checkBriefingTime() {
    const now = new Date();
    const currentTimeStr = now.toTimeString().slice(0, 5);
    const todayStr = now.toLocaleDateString('id-ID');

    if (currentTimeStr >= userSettings.morningTime && currentTimeStr < '12:00') {
      if (lastBriefing.morning !== todayStr) {
        triggerAutoBriefing('pagi');
        lastBriefing.morning = todayStr;
        localStorage.setItem('kanban_briefing_track', JSON.stringify(lastBriefing));
      }
    } else if (currentTimeStr >= userSettings.eveningTime && currentTimeStr < '23:59') {
      if (lastBriefing.evening !== todayStr) {
        triggerAutoBriefing('sore');
        lastBriefing.evening = todayStr;
        localStorage.setItem('kanban_briefing_track', JSON.stringify(lastBriefing));
      }
    }
  }

  $effect(() => {
    localStorage.setItem('kanban_settings', JSON.stringify(userSettings));
  });
  $effect(() => {
    localStorage.setItem('kanban_notifs', JSON.stringify(notifications));
  });

  onMount(() => {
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
      recognition.onerror = (event: any) => {
        console.error('Mic error:', event.error);
        isListening = false;
      };
    }

    const initApp = async () => {
      const savedSettings = localStorage.getItem('kanban_settings');
      if (savedSettings) userSettings = { ...userSettings, ...JSON.parse(savedSettings) };

      const savedNotifs = localStorage.getItem('kanban_notifs');
      if (savedNotifs) {
        notifications = JSON.parse(savedNotifs);
      } else {
        notifications = [
          {
            id: Date.now(),
            title: 'Sistem Diperbarui',
            message: 'Halo! Semua akses database sekarang aman disembunyikan di sisi Server.',
            date: new Date().toISOString(),
            isRead: false
          }
        ];
      }

      const savedTracking = localStorage.getItem('kanban_briefing_track');
      if (savedTracking) lastBriefing = JSON.parse(savedTracking);

      await Promise.all([fetchTasks(true), checkServerHealth()]);
      checkBriefingTime();
    };

    initApp();

    const healthInterval = setInterval(checkServerHealth, 30000);
    const briefingInterval = setInterval(checkBriefingTime, 60000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        currentHour = new Date().getHours();
        checkBriefingTime();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(healthInterval);
      clearInterval(briefingInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  });
</script>

<svelte:head>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <title>AI Personal Assistant | Pengatur Tugas Harian Cerdas</title>
  <meta name="title" content="AI Personal Assistant | Pengatur Tugas Harian Cerdas" />
  <meta
    name="description"
    content="Lebih dari sekadar To-Do List. Ini adalah asisten AI pribadi yang dirancang khusus untuk mengatur, melacak, dan memberikan briefing tugas harian Anda agar lebih produktif."
  />
  <meta
    name="keywords"
    content="AI Personal Assistant, Manajemen Tugas Harian, Asisten Pribadi AI, Daily Task Manager, To-Do List Cerdas, Produktivitas Pribadi, Pengatur Jadwal AI, SvelteKit, AI Briefing"
  />
  <meta name="author" content="Personal AI Assistant" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="AI Personal Assistant | Pengatur Tugas Harian Cerdas" />
  <meta
    property="og:description"
    content="Fokus pada pekerjaan Anda, biarkan asisten AI pribadi yang mengatur prioritas dan jadwal harian. Ruang kerja personal yang 100% aman dan cerdas."
  />
  <meta
    property="og:image"
    content="https://placehold.co/1200x630/2b3350/92e3c4?text=AI+Personal+Assistant"
  />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') chatOpen = false; }} />

<div class="shell">
  <div class="topbar">
    <div>
      <div class="greeting">{dynamicGreeting}, {userSettings.userName}</div>
      <div class="greeting-sub">{doingTasks.length} tugas aktif · {todoTasks.length} menunggu dikerjakan</div>
    </div>
    <div class="topbar-actions">
      <button class="icon-btn" style="position:relative;" onclick={() => (showNotifications = true)} title="Notifikasi">
        <Icon name="bell" />
        {#if unreadCount > 0}<span class="badge-dot"></span>{/if}
      </button>
      <button class="icon-btn" onclick={() => (showSettings = true)} title="Pengaturan">
        <Icon name="gear" />
      </button>
      <button class="icon-btn" onclick={openAddForm} title="Tugas baru">
        <Icon name="plus" />
      </button>
      <button class="icon-btn" onclick={exportToCSV} title="Export ke CSV">
        <Icon name="download" />
      </button>
      <button class="export-pill" onclick={() => (showHiddenPanel = true)}>
        <Icon name="archive" /> <span class="label">Arsip & Pending</span>
      </button>
    </div>
  </div>

  {#if availableTags.length > 0}
    <div class="tag-filters">
      <span class="filter-label">Filter</span>
      <button class="tag-btn" class:active={selectedTag === ''} onclick={() => (selectedTag = '')}>Semua</button>
      {#each availableTags as tag}
        <button class="tag-btn" class:active={selectedTag === tag} onclick={() => (selectedTag = tag)}>#{tag}</button>
      {/each}
    </div>
  {/if}

  <div class="tabs">
    <button class:active={activeTab === 'todo'} onclick={() => (activeTab = 'todo')}>To Do ({todoTasks.length})</button>
    <button class:active={activeTab === 'doing'} onclick={() => (activeTab = 'doing')}>Doing ({doingTasks.length})</button>
    <button class:active={activeTab === 'done'} onclick={() => (activeTab = 'done')}>Done ({doneTasks.length})</button>
  </div>

  {#if isFetchingData}
    <div class="loading-screen">
      <div class="loader-pulse"></div>
      <p>Memuat ruang kerja...</p>
    </div>
  {:else}
    <div class="board">
      <div class="column-card" class:active={activeTab === 'todo'}>
        <div class="column-head">
          <div class="column-head-text">
            <div class="col-title amber-dot">To Do</div>
            <div class="col-sub">{todoTasks.length} menunggu dikerjakan</div>
          </div>
          <span class="count-chip">{todoTasks.length}</span>
        </div>
        <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => handleDrop(e, 'todo')} role="list">
          {#each todoTasks as task (task.id ?? task.title)}
            <TaskCard
              {task}
              onSelect={openTaskModal}
              onEdit={openEditForm}
              onArchive={quickDelete}
              onHardDelete={hardDelete}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            />
          {:else}
            <div class="empty-slot">Belum ada tugas</div>
          {/each}
        </div>
        <div class="column-glow"></div>
      </div>

      <div class="column-card" class:active={activeTab === 'doing'}>
        <div class="column-head">
          <div class="column-head-text">
            <div class="col-title periwinkle-dot">Doing</div>
            <div class="col-sub">Sedang dikerjakan saat ini</div>
          </div>
          <span class="count-chip">{doingTasks.length}</span>
        </div>
        <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => handleDrop(e, 'doing')} role="list">
          {#each doingTasks as task (task.id ?? task.title)}
            <TaskCard
              {task}
              onSelect={openTaskModal}
              onEdit={openEditForm}
              onArchive={quickDelete}
              onHardDelete={hardDelete}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            />
          {:else}
            <div class="empty-slot">Area kerja kosong</div>
          {/each}
        </div>
        <div class="column-glow"></div>
      </div>

      <div class="column-card" class:active={activeTab === 'done'}>
        <div class="column-head">
          <div class="column-head-text">
            <div class="col-title mint-dot">Done</div>
            <div class="col-sub">Selesai baru-baru ini</div>
          </div>
          <span class="count-chip">{doneTasks.length}</span>
        </div>
        <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => handleDrop(e, 'done')} role="list">
          {#each doneTasks as task (task.id ?? task.title)}
            <TaskCard
              {task}
              onSelect={openTaskModal}
              onEdit={openEditForm}
              onArchive={quickDelete}
              onHardDelete={hardDelete}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            />
          {:else}
            <div class="empty-slot">Belum ada tugas</div>
          {/each}
        </div>
        <div class="column-glow"></div>
      </div>
    </div>
  {/if}
</div>

<ChatDock
  bind:chatOpen
  bind:inputMessage
  {chatHistory}
  {isLoading}
  {isListening}
  assistantName={userSettings.assistantName}
  {serverStatus}
  {serverMessage}
  onSend={sendMessage}
  onToggleVoice={toggleVoiceInput}
/>

<StorageDrawer
  bind:open={showHiddenPanel}
  {pendingTasks}
  {archivedTasks}
  bind:selectedArchiveIds
  bind:deleteBeforeDate
  onSelectTask={openTaskModal}
  onEditTask={openEditForm}
  onArchiveTask={quickDelete}
  onHardDeleteTask={hardDelete}
  onDeleteSelected={deleteSelectedArchives}
  onDeleteAll={deleteAllArchives}
  onDeleteByDate={deleteArchivesByDate}
/>

<TaskDetailModal
  task={selectedTask}
  {taskLogs}
  onClose={closeTaskModal}
  onEdit={() => openEditForm()}
  onArchive={(task) => quickDelete(task)}
/>

<TaskFormModal
  bind:open={showForm}
  {isEditing}
  bind:formTask
  onSave={saveManual}
/>

<SettingsModal
  bind:open={showSettings}
  bind:userSettings
  onTestBriefing={triggerAutoBriefing}
/>

<NotificationsDrawer
  bind:open={showNotifications}
  bind:notifications
  {unreadCount}
/>

<ConfirmToast {confirmState} {toasts} />

<style>
  .shell {
    max-width: 1360px;
    margin: 0 auto;
    padding: 34px 40px 150px;
    min-height: 100vh;
    box-sizing: border-box;
  }

  .topbar {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-bottom: 22px;
  }

  .greeting {
    font-family: var(--font-display);
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .greeting-sub {
    font-size: 13px;
    color: var(--text-soft);
    margin-top: 6px;
  }

  .topbar-actions { display: flex; gap: 10px; align-items: center; }

  .icon-btn {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    color: var(--text-soft);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
  }

  .icon-btn:hover { background: var(--glass-strong); color: var(--amber); transform: translateY(-1px); }
  .icon-btn:active { transform: translateY(0); }
  .icon-btn :global(svg) { width: 17px; height: 17px; }

  .badge-dot {
    position: absolute;
    top: 8px;
    right: 8px;
    width: 8px;
    height: 8px;
    background: var(--coral);
    border-radius: 50%;
    box-shadow: 0 0 0 2px #2b3350;
  }

  .export-pill {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 16px;
    height: 38px;
    border-radius: 12px;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    color: var(--text-soft);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
  }

  .export-pill:hover { background: var(--glass-strong); color: var(--text); transform: translateY(-1px); }
  .export-pill:active { transform: translateY(0); }
  .export-pill :global(svg) { width: 15px; height: 15px; flex-shrink: 0; opacity: 0.85; }

  .tag-filters {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 20px;
    padding-right: 40px;
    flex-wrap: nowrap;
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    -ms-overflow-style: none;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(to right, black calc(100% - 40px), transparent 100%);
    mask-image: linear-gradient(to right, black calc(100% - 40px), transparent 100%);
  }

  .tag-filters::-webkit-scrollbar { display: none; }

  .filter-label {
    font-size: 11.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-faint);
    margin-right: 4px;
    flex-shrink: 0;
  }

  .tag-btn {
    font-size: 12px;
    font-weight: 500;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    color: var(--text-soft);
    padding: 6px 12px;
    border-radius: 20px;
    cursor: pointer;
    flex-shrink: 0;
    white-space: nowrap;
  }

  .tag-btn.active { background: var(--glass-strong); color: var(--text); }

  .tabs { display: none; }

  .board {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }

  .column-card {
    background: var(--glass);
    border: 1px solid var(--glass-border);
    border-radius: 26px;
    box-shadow: var(--glass-shadow);
    display: flex;
    flex-direction: column;
    min-height: 200px;
    max-height: calc(100vh - 260px);
    overflow: hidden;
    position: relative;
  }

  .column-head {
    padding: 22px 22px 14px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .column-head-text .col-title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
  }

  .column-head-text .col-sub {
    font-size: 12px;
    color: var(--text-faint);
    margin-top: 3px;
  }

  .col-title.amber-dot::before,
  .col-title.periwinkle-dot::before,
  .col-title.mint-dot::before {
    content: "";
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-right: 8px;
    vertical-align: 2px;
  }

  .col-title.amber-dot::before { background: var(--amber); box-shadow: 0 0 10px var(--amber); }
  .col-title.periwinkle-dot::before { background: var(--periwinkle); box-shadow: 0 0 10px var(--periwinkle); }
  .col-title.mint-dot::before { background: var(--mint); box-shadow: 0 0 10px var(--mint); }

  .count-chip {
    min-width: 26px;
    height: 26px;
    padding: 0 8px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid var(--glass-border);
    font-size: 12px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-soft);
  }

  .task-list {
    flex: 1;
    overflow-y: auto;
    padding: 4px 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    transition: background 0.2s ease;
  }

  .task-list:hover { background: rgba(255, 255, 255, 0.02); }
  .task-list::-webkit-scrollbar { width: 5px; }
  .task-list::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.15); border-radius: 8px; }

  .column-glow {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 70px;
    background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.10));
    pointer-events: none;
    border-radius: 0 0 26px 26px;
  }

  .loading-screen {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 50vh;
    gap: 20px;
    color: var(--text-soft);
    font-size: 14px;
    font-family: var(--font-display);
    font-weight: 500;
    letter-spacing: 0.05em;
  }

  .loader-pulse {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: var(--amber);
    box-shadow: 0 0 20px rgba(244, 184, 118, 0.4);
    animation: pulse-loader 1.5s infinite ease-in-out;
  }

  @media (max-width: 860px) {
    .shell { padding: 22px 18px 150px; }
    .topbar { flex-direction: column; align-items: flex-start; gap: 16px; padding-bottom: 16px; }
    .greeting { font-size: 22px; }
    .export-pill span.label { display: none; }
    .export-pill { padding: 0 12px; }
    .topbar-actions { width: 100%; justify-content: flex-end; }

    .tabs { display: flex; gap: 8px; padding-bottom: 16px; }
    .tabs button {
      font-size: 12.5px;
      font-weight: 600;
      background: var(--glass);
      border: 1px solid var(--glass-border);
      color: var(--text-faint);
      padding: 8px 13px;
      border-radius: 12px;
      cursor: pointer;
    }
    .tabs button.active { color: var(--text); background: var(--glass-strong); }

    .board { grid-template-columns: 1fr; gap: 14px; }
    .column-card { display: none; max-height: none; }
    .column-card.active { display: flex; }
    .task-list { max-height: 60vh; }
  }
</style>
