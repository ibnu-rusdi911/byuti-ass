<script lang="ts">
  import { onMount } from 'svelte';
  import { marked } from 'marked';

  // Mendefinisikan tipe-tipe dasar (bisa diekspor ke types.d.ts nanti kalau mau)
  interface TaskLink { title: string; url: string; }
  interface ChatMessage { role: 'bot' | 'user'; text: string; }
  interface Notification { id: number; title: string; message: string; date: string; isRead: boolean; }
  interface ToastMsg { id: number; message: string; type: 'info' | 'error' | 'success'; }
  // Tipe Task kita buat fleksibel (any) untuk mengakomodir variasi kolom Supabase saat ini
  type Task = Record<string, any>; 

  // ==== STATE UTAMA ====
  let tasks = $state<Task[]>([]);
  let chatHistory = $state<ChatMessage[]>([{ role: 'bot', text: 'Halo bos! Ada tugas apa hari ini?' }]);
  let inputMessage = $state<string>('');
  let isLoading = $state<boolean>(false);
  let isFetchingData = $state<boolean>(true); 
  let currentHour = $state<number>(new Date().getHours());
  let activeTab = $state<string>('todo');

  let chatOpen = $state<boolean>(false);
  function openChat() { chatOpen = true; }
  function closeChat() { chatOpen = false; }

  let selectedTask = $state<Task | null>(null);
  let taskLogs = $state<any[]>([]);

  async function openTaskModal(task: Task) {
    selectedTask = task;
    taskLogs = [];
    const res = await fetch(`/api/logs?taskId=${task.id}`);
    const { data, error } = await res.json();
    if (!error && data) taskLogs = data;
  }

  function closeTaskModal() {
    selectedTask = null;
  }

  function handleInputKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  async function fetchTasks(isInitialLoad: boolean = false) {
    if (isInitialLoad) isFetchingData = true;
    const res = await fetch('/api/tasks');
    const { data, error } = await res.json();
    if (!error) tasks = data;
    if (isInitialLoad) isFetchingData = false;
  }

  onMount(() => {
    fetchTasks();
    checkServerHealth();
    
    // Opsional: Cek rutin setiap 30 detik
    const interval = setInterval(checkServerHealth, 30000);
    return () => clearInterval(interval);
  });

  async function sendMessage() {
    if (!inputMessage.trim()) return;

    chatHistory = [...chatHistory, { role: 'user', text: inputMessage }];
    const userText = inputMessage;
    inputMessage = '';
    isLoading = true;

    const contextTasks = tasks.map(t => ({
      judul: t.title, status: t.status, prioritas: t.priority, tags: t.tags,
      updated_at: t.updated_at, deadline: t.due_date ? new Date(t.due_date).toLocaleDateString('id-ID') : 'tidak ada'
    }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: userText, task_context: contextTasks, 
          user_name: userSettings.userName, assistant_name: userSettings.assistantName
        })
      });
      const data = await res.json();

      if (data.success) {
        chatHistory = [...chatHistory, { role: 'bot', text: data.reply }];
        if (data.action_taken !== 'chat') await fetchTasks();
      } else {
        chatHistory = [...chatHistory, { role: 'bot', text: 'Error: ' + data.error }];
      }
    } catch (error) {
      chatHistory = [...chatHistory, { role: 'bot', text: 'Gagal menghubungi backend.' }];
    }
    isLoading = false;
  }

  // --- FUNGSI EXPORT TO CSV YANG DIKEMBALIKAN ---
  function exportToCSV() {
    if (tasks.length === 0) {
      showToast("⚠️ Tidak ada tugas untuk diexport!", "error");
      return;
    }
    const headers = ['Title', 'Status', 'Priority', 'Start Date', 'Due Date', 'Notes'];
    const rows = tasks.map(t => [
      `"${t.title || ''}"`, 
      `"${t.status || ''}"`, 
      `"${t.priority || ''}"`, 
      `"${t.start_date || ''}"`, 
      `"${t.due_date || ''}"`, 
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ].join(','));

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `tugas_kanban_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link); 
    link.click(); 
    link.remove();
    showToast("✨ Berhasil mengexport data ke CSV!", "success");
  }

  function statusIs(task: Task, value: string): boolean { 
    return (task.status || '').toString().trim().toLowerCase() === value; 
  }

  let mainBoardTasks = $derived(tasks.filter(t => statusIs(t, 'todo') || statusIs(t, 'doing') || statusIs(t, 'done')));
  let selectedTag = $state<string>('');
  let availableTags = $derived([...new Set(mainBoardTasks.flatMap(t => t.tags || []))]);
  let filteredMainTasks = $derived(selectedTag ? mainBoardTasks.filter(t => t.tags && t.tags.includes(selectedTag)) : mainBoardTasks);

  let todoTasks = $derived(filteredMainTasks.filter(t => statusIs(t, 'todo')));
  let doingTasks = $derived(filteredMainTasks.filter(t => statusIs(t, 'doing')));
  let doneTasks = $derived(filteredMainTasks.filter(t => statusIs(t, 'done')));
  
  let pendingTasks = $derived(tasks.filter(t => statusIs(t, 'pending')));
  let archivedTasks = $derived(tasks.filter(t => statusIs(t, 'archived')));

  let showForm = $state<boolean>(false);
  let isEditing = $state<boolean>(false);
  let formTask = $state<Task>({ title: '', status: 'todo', priority: 'medium', notes: '', tags: '', links: [], start_date: '', due_date: '', end_date: '' });

  function openAddForm() {
    formTask = { title: '', status: 'todo', priority: 'medium', notes: '', tags: '', links: [{title: '', url: ''}], start_date: '', due_date: '', end_date: '' };
    isEditing = false; showForm = true;
  }

  function openEditForm(taskToEdit: Task | null = null, event: Event | null = null) {
    if (event) event.stopPropagation();
    const targetTask = taskToEdit || selectedTask;
    if (!targetTask) return;

    let parsedLinks = [];
    if (Array.isArray(targetTask.external_links)) {
      parsedLinks = targetTask.external_links.map(l => typeof l === 'string' ? { title: 'Link Referensi', url: l } : l);
    }

    formTask = {
      ...targetTask, tags: targetTask.tags ? targetTask.tags.join(', ') : '', links: parsedLinks,
      start_date: targetTask.start_date ? targetTask.start_date.slice(0, 16) : '', due_date: targetTask.due_date ? targetTask.due_date.slice(0, 16) : '',
      end_date: targetTask.end_date ? targetTask.end_date.slice(0, 16) : '',
    };
    isEditing = true; showForm = true; closeTaskModal();
  }

  function addLinkField() { formTask.links = [...formTask.links, { title: '', url: '' }]; }
  function removeLinkField(index: number) { formTask.links = formTask.links.filter((_: any, i: number) => i !== index); }

  async function saveManual() {
    if (!formTask.title || formTask.title.trim() === '') {
      showToast("⚠️ Judul tugas tidak boleh kosong!", "error"); return;
    }
    const validLinks = formTask.links.filter((l: TaskLink) => l.url && l.url.trim() !== '');
    const payload = {
      title: formTask.title.trim(), status: formTask.status, priority: formTask.priority, notes: formTask.notes,
      tags: formTask.tags ? formTask.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
      external_links: validLinks,
      start_date: formTask.start_date ? new Date(formTask.start_date).toISOString() : null,
      due_date: formTask.due_date ? new Date(formTask.due_date).toISOString() : null,
      end_date: formTask.end_date ? new Date(formTask.end_date).toISOString() : null,
    };

    if (isEditing) {
      await fetch('/api/tasks', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: formTask.id, payload }) });
    } else {
      await fetch('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    }
    showForm = false; fetchTasks();
  }

  async function quickDelete(task: Task, event: Event) {
    if (event) event.stopPropagation();
    const ok = await askConfirm(`Yakin ingin mengarsipkan tugas "${task.title}"?`);
    if (!ok) return;

    await fetch('/api/tasks', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: task.id, payload: { status: 'archived' } }) });
    if (selectedTask && selectedTask.id === task.id) closeTaskModal();
    fetchTasks();
  }

  let showHiddenPanel = $state<boolean>(false);
  let draggedTask = $state<Task | null>(null);

  function handleDragStart(e: DragEvent, task: Task) {
    draggedTask = task; 
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => { (e.target as HTMLElement).classList.add('dragging'); }, 0);
  }

  function handleDragEnd(e: DragEvent) { 
    (e.target as HTMLElement).classList.remove('dragging'); 
    draggedTask = null; 
  }

  async function handleDrop(e: DragEvent, newStatus: string) {
    e.preventDefault();
    if (!draggedTask || draggedTask.status === newStatus) return;

    const previousStatus = draggedTask.status;
    draggedTask.status = newStatus; tasks = [...tasks];

    const res = await fetch('/api/tasks', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: draggedTask.id, payload: { status: newStatus } }) });
    const { error } = await res.json();
    
    if (error) {
      draggedTask.status = previousStatus; tasks = [...tasks];
      showToast("⚠️ Gagal memindahkan tugas.", "error");
    } else { fetchTasks(); }
  }

  async function hardDelete(task: Task, event: Event | null = null) {
    if (event) event.stopPropagation();
    const ok = await askConfirm(`HAPUS PERMANEN tugas "${task.title}"? Data akan lenyap selamanya.`);
    if (!ok) return;

    await fetch('/api/tasks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'single', id: task.id }) });
    if (selectedTask && selectedTask.id === task.id) closeTaskModal();
    fetchTasks();
  }

  let selectedArchiveIds = $state<string[]>([]);
  let deleteBeforeDate = $state<string>('');

  function toggleArchiveSelection(id: string) {
    if (selectedArchiveIds.includes(id)) { selectedArchiveIds = selectedArchiveIds.filter(i => i !== id); } 
    else { selectedArchiveIds = [...selectedArchiveIds, id]; }
  }

  function toggleAllArchives() {
    if (selectedArchiveIds.length === archivedTasks.length) { selectedArchiveIds = []; } 
    else { selectedArchiveIds = archivedTasks.map(t => t.id); }
  }

  async function deleteSelectedArchives() {
    if (selectedArchiveIds.length === 0) return;
    const ok = await askConfirm(`HAPUS PERMANEN ${selectedArchiveIds.length} tugas terpilih dari database?`);
    if (!ok) return;

    await fetch('/api/tasks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'bulk', ids: selectedArchiveIds }) });
    selectedArchiveIds = []; fetchTasks();
  }

  async function deleteAllArchives() {
    if (archivedTasks.length === 0) return;
    const ok = await askConfirm(`Yakin ingin MENGOSONGKAN SELURUH ARSIP secara permanen?`);
    if (!ok) return;

    await fetch('/api/tasks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'empty_archive' }) });
    selectedArchiveIds = []; fetchTasks();
  }

  async function deleteArchivesByDate() {
    if (!deleteBeforeDate) return;
    const ok = await askConfirm(`Hapus permanen semua tugas arsip yang dibuat sebelum tanggal ${deleteBeforeDate}?`);
    if (!ok) return;

    const targetDate = new Date(deleteBeforeDate).toISOString();
    await fetch('/api/tasks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'by_date', date: targetDate }) });
    fetchTasks();
  }

  let isListening = $state<boolean>(false);
  let recognition: any;

  onMount(() => {
    fetchTasks();
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.lang = 'id-ID'; recognition.continuous = false; recognition.interimResults = true;
      recognition.onstart = () => { isListening = true; };
      recognition.onend = () => { isListening = false; };
      recognition.onresult = (event: any) => {
        let transcript = Array.from(event.results).map((result: any) => result[0].transcript).join('');
        inputMessage = transcript;
      };
      recognition.onerror = (event: any) => { console.error("Mic error:", event.error); isListening = false; };
    }
  });

  function toggleVoiceInput() {
    if (!recognition) { showToast("⚠️ Maaf, browser kamu tidak mendukung fitur voice input.", "error"); return; }
    if (isListening) { recognition.stop(); } else { inputMessage = ''; recognition.start(); }
  }

  let userSettings = $state({ userName: 'Bos', assistantName: 'Asisten Kanban', morningTime: '07:00', eveningTime: '17:00' });
  let notifications = $state<Notification[]>([]);
  let unreadCount = $derived(notifications.filter(n => !n.isRead).length);
  let selectedNotifIds = $state<number[]>([]);
  let showSettings = $state<boolean>(false);
  let showNotifications = $state<boolean>(false);
  let lastBriefing = $state({ morning: '', evening: '' });

  onMount(() => {
    const initApp = async () => {
      // 1. Muat preferensi & notifikasi lokal
      const savedSettings = localStorage.getItem('kanban_settings');
      if (savedSettings) userSettings = { ...userSettings, ...JSON.parse(savedSettings) };
      
      const savedNotifs = localStorage.getItem('kanban_notifs');
      if (savedNotifs) { 
        notifications = JSON.parse(savedNotifs); 
      } else {
        notifications = [{ id: Date.now(), title: 'Sistem Diperbarui', message: 'Halo! Semua akses database sekarang aman disembunyikan di sisi Server.', date: new Date().toISOString(), isRead: false }];
      }
      
      const savedTracking = localStorage.getItem('kanban_briefing_track');
      if (savedTracking) lastBriefing = JSON.parse(savedTracking);
      
      // 2. TUNGGU hingga data task selesai dimuat dari server
      await fetchTasks(true);
      
      // 3. Jalankan auto-briefing setelah state tasks terisi penuh
      checkBriefingTime();
    };

    initApp();
    
    const timerInterval = setInterval(checkBriefingTime, 60000);
    
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') { 
        currentHour = new Date().getHours(); 
        checkBriefingTime(); 
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(timerInterval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  });

  async function triggerAutoBriefing(type: 'pagi' | 'sore') {
    const contextTasks = tasks.map(t => ({
      judul: t.title, status: t.status, prioritas: t.priority,
      deadline: t.due_date ? new Date(t.due_date).toLocaleDateString('id-ID') : 'tidak ada'
    }));

    const promptText = type === 'pagi'
      ? `SYSTEM_AUTO_BRIEFING: Ini briefing Pagi. Berikan sapaan selamat pagi yang menyemangati kepada ${userSettings.userName}. Fokus bacakan tugas-tugas yang berstatus 'todo' atau 'doing' yang bisa dikerjakan hari ini, beserta informasi deadline-nya jika ada. Jangan buat/update data.`
      : `SYSTEM_AUTO_BRIEFING: Ini briefing Sore. Berikan sapaan selamat sore kepada ${userSettings.userName}, dan berikan ringkasan tugas yang masih belum selesai serta tugas apa saja yang perlu disiapkan untuk besok. Jangan buat/update data.`;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: promptText, task_context: contextTasks, user_name: userSettings.userName, assistant_name: userSettings.assistantName })
      });
      const data = await res.json();
      if (data.success) {
        notifications = [{ id: Date.now(), title: `Briefing ${type === 'pagi' ? 'Pagi' : 'Sore'} dari ${userSettings.assistantName}`, message: data.reply, date: new Date().toISOString(), isRead: false }, ...notifications];
        showToast(`✨ Briefing ${type} berhasil dimuat!`, "info");
      }
    } catch (error) { showToast("⚠️ Gagal mengambil briefing dari AI.", "error"); }
  }

  // --- LOGIKA BRIEFING DIPERBAIKI (TOLERANSI WAKTU & CEK SAAT BUKA APP) ---
  function checkBriefingTime() {
    const now = new Date();
    const currentTimeStr = now.toTimeString().slice(0, 5); // Format "HH:mm"
    const todayStr = now.toLocaleDateString('id-ID');

    // 1. Briefing Pagi: Jika waktu sekarang sudah >= morningTime dan sebelum pukul 12:00
    if (currentTimeStr >= userSettings.morningTime && currentTimeStr < '12:00') {
      if (lastBriefing.morning !== todayStr) {
        triggerAutoBriefing('pagi');
        lastBriefing.morning = todayStr;
        localStorage.setItem('kanban_briefing_track', JSON.stringify(lastBriefing));
      }
    } 
    // 2. Briefing Sore: Jika waktu sekarang sudah >= eveningTime dan sebelum pukul 23:59
    else if (currentTimeStr >= userSettings.eveningTime && currentTimeStr < '23:59') {
      if (lastBriefing.evening !== todayStr) {
        triggerAutoBriefing('sore');
        lastBriefing.evening = todayStr;
        localStorage.setItem('kanban_briefing_track', JSON.stringify(lastBriefing));
      }
    }
  }

  $effect(() => { localStorage.setItem('kanban_settings', JSON.stringify(userSettings)); });
  $effect(() => { localStorage.setItem('kanban_notifs', JSON.stringify(notifications)); });

  function markAllNotifsRead() { notifications = notifications.map(n => ({ ...n, isRead: true })); }
  function toggleNotifSelection(id: number) {
    if (selectedNotifIds.includes(id)) { selectedNotifIds = selectedNotifIds.filter(i => i !== id); } 
    else { selectedNotifIds = [...selectedNotifIds, id]; }
  }
  function toggleAllNotifs() {
    if (selectedNotifIds.length === notifications.length) { selectedNotifIds = []; } 
    else { selectedNotifIds = notifications.map(n => n.id); }
  }
  function deleteSelectedNotifs() {
    if (selectedNotifIds.length === 0) return;
    notifications = notifications.filter(n => !selectedNotifIds.includes(n.id));
    selectedNotifIds = [];
  }
  function clearAllNotifications() { notifications = []; selectedNotifIds = []; }
  function deleteNotification(id: number, event: Event) { event.stopPropagation(); notifications = notifications.filter(n => n.id !== id); }

  let dynamicGreeting = $derived.by(() => {
    if (currentHour >= 3 && currentHour < 11) return 'Selamat Pagi';
    if (currentHour >= 11 && currentHour < 15) return 'Selamat Siang';
    if (currentHour >= 15 && currentHour < 19) return 'Selamat Sore';
    return 'Selamat Malam';
  });

  let toasts = $state<ToastMsg[]>([]);
  function showToast(message: string, type: 'info' | 'error' | 'success' = 'info') {
    const id = Date.now(); toasts = [...toasts, { id, message, type }];
    setTimeout(() => { toasts = toasts.filter(t => t.id !== id); }, 3000);
  }

  let confirmState = $state({ isOpen: false, message: '', onConfirm: null as any, onCancel: null as any });
  function askConfirm(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      confirmState = {
        isOpen: true, message,
        onConfirm: () => { confirmState.isOpen = false; resolve(true); },
        onCancel: () => { confirmState.isOpen = false; resolve(false); }
      };
    });
  }

  // State baru untuk status kesehatan server Hono & AI
  let serverStatus = $state<'online' | 'offline' | 'checking'>('checking');
  let serverMessage = $state<string>('Menghubungkan ke server...');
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
    } catch (e) {
      serverStatus = 'offline';
      serverMessage = 'Server tidak terjangkau';
    }
  }
</script>

<svelte:head>
<!-- Favicon Baru -->
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="alternate icon" type="image/png" href="/favicon.png" />

  <!-- Apple Touch Icon (Saat di-bookmark / Save to Homescreen di HP) -->
  <link rel="apple-touch-icon" href="/favicon.png" />
  <!-- SEO: Primary Meta Tags -->
  <title>AI Personal Assistant | Pengatur Tugas Harian Cerdas</title>
  <meta name="title" content="AI Personal Assistant | Pengatur Tugas Harian Cerdas" />
  <meta name="description" content="Lebih dari sekadar To-Do List. Ini adalah asisten AI pribadi yang dirancang khusus untuk mengatur, melacak, dan memberikan briefing tugas harian Anda agar lebih produktif." />
  
  <!-- SEO: Keywords yang berfokus pada asisten pribadi dan manajemen harian -->
  <meta name="keywords" content="AI Personal Assistant, Manajemen Tugas Harian, Asisten Pribadi AI, Daily Task Manager, To-Do List Cerdas, Produktivitas Pribadi, Pengatur Jadwal AI, SvelteKit, AI Briefing" />
  <meta name="author" content="Personal AI Assistant" />

  <!-- SEO: Open Graph / Facebook (Untuk preview link saat di-share) -->
  <meta property="og:type" content="website" />
  <meta property="og:title" content="AI Personal Assistant | Pengatur Tugas Harian Cerdas" />
  <meta property="og:description" content="Fokus pada pekerjaan Anda, biarkan asisten AI pribadi yang mengatur prioritas dan jadwal harian. Ruang kerja personal yang 100% aman dan cerdas." />
  <!-- Warna gambar preview diubah menggunakan tone Mint agar lebih personal dan menenangkan -->
  <meta property="og:image" content="https://placehold.co/1200x630/2b3350/92e3c4?text=AI+Personal+Assistant" />

  <!-- Fonts Bawaan UI -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous">
  <link href="https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
</svelte:head>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') closeChat(); }} />

<!-- ==== ICON SET (konsisten, ganti emoji) ==== -->
{#snippet iconPlus()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
{/snippet}

{#snippet iconArchive()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="5" rx="1.5"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><line x1="10" y1="12.5" x2="14" y2="12.5"/></svg>
{/snippet}

{#snippet iconDownload()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
{/snippet}

{#snippet iconSparkle()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <!-- Outer Shield Outline -->
    <path d="M 12,3 C 16,3 18.5,4 19,6.5 C 19,12.5 16,17 12,19.5 C 8,17 5,12.5 5,6.5 C 5.5,4 8,3 12,3 Z" />
    <!-- Inner Monogram 'A' -->
    <path d="M 9.5,15.5 L 12,10 L 14.5,15.5 M 10.4,13.5 L 13.6,13.5" stroke-width="1.8" />
    <!-- Pulse Node Point di tengah -->
    <circle cx="12" cy="11.8" r="0.7" fill="currentColor" />
  </svg>
{/snippet}

{#snippet iconChevronDown()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
{/snippet}

{#snippet iconX()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
{/snippet}

{#snippet iconEdit()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
{/snippet}

{#snippet iconTrash()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
{/snippet}

{#snippet iconCircleX()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
{/snippet}

{#snippet iconRocket()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>
{/snippet}

{#snippet iconClock()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
{/snippet}

{#snippet iconLink()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7h3a5 5 0 0 1 5 5 5 5 0 0 1-5 5h-3"/><path d="M9 17H6a5 5 0 0 1-5-5 5 5 0 0 1 5-5h3"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
{/snippet}

{#snippet iconMic()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
{/snippet}

{#snippet iconBell()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
{/snippet}

{#snippet iconGear()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
{/snippet}

<!-- SVELTE 5 SNIPPET: Template Kartu Tugas -->
{#snippet taskCard(task, isHidden = false)}
  <!-- Cek apakah deadline sudah lewat HARI INI dan status belum 'done' atau 'archived' -->
  {@const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done' && task.status !== 'archived'}
  
  <div class="task-item" 
       class:overdue={isOverdue}
       draggable={!isHidden} 
       ondragstart={(e) => !isHidden && handleDragStart(e, task)} 
       ondragend={handleDragEnd}
       onclick={() => openTaskModal(task)} 
       role="button" tabindex="0">
       
    <div class="task-top">
      <span class="task-title">{task.title}</span>
      <span class="priority-pill {task.priority}">{task.priority}</span>
    </div>

    {#if task.tags && task.tags.length > 0}
      <div class="task-tags">
        {#each task.tags as tag}
          <span class="tag-pill">#{tag}</span>
        {/each}
      </div>
    {/if}

    {#if task.notes}
      <div class="task-notes markdown-body">{@html marked(task.notes)}</div>
    {/if}

    {#if task.start_time || task.due_date}
      <div class="task-meta">
        {#if task.start_time}<span>{@render iconRocket()} Mulai · {new Date(task.start_time).toLocaleString('id-ID')}</span>{/if}
        {#if task.due_date}<span>{@render iconClock()} Deadline · {new Date(task.due_date).toLocaleString('id-ID')}</span>{/if}
      </div>
    {/if}

    {#if task.external_links && task.external_links.length > 0}
      <div class="card-footer">
        {#each task.external_links as link, i}
          <a href={typeof link === 'string' ? link : link.url} target="_blank" class="task-link" onclick={(e) => e.stopPropagation()}>
            {@render iconLink()} {typeof link === 'string' ? `Link ${i + 1}` : (link.title || `Link ${i + 1}`)}
          </a>
        {/each}
      </div>
    {/if}

    <div class="card-actions">
      <button class="mini-icon-btn" onclick={(e) => openEditForm(task, e)} title="Edit Manual">{@render iconEdit()}</button>
      
      {#if !isHidden}
        <button class="mini-icon-btn" onclick={(e) => quickDelete(task, e)} title="Arsipkan">{@render iconArchive()}</button>
      {:else}
        <button class="mini-icon-btn danger" onclick={(e) => hardDelete(task, e)} title="Hapus Permanen">{@render iconCircleX()}</button>
      {/if}
    </div>
  </div>
{/snippet}

<div class="shell">

  <div class="topbar">
    <div>
      <div class="greeting">{dynamicGreeting}, {userSettings.userName}</div>
      <div class="greeting-sub">{doingTasks.length} tugas aktif · {todoTasks.length} menunggu dikerjakan</div>
    </div>
    <div class="topbar-actions">
      <!-- Tombol Notif & Settings -->
      <button class="icon-btn" style="position:relative;" onclick={() => showNotifications = true} title="Notifikasi">
        {@render iconBell()}
        {#if unreadCount > 0}<span class="badge-dot"></span>{/if}
      </button>
      <button class="icon-btn" onclick={() => showSettings = true} title="Pengaturan">{@render iconGear()}</button>
      
      <!-- Tombol lama -->
      <button class="icon-btn" onclick={openAddForm} title="Tugas baru">{@render iconPlus()}</button>
      <!-- Tombol Export CSV yang dikembalikan -->
      <button class="icon-btn" onclick={exportToCSV} title="Export ke CSV">{@render iconDownload()}</button>
      <button class="export-pill" onclick={() => showHiddenPanel = true}>{@render iconArchive()} <span class="label">Arsip & Pending</span></button>
    </div>
  </div>

  {#if availableTags.length > 0}
    <div class="tag-filters">
      <span class="filter-label">Filter</span>
      <button class="tag-btn" class:active={selectedTag === ''} onclick={() => selectedTag = ''}>Semua</button>
      {#each availableTags as tag}
        <button class="tag-btn" class:active={selectedTag === tag} onclick={() => selectedTag = tag}>#{tag}</button>
      {/each}
    </div>
  {/if}

  <div class="tabs">
    <button class="active" class:active={activeTab === 'todo'} onclick={() => activeTab = 'todo'}>To Do ({todoTasks.length})</button>
    <button class:active={activeTab === 'doing'} onclick={() => activeTab = 'doing'}>Doing ({doingTasks.length})</button>
    <button class:active={activeTab === 'done'} onclick={() => activeTab = 'done'}>Done ({doneTasks.length})</button>
  </div>

  {#if isFetchingData}
    <div class="loading-screen">
      <div class="loader-pulse"></div>
      <p>Memuat ruang kerja...</p>
    </div>
  {:else}
    <div class="board">  
      <!-- KOLOM TO DO -->
      <div class="column-card" class:active={activeTab === 'todo'}>
        <div class="column-head">
          <div class="column-head-text">
            <div class="col-title amber-dot">To Do</div>
            <div class="col-sub">{todoTasks.length} menunggu dikerjakan</div>
          </div>
          <span class="count-chip">{todoTasks.length}</span>
        </div>
        <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => handleDrop(e, 'todo')}>
          {#each todoTasks as task (task.id)}
            {@render taskCard(task)}
          {:else}
            <div class="empty-slot">Belum ada tugas</div>
          {/each}
        </div>
        <div class="column-glow"></div>
      </div>

      <!-- KOLOM DOING -->
      <div class="column-card" class:active={activeTab === 'doing'}>
        <div class="column-head">
          <div class="column-head-text">
            <div class="col-title periwinkle-dot">Doing</div>
            <div class="col-sub">Sedang dikerjakan saat ini</div>
          </div>
          <span class="count-chip">{doingTasks.length}</span>
        </div>
        <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => handleDrop(e, 'doing')}>
          {#each doingTasks as task (task.id)}
            {@render taskCard(task)}
          {:else}
            <div class="empty-slot">Area kerja kosong</div>
          {/each}
        </div>
        <div class="column-glow"></div>
      </div>

      <!-- KOLOM DONE -->
      <div class="column-card" class:active={activeTab === 'done'}>
        <div class="column-head">
          <div class="column-head-text">
            <div class="col-title mint-dot">Done</div>
            <div class="col-sub">Selesai baru-baru ini</div>
          </div>
          <span class="count-chip">{doneTasks.length}</span>
        </div>
        <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => handleDrop(e, 'done')}>
          {#each doneTasks as task (task.id)}
            {@render taskCard(task)}
          {:else}
            <div class="empty-slot">Belum ada tugas</div>
          {/each}
        </div>
        <div class="column-glow"></div>
      </div>
    </div>
  {/if}
  
</div>

<!-- CHAT DOCK -->
<div class="scrim" class:show={chatOpen} onclick={closeChat}></div>

<div class="chat-dock" class:open={chatOpen}>
    <button class="dock-bar" onclick={openChat}>
      <div class="dock-avatar">{@render iconSparkle()}</div>
      <div class="dock-placeholder">Suruh saya buat/update tugas...</div>
      <div class="dock-status" title={serverMessage}>
        <span class="dot {serverStatus}"></span>
        {serverStatus === 'online' ? 'Aktif' : serverStatus === 'checking' ? 'Mengecek...' : 'Offline'}
      </div>
    </button>

  <div class="chat-panel">
    <div class="chat-panel-head">
      <div class="chat-panel-title"><span class="dot"></span>{userSettings.assistantName}</div>
      <button class="close-chip" onclick={closeChat}>{@render iconChevronDown()}</button>
    </div>

    <div class="chat-messages">
      {#each chatHistory as chat}
        <div class="msg {chat.role}">
          <div class="bubble markdown-chat">{@html marked(chat.text)}</div>
        </div>
      {/each}
      {#if isLoading}
        <div class="msg bot"><span class="bubble loading">Sedang mengetik...</span></div>
      {/if}
    </div>

    <div class="chat-input-row">
      <button 
        class="mic-btn" 
        class:listening={isListening} 
        onclick={toggleVoiceInput} 
        title="Bicara"
        disabled={isLoading}
      >
        {@render iconMic()}
      </button>

      <textarea
        bind:value={inputMessage}
        onkeydown={handleInputKeydown}
        placeholder="Ketik atau bicara ke AI..."
        disabled={isLoading}
        rows="1"
      ></textarea>
      <button onclick={sendMessage} disabled={isLoading}>Kirim</button>
    </div>
  </div>
</div>

<!-- SIDEBAR: PENDING & ARCHIVED -->
<div class="scrim" class:show={showHiddenPanel} onclick={() => showHiddenPanel = false}></div>
  <div class="hidden-panel" class:open={showHiddenPanel}>
    <div class="hidden-panel-head">
      <h2>Penyimpanan</h2>
      <button class="close-btn" onclick={() => showHiddenPanel = false}>{@render iconX()}</button>
    </div>
    
    <div class="hidden-panel-body">
      <!-- BAGIAN PENDING -->
      <h3 class="section-title">Pending ({pendingTasks.length})</h3>
      <div class="task-list-mini">
        {#each pendingTasks as task}
          {@render taskCard(task, true)}
        {:else}
          <div class="empty-slot">Tidak ada tugas tertunda.</div>
        {/each}
      </div>

      <!-- BAGIAN ARSIP (DENGAN KONTROL MASSAL) -->
      <h3 class="section-title" style="margin-top: 40px;">Arsip ({archivedTasks.length})</h3>
      
      {#if archivedTasks.length > 0}
        <div class="archive-controls">
          <label class="check-all-label">
            <input type="checkbox" 
                  checked={selectedArchiveIds.length === archivedTasks.length} 
                  onchange={toggleAllArchives} /> 
            Pilih Semua
          </label>
          
          <div class="archive-actions-row">
            <button class="archive-btn danger" onclick={deleteSelectedArchives} disabled={selectedArchiveIds.length === 0}>
              Hapus Terpilih ({selectedArchiveIds.length})
            </button>
            <button class="archive-btn" onclick={deleteAllArchives}>Kosongkan</button>
          </div>

          <div class="archive-date-row">
            <span>Hapus sebelum:</span>
            <input type="date" bind:value={deleteBeforeDate} class="date-picker-mini" />
            <button class="archive-btn" onclick={deleteArchivesByDate} disabled={!deleteBeforeDate}>Go</button>
          </div>
        </div>
      {/if}

      <div class="task-list-mini">
        {#each archivedTasks as task}
          <div class="archive-wrapper">
            <input type="checkbox" class="archive-checkbox" 
                  checked={selectedArchiveIds.includes(task.id)} 
                  onchange={() => toggleArchiveSelection(task.id)} />
            <div class="archive-card-content">
              {@render taskCard(task, true)}
            </div>
          </div>
        {:else}
          <div class="empty-slot">Tong sampah bersih.</div>
        {/each}
      </div>
    </div>
  </div>  

<!-- POP-UP MODAL DETAIL TUGAS -->
{#if selectedTask}
  <div class="modal-overlay" onclick={closeTaskModal}>
    <div class="modal-content" onclick={(e) => e.stopPropagation()}>
      <div class="modal-header">
        <h2>{selectedTask.title}</h2>
        <button class="close-btn" onclick={closeTaskModal}>{@render iconX()}</button>
      </div>

      <div class="modal-body">
        <div class="modal-meta">
          <span class="badge">{selectedTask.status}</span>
          <span class="badge">{selectedTask.priority}</span>
        </div>

        {#if selectedTask.notes}
          <div class="modal-notes">
            <strong>Deskripsi</strong>
            <div class="markdown-body">{@html marked(selectedTask.notes)}</div>
          </div>
        {/if}

        <div class="modal-times">
          <p><strong>Mulai:</strong> {selectedTask.start_time ? new Date(selectedTask.start_time).toLocaleString('id-ID') : '-'}</p>
          <p><strong>Deadline:</strong> {selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleString('id-ID') : '-'}</p>
        </div>

        {#if selectedTask.external_links && selectedTask.external_links.length > 0}
          <div class="card-footer" style="margin-top:10px;">
            {#each selectedTask.external_links as link, i}
              <a href={typeof link === 'string' ? link : link.url} target="_blank" class="task-link">
                {@render iconLink()} {typeof link === 'string' ? `Link ${i + 1}` : (link.title || `Link ${i + 1}`)}
              </a>
            {/each}
          </div>
        {/if}

        <hr />

        <h3>Log Perpindahan Status</h3>
        {#if taskLogs.length > 0}
          <ul class="log-list">
            {#each taskLogs as log}
              <li>
                <small>{new Date(log.changed_at).toLocaleString('id-ID')}</small>
                Berubah dari <b>{log.old_status || 'Kosong'}</b> menjadi <b>{log.new_status}</b>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="empty-log">Belum ada rekaman log perubahan.</p>
        {/if}

        <hr />

        <div class="modal-actions">
          <button class="pill-btn" onclick={() => openEditForm()}>{@render iconEdit()} Edit Manual</button>
          <button class="pill-btn danger" onclick={async () => {
            const ok = await askConfirm("Yakin ingin menghapus (arsipkan) tugas ini?");
            if (ok) {
               await fetch('/api/tasks', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: selectedTask.id, payload: { status: 'archived' } }) });
               closeTaskModal();
               fetchTasks();
            }
          }}>{@render iconTrash()} Hapus (Arsip)</button>
        </div>
      </div>
    </div>
  </div>
{/if}

<!-- POP-UP FORM MANUAL (TAMBAH/EDIT) -->
{#if showForm}
  <div class="modal-overlay" onclick={() => showForm = false}>
    <div class="modal-content" onclick={(e) => e.stopPropagation()}>
      <div class="modal-header">
        <h2>{isEditing ? 'Edit Tugas' : 'Tambah Tugas Baru'}</h2>
        <button class="close-btn" onclick={() => showForm = false}>{@render iconX()}</button>
      </div>
      <div class="modal-body form-grid">
        <label>Judul
          <input type="text" bind:value={formTask.title} required />
        </label>

        <div class="form-row">
          <label>Status
            <select bind:value={formTask.status}>
              <option value="todo">To Do</option>
              <option value="doing">Doing</option>
              <option value="pending">Pending</option>
              <option value="done">Done</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label>Prioritas
            <select bind:value={formTask.priority}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>

        <div class="form-row">
          <label>Mulai
            <input type="datetime-local" bind:value={formTask.start_date} />
          </label>
          <label>Deadline
            <input type="datetime-local" bind:value={formTask.due_date} />
          </label>
        </div>

        <label>Tags (pisahkan dengan koma)
          <input type="text" bind:value={formTask.tags} placeholder="kantor, rapat, penting" />
        </label>

        <div class="dynamic-links-container">
          <label>Link Eksternal</label>
          {#each formTask.links as link, i}
            <div class="link-row">
              <input type="text" bind:value={link.title} placeholder="Nama (Misal: Zoom)" class="link-title-input" />
              <input type="url" bind:value={link.url} placeholder="https://..." class="link-url-input" />
              <button class="remove-link-btn" onclick={() => removeLinkField(i)} title="Hapus Link">{@render iconX()}</button>
            </div>
          {/each}
          <button class="add-link-btn" onclick={addLinkField}>+ Tambah Link</button>
        </div>

        <label>Deskripsi (mendukung Markdown)
          <textarea bind:value={formTask.notes} rows="4"></textarea>
        </label>

        <button class="pill-btn full" onclick={saveManual}>Simpan Tugas</button>
      </div>
    </div>
  </div>
{/if}

<!-- POP-UP MODAL PENGATURAN -->
{#if showSettings}
  <div class="modal-overlay" onclick={() => showSettings = false}>
    <div class="modal-content" onclick={(e) => e.stopPropagation()}>
      <div class="modal-header">
        <h2>Pengaturan Asisten</h2>
        <button class="close-btn" onclick={() => showSettings = false}>{@render iconX()}</button>
      </div>
      <div class="modal-body form-grid">
        <label>Panggilan Anda
          <input type="text" bind:value={userSettings.userName} placeholder="Misal: Bos, Master, Nindya..." />
        </label>
        <label>Nama Asisten AI
          <input type="text" bind:value={userSettings.assistantName} placeholder="Misal: Jarvis, Jumat..." />
        </label>
        
        <div class="form-row">
          <label>Waktu Briefing Pagi
            <input type="time" bind:value={userSettings.morningTime} />
          </label>
          <label>Waktu Evaluasi Sore
            <input type="time" bind:value={userSettings.eveningTime} />
          </label>
        </div>

        <!-- Tombol Test Daily Briefing -->
        <div style="margin-top: 8px; display: flex; gap: 8px;">
          <button class="pill-btn" style="flex:1; justify-content:center; background: var(--periwinkle); color: #1a2238;" onclick={() => triggerAutoBriefing('pagi')}>
            🚀 Test Briefing Pagi
          </button>
          <button class="pill-btn" style="flex:1; justify-content:center; background: var(--periwinkle); color: #1a2238;" onclick={() => triggerAutoBriefing('sore')}>
            🌙 Test Briefing Sore
          </button>
        </div>
        
        <p style="font-size: 11px; color: var(--text-faint); margin-top: 10px;">
          *Data pengaturan dan notifikasi disimpan secara lokal di perangkat Anda.
        </p>

        <button class="pill-btn full" onclick={() => showSettings = false}>Tutup & Simpan</button>
      </div>
    </div>
  </div>
{/if}

<!-- SIDEBAR NOTIFIKASI -->
<div class="scrim" class:show={showNotifications} style="z-index: 105;" onclick={() => {showNotifications = false; markAllNotifsRead();}}></div>
<div class="hidden-panel" class:open={showNotifications}>
  <div class="hidden-panel-head">
    <h2>Notifikasi {#if unreadCount > 0}({unreadCount}){/if}</h2>
    <button class="close-btn" onclick={() => {showNotifications = false; markAllNotifsRead();}}>{@render iconX()}</button>
  </div>
  
  <div class="hidden-panel-body">
    {#if notifications.length > 0}
      <!-- Kontrol Massal Checkbox & Hapus Notifikasi -->
      <div class="archive-controls" style="margin-bottom: 16px;">
        <label class="check-all-label">
          <input type="checkbox" 
                checked={selectedNotifIds.length === notifications.length} 
                onchange={toggleAllNotifs} /> 
          Pilih Semua
        </label>
        <div class="archive-actions-row">
          <button class="archive-btn danger" onclick={deleteSelectedNotifs} disabled={selectedNotifIds.length === 0}>
            Hapus Terpilih ({selectedNotifIds.length})
          </button>
          <button class="archive-btn" onclick={clearAllNotifications}>Bersihkan Semua</button>
        </div>
      </div>
    {/if}

    <div class="task-list-mini">
      {#each [...notifications].reverse() as notif (notif.id)}
        <div class="archive-wrapper">
          <input type="checkbox" class="archive-checkbox" 
                checked={selectedNotifIds.includes(notif.id)} 
                onchange={() => toggleNotifSelection(notif.id)} />
          <div class="archive-card-content">
            <div class="notif-card" class:unread={!notif.isRead}>
              <div class="notif-header">
                <strong>{notif.title}</strong>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <small>{new Date(notif.date).toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'})}</small>
                  <button class="notif-delete-btn" onclick={(e) => deleteNotification(notif.id, e)} title="Hapus Notifikasi">{@render iconX()}</button>
                </div>
              </div>
              <div class="notif-body markdown-body">
                {@html marked(notif.message)}
              </div>
            </div>
          </div>
        </div>
      {:else}
        <div class="empty-slot">Tidak ada notifikasi.</div>
      {/each}
    </div>
  </div>
</div>

<!-- SISTEM NOTIFIKASI KUSTOM & DIALOG CONFIRM -->
{#if confirmState.isOpen}
  <div class="modal-overlay" style="z-index: 300;">
    <div class="confirm-box">
      <div class="confirm-icon">⚠️</div>
      <p>{confirmState.message}</p>
      <div class="confirm-actions">
        <button class="pill-btn outline" onclick={confirmState.onCancel}>Batal</button>
        <button class="pill-btn danger" onclick={confirmState.onConfirm}>Ya, Lanjutkan</button>
      </div>
    </div>
  </div>
{/if}

<div class="toast-container">
  {#each toasts as toast (toast.id)}
    <div class="toast {toast.type}">
      {toast.message}
    </div>
  {/each}
</div>

<style>
  :root{
    --text: #f6f4f0;
    --text-soft: rgba(246,244,240,0.68);
    --text-faint: rgba(246,244,240,0.42);

    --glass: rgba(255,255,255,0.09);
    --glass-strong: rgba(255,255,255,0.15);
    --glass-border: rgba(255,255,255,0.20);
    --glass-shadow: 0 12px 40px rgba(10,10,28,0.35);

    --amber: #f4b876;
    --amber-soft: rgba(244,184,118,0.22);
    --periwinkle: #a7bcff;
    --periwinkle-soft: rgba(167,188,255,0.22);
    --mint: #92e3c4;
    --mint-soft: rgba(146,227,196,0.22);
    --coral: #ff9686;
    --coral-soft: rgba(255,150,134,0.24);

    --font-display: 'Sora', sans-serif;
    --font-body: 'Inter', sans-serif;
  }

  :global(html, body){ margin:0; padding:0; height:100%; }
  :global(body){
    font-family: var(--font-body);
    color: var(--text);
    position: relative;
    background: #2b3350;
  }
  :global(body)::before{
    content:"";
    position: fixed; inset: -15%;
    background:
      radial-gradient(ellipse 55% 45% at 18% 8%,  #3d4a7a 0%, transparent 60%),
      radial-gradient(ellipse 65% 55% at 85% -5%, #5a6796 0%, transparent 55%),
      radial-gradient(ellipse 75% 65% at 92% 100%, #e08a55 0%, transparent 58%),
      radial-gradient(ellipse 70% 55% at 5% 100%,  #c97668 0%, transparent 55%),
      linear-gradient(160deg, #313c67 0%, #5a5c81 42%, #a97862 76%, #dd8c5c 100%);
    filter: blur(70px) saturate(115%);
    z-index: -2;
  }

  .shell{
    max-width: 1360px;
    margin: 0 auto;
    padding: 34px 40px 150px;
    min-height: 100vh;
    box-sizing: border-box;
  }

  /* ===== topbar ===== */
  .topbar{
    display:flex;
    align-items:flex-end;
    justify-content:space-between;
    padding-bottom: 22px;
  }
  .greeting{
    font-family: var(--font-display);
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .greeting-sub{
    font-size: 13px;
    color: var(--text-soft);
    margin-top: 6px;
  }
  .topbar-actions{ display:flex; gap:10px; align-items:center; }
  .icon-btn{
    width: 38px; height:38px;
    border-radius: 12px;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    color: var(--text-soft);
    display:flex; align-items:center; justify-content:center;
    cursor:pointer;
    transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
  }
  .icon-btn:hover{ background: var(--glass-strong); color: var(--amber); transform: translateY(-1px); }
  .icon-btn:active{ transform: translateY(0); }
  .icon-btn svg{ width: 17px; height: 17px; }

  .export-pill{
    display:flex; align-items:center; gap:7px;
    padding: 0 16px; height:38px;
    border-radius: 12px;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    color: var(--text-soft);
    font-size: 13px; font-weight:500;
    cursor:pointer;
    transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
  }
  .export-pill:hover{ background: var(--glass-strong); color: var(--text); transform: translateY(-1px); }
  .export-pill:active{ transform: translateY(0); }
  .export-pill svg{ width: 15px; height: 15px; flex-shrink:0; opacity: 0.85; }

  /* ===== tag filters ===== */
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
    font-size: 11.5px; letter-spacing: 0.08em; text-transform: uppercase;
    color: var(--text-faint); margin-right:4px;
    flex-shrink: 0;
  }
  
  .tag-btn {
    font-size: 12px; font-weight:500;
    background: var(--glass);
    border: 1px solid var(--glass-border);
    color: var(--text-soft);
    padding: 6px 12px;
    border-radius: 20px;
    cursor:pointer;
    flex-shrink: 0;
    white-space: nowrap;
  }
  .tag-btn.active{ background: var(--glass-strong); color: var(--text); }

  .tabs{ display:none; }

  .board{
    display:grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }

  .column-card{
    background: var(--glass);
    border: 1px solid var(--glass-border);
    border-radius: 26px;
    box-shadow: var(--glass-shadow);
    display:flex;
    flex-direction:column;
    min-height: 200px;
    max-height: calc(100vh - 260px);
    overflow: hidden;
    position: relative;
  }

  .column-head{
    padding: 22px 22px 14px;
    display:flex;
    align-items:flex-start;
    justify-content:space-between;
    flex-shrink:0;
  }
  .column-head-text .col-title{
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
  }
  .column-head-text .col-sub{
    font-size: 12px;
    color: var(--text-faint);
    margin-top: 3px;
  }
  .col-title.amber-dot::before,
  .col-title.periwinkle-dot::before,
  .col-title.mint-dot::before{
    content:"";
    display:inline-block;
    width:8px; height:8px;
    border-radius:50%;
    margin-right: 8px;
    vertical-align: 2px;
  }
  .col-title.amber-dot::before{ background: var(--amber); box-shadow: 0 0 10px var(--amber); }
  .col-title.periwinkle-dot::before{ background: var(--periwinkle); box-shadow: 0 0 10px var(--periwinkle); }
  .col-title.mint-dot::before{ background: var(--mint); box-shadow: 0 0 10px var(--mint); }

  .count-chip{
    min-width: 26px; height:26px; padding: 0 8px;
    border-radius: 8px;
    background: rgba(255,255,255,0.12);
    border: 1px solid var(--glass-border);
    font-size: 12px; font-weight:600;
    display:flex; align-items:center; justify-content:center;
    color: var(--text-soft);
  }

  .task-list{
    flex:1;
    overflow-y: auto;
    padding: 4px 16px 20px;
    display:flex;
    flex-direction:column;
    gap: 12px;
  }
  .task-list::-webkit-scrollbar{ width:5px; }
  .task-list::-webkit-scrollbar-thumb{ background: rgba(255,255,255,0.15); border-radius: 8px; }

  .task-item{
    background: rgba(255,255,255,0.85);
    color: #2a2a35;
    border-radius: 16px;
    padding: 14px 14px 12px;
    box-shadow: 0 6px 18px rgba(10,10,30,0.18);
    position: relative;
    cursor: pointer;
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }
  .task-item:hover{ transform: translateY(-2px); box-shadow: 0 10px 26px rgba(10,10,30,0.26); }

  .task-top{
    display:flex; justify-content:space-between; align-items:flex-start;
    gap: 10px; margin-bottom: 6px;
  }
  .task-title{
    font-family: var(--font-display);
    font-size: 14.5px; font-weight: 600; line-height: 1.3; color: #201f2b;
  }
  .priority-pill{
    flex-shrink:0; font-size: 10px; font-weight: 700;
    letter-spacing: 0.03em; padding: 3px 8px; border-radius: 7px;
    text-transform: uppercase;
  }
  .priority-pill.high{ background: var(--coral-soft); color: #a83a26; }
  .priority-pill.medium{ background: var(--amber-soft); color: #966317; }
  .priority-pill.low{ background: var(--mint-soft); color: #1c7a55; }

  .task-tags{ display:flex; flex-wrap:wrap; gap:5px; margin-bottom: 8px; }
  .tag-pill{
    font-size: 10px; font-weight:600;
    background: rgba(58,67,112,0.10);
    color: #3a4370;
    padding: 2px 8px;
    border-radius: 10px;
  }

  .task-notes.markdown-body{
    font-size: 12.5px; color: #5b596a; line-height: 1.45; margin: 0 0 8px;
  }
  .markdown-body :global(p){ margin: 0 0 6px; }
  .markdown-body :global(ul), .markdown-body :global(ol){ margin: 4px 0; padding-left: 18px; }
  .markdown-body :global(a){ color: #3a4370; }

  .task-meta{
    font-size: 11px; color: #7a7889;
    background: rgba(0,0,0,0.035);
    border-radius: 8px; padding: 6px 8px;
    display:flex; flex-direction:column; gap: 4px;
    margin-bottom: 6px;
  }
  .task-meta span{ display:flex; align-items:center; gap:6px; }
  .task-meta svg{ width: 12px; height: 12px; flex-shrink:0; opacity: 0.75; }

  .card-footer {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .task-link {
    font-size: 11px;
    font-weight: 600;
    color: #3a4370;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    background: rgba(58, 67, 112, 0.08);
    border-radius: 12px;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .task-link:hover {
    background: rgba(58, 67, 112, 0.16);
    color: #201f2b;
  }
  .task-link svg{ width: 12px; height: 12px; }

  .card-actions{ display:flex; justify-content:flex-end; gap:4px; margin-top: 6px; }
  .mini-icon-btn{
    background: rgba(0,0,0,0.05); border:none; cursor:pointer;
    width: 26px; height: 26px; border-radius: 8px;
    display:flex; align-items:center; justify-content:center;
    color: #6b6980;
    opacity: 0.55; transition: opacity 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.12s ease;
  }
  .mini-icon-btn svg{ width: 13px; height: 13px; }
  .mini-icon-btn:hover{ opacity: 1; background: rgba(0,0,0,0.09); color: #2a2a35; transform: scale(1.08); }
  .mini-icon-btn.danger{ color: #c9503f; }
  .mini-icon-btn.danger:hover{ opacity: 1; background: var(--coral-soft); color: #a83a26; }

  .empty-slot{
    padding: 18px 4px;
    text-align:center;
    font-size: 12px;
    color: var(--text-faint);
  }

  .column-glow{
    position:absolute; left:0; right:0; bottom:0; height: 70px;
    background: linear-gradient(180deg, transparent, rgba(255,255,255,0.10));
    pointer-events:none;
    border-radius: 0 0 26px 26px;
  }

  /* CHAT DOCK */
  .scrim{
    position: fixed; inset:0;
    background: rgba(8,9,20,0.35);
    backdrop-filter: blur(3px);
    opacity:0; pointer-events:none;
    transition: opacity 0.25s ease;
    z-index: 40;
  }
  .scrim.show{ opacity:1; pointer-events:auto; }

  .chat-dock{
    position: fixed; left: 50%; bottom: 22px;
    transform: translateX(-50%);
    width: min(560px, calc(100% - 48px));
    z-index: 50;
  }

  .dock-bar{
    width:100%;
    display:flex; align-items:center; gap: 12px;
    height: 58px; padding: 0 10px 0 18px;
    background: rgba(30,30,46,0.55);
    backdrop-filter: blur(22px) saturate(140%);
    -webkit-backdrop-filter: blur(22px) saturate(140%);
    border: 1px solid rgba(255,255,255,0.18);
    border-radius: 29px;
    box-shadow: 0 14px 40px rgba(5,6,20,0.45);
    cursor: pointer;
    font-family: var(--font-body);
  }
  .dock-avatar{
    width: 32px; height:32px; border-radius: 50%;
    background: linear-gradient(150deg, var(--amber), var(--coral));
    flex-shrink:0;
    display:flex; align-items:center; justify-content:center;
    box-shadow: 0 0 0 1px rgba(255,255,255,0.25) inset, 0 4px 14px rgba(244,184,118,0.35);
  }
  .dock-avatar svg{ width: 15px; height: 15px; color: #2a1a08; }
  .dock-placeholder{ flex:1; text-align:left; color: var(--text-faint); font-size: 14px; }
  .dock-status{
    display:flex; align-items:center; gap:6px;
    font-size: 11px; color: var(--text-faint);
    padding-right: 6px;
  }
  .dock-status .dot{
    width:6px; height:6px; border-radius:50%;
    background: var(--mint); box-shadow: 0 0 8px var(--mint);
  }

  .chat-panel{
    display:none; flex-direction: column;
    height: 520px;
    background: rgba(24,25,42,0.62);
    backdrop-filter: blur(28px) saturate(140%);
    -webkit-backdrop-filter: blur(28px) saturate(140%);
    border: 1px solid rgba(255,255,255,0.18);
    border-radius: 28px;
    box-shadow: 0 24px 60px rgba(5,6,20,0.5);
    overflow: hidden;
  }
  .chat-dock.open .dock-bar{ display:none; }
  .chat-dock.open .chat-panel{ display:flex; }

  .chat-panel-head{
    display:flex; align-items:center; justify-content:space-between;
    padding: 16px 18px 12px;
    border-bottom: 1px solid rgba(255,255,255,0.10);
    flex-shrink:0;
  }
  .chat-panel-title{
    display:flex; align-items:center; gap:9px;
    font-family: var(--font-display); font-weight:600; font-size: 14.5px;
  }
  .chat-panel-title .dot{
    width:6px; height:6px; border-radius:50%;
    background: var(--mint); box-shadow:0 0 8px var(--mint);
  }
  .close-chip{
    width: 28px; height:28px; border-radius:9px;
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.15);
    color: var(--text-soft);
    display:flex; align-items:center; justify-content:center;
    cursor:pointer; transition: background 0.15s ease, color 0.15s ease;
  }
  .close-chip svg{ width: 14px; height: 14px; }
  .close-chip:hover{ background: rgba(255,255,255,0.16); color: var(--text); }

  .chat-messages{
    flex:1; overflow-y:auto; padding: 16px 18px;
    display:flex; flex-direction:column; gap: 10px;
  }
  .msg{ display:flex; }
  .msg.user{ justify-content:flex-end; }
  .msg .bubble{
    max-width: 78%; padding: 10px 13px; font-size: 13.5px; line-height: 1.45;
    border-radius: 15px;
  }
  .msg.bot .bubble{
    background: rgba(255,255,255,0.10);
    border: 1px solid rgba(255,255,255,0.12);
    color: var(--text);
    border-bottom-left-radius: 4px;
  }
  .msg.user .bubble{
    background: linear-gradient(150deg, var(--amber), #d98a5e);
    color: #2a1a08; font-weight:500;
    border-bottom-right-radius: 4px;
  }
  .bubble.loading{ font-style: italic; opacity: 0.75; }

  .chat-input-row{
    display:flex; gap:8px; padding: 12px 14px;
    border-top: 1px solid rgba(255,255,255,0.10);
    flex-shrink:0;
  }
  .chat-input-row textarea{
    flex:1; resize:none;
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.15);
    color: var(--text);
    padding: 11px 14px;
    border-radius: 14px;
    font-family: var(--font-body);
    font-size: 13.5px;
    max-height: 90px;
  }
  .chat-input-row textarea::placeholder{ color: var(--text-faint); }
  .chat-input-row textarea:focus{ outline:none; border-color: var(--amber); }
  .chat-input-row button{
    background: var(--amber);
    color: #2a1a08; border:none;
    font-weight:600; font-size: 13px;
    padding: 0 18px; border-radius: 14px; cursor:pointer;
    align-self: flex-end; height: 42px;
  }
  .chat-input-row button:disabled{ background: rgba(255,255,255,0.15); color: var(--text-faint); }

  /* MODALS */
  .modal-overlay{
    position: fixed; inset:0;
    background: rgba(8,9,20,0.55);
    backdrop-filter: blur(4px);
    display:flex; align-items:center; justify-content:center;
    z-index: 100; padding: 20px;
  }
  .modal-content{
    background: rgba(28,29,46,0.78);
    backdrop-filter: blur(26px) saturate(140%);
    -webkit-backdrop-filter: blur(26px) saturate(140%);
    color: var(--text);
    width: 100%; max-width: 520px; max-height: 85vh;
    border: 1px solid rgba(255,255,255,0.18);
    border-radius: 24px;
    box-shadow: 0 24px 60px rgba(5,6,20,0.5);
    display:flex; flex-direction:column;
    overflow:hidden;
  }
  .modal-header{
    display:flex; align-items:center; justify-content:space-between;
    padding: 18px 22px;
    border-bottom: 1px solid rgba(255,255,255,0.12);
    flex-shrink:0;
  }
  .modal-header h2{
    margin:0; font-family: var(--font-display); font-size: 17px; font-weight:600;
  }
  .close-btn{
    background: rgba(255,255,255,0.06);
    border: 1px solid rgba(255,255,255,0.12);
    width: 30px; height: 30px; border-radius: 9px;
    display:flex; align-items:center; justify-content:center;
    cursor:pointer; color: var(--text-soft);
    transition: background 0.15s ease, color 0.15s ease;
  }
  .close-btn svg{ width: 15px; height: 15px; }
  .close-btn:hover{ color: var(--text); background: rgba(255,255,255,0.14); }
  .modal-body{ padding: 22px; overflow-y:auto; }
  .modal-meta{ display:flex; gap:8px; margin-bottom: 16px; }
  .badge{
    font-size: 10.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.03em;
    background: rgba(255,255,255,0.10);
    border: 1px solid rgba(255,255,255,0.2);
    border-radius: 8px; padding: 4px 10px;
    color: var(--text-soft);
  }
  .modal-notes{ background: rgba(255,255,255,0.06); padding: 14px; border-radius: 14px; margin-bottom: 16px; }
  .modal-notes strong{ font-family: var(--font-display); font-size: 12px; letter-spacing:0.03em; text-transform:uppercase; color: var(--text-soft); }
  .modal-notes .markdown-body{ color: var(--text-soft); font-size: 13px; }
  .modal-times p{ margin: 5px 0; font-size: 13px; color: var(--text-soft); }
  .modal-body hr{ border:0; border-top: 1px solid rgba(255,255,255,0.10); margin: 20px 0; }
  .modal-body h3{ font-family: var(--font-display); font-size: 13.5px; margin: 0 0 10px; font-weight:600; }
  .log-list{ list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:4px; }
  .log-list li{ padding: 8px 0; border-bottom: 1px dashed rgba(255,255,255,0.1); font-size: 12.5px; color: var(--text-soft); }
  .log-list small{ color: var(--text-faint); display:block; margin-bottom: 2px; }
  .empty-log{ font-style: italic; color: var(--text-faint); font-size: 13px; }
  .modal-actions{ display:flex; gap: 10px; margin-top: 6px; }
  .modal-actions .pill-btn{ flex:1; justify-content:center; }

  .pill-btn{
    display:flex; align-items:center; gap:7px;
    background: var(--amber); color: #2a1a08;
    border:none; font-weight:600; font-size: 13px;
    padding: 10px 16px; border-radius: 12px; cursor:pointer;
    transition: filter 0.15s ease, transform 0.12s ease;
  }
  .pill-btn svg{ width: 14px; height: 14px; flex-shrink:0; }
  .pill-btn:hover{ filter: brightness(1.08); }
  .pill-btn:active{ transform: translateY(1px); }
  .pill-btn.danger{ background: var(--coral); color: #3a0f08; }
  .pill-btn.full{ width:100%; margin-top: 4px; }

  .form-grid{ display:flex; flex-direction:column; gap: 14px; }
  .form-grid label{
    font-size: 12.5px; font-weight:600; color: var(--text-soft);
    display:flex; flex-direction:column; gap: 5px;
  }
  .form-row{ display:flex; gap: 12px; }
  .form-row label{ flex:1; }
  .form-grid input, .form-grid select, .form-grid textarea{
    font-family: var(--font-body);
    padding: 10px 12px;
    border: 1px solid rgba(255,255,255,0.18);
    border-radius: 10px;
    font-size: 13.5px;
    background: rgba(255,255,255,0.07);
    color: var(--text);
  }
  .form-grid input::placeholder, .form-grid textarea::placeholder{ color: var(--text-faint); }
  .form-grid input:focus, .form-grid select:focus, .form-grid textarea:focus{ outline: none; border-color: var(--amber); }
  .form-grid select option{ background: #24263c; color: var(--text); }

  @media (max-width: 860px){
    .shell{ padding: 22px 18px 150px; }
    .topbar{ flex-direction:column; align-items:flex-start; gap:16px; padding-bottom: 16px; }
    .greeting{ font-size: 22px; }
    .export-pill span.label{ display:none; }
    .export-pill{ padding:0 12px; }
    .topbar-actions{ width:100%; justify-content:flex-end; }

    .tabs{ display:flex; gap:8px; padding-bottom: 16px; }
    .tabs button{
      font-size: 12.5px; font-weight:600;
      background: var(--glass);
      border: 1px solid var(--glass-border);
      color: var(--text-faint);
      padding: 8px 13px; border-radius: 12px; cursor:pointer;
    }
    .tabs button.active{ color: var(--text); background: var(--glass-strong); }

    .board{ grid-template-columns: 1fr; gap: 14px; }
    .column-card{ display:none; max-height: none; }
    .column-card.active{ display:flex; }
    .task-list{ max-height: 60vh; }

    .chat-dock{ bottom: 16px; width: calc(100% - 32px); }
    .chat-dock.open{ bottom:0; left:0; right:0; transform:none; width:100%; }
    .chat-dock.open .chat-panel{
      height: 100vh; border-radius: 0; border:none;
    }

    .form-row{ flex-direction: column; gap: 14px; }
  }

  .task-item.dragging {
    opacity: 0.5;
    box-shadow: 0 0 0 2px var(--amber);
  }
  .task-list {
    transition: background 0.2s ease;
  }
  .task-list:hover { background: rgba(255, 255, 255, 0.02); } 

  .hidden-panel {
    position: fixed; top: 0; right: 0; bottom: 0;
    width: min(420px, 100vw);
    background: rgba(24,25,42,0.85);
    backdrop-filter: blur(30px) saturate(150%);
    -webkit-backdrop-filter: blur(30px) saturate(150%);
    border-left: 1px solid rgba(255,255,255,0.12);
    box-shadow: -10px 0 40px rgba(0,0,0,0.5);
    transform: translateX(100%);
    transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    z-index: 110;
    display: flex; flex-direction: column;
  }
  .hidden-panel.open { transform: translateX(0); }
  
  .hidden-panel-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 20px 24px;
    border-bottom: 1px solid rgba(255,255,255,0.1);
  }
  .hidden-panel-head h2 { margin: 0; font-family: var(--font-display); font-size: 18px; }
  
  .hidden-panel-body {
    flex: 1; overflow-y: auto; padding: 20px 24px;
  }
  .section-title {
    font-family: var(--font-display); font-size: 14px;
    color: var(--text-soft); border-bottom: 1px solid rgba(255,255,255,0.08);
    padding-bottom: 8px; margin-bottom: 12px; margin-top: 0;
  }
  .task-list-mini { display: flex; flex-direction: column; gap: 12px; }

  .archive-controls { background: rgba(0,0,0,0.2); padding: 12px; border-radius: 12px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 10px; }
  .check-all-label { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--text-soft); cursor: pointer; }
  .archive-actions-row { display: flex; gap: 8px; }
  .archive-date-row { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-faint); margin-top: 4px; }
  
  .archive-btn { background: rgba(255,255,255,0.1); color: var(--text-soft); border: 1px solid rgba(255,255,255,0.15); padding: 6px 12px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s; flex: 1; }
  .archive-btn:hover:not(:disabled) { background: rgba(255,255,255,0.2); color: var(--text); }
  .archive-btn.danger:hover:not(:disabled) { background: var(--coral-soft); color: #a83a26; border-color: var(--coral); }
  .archive-btn:disabled { opacity: 0.4; cursor: not-allowed; }
  
  .date-picker-mini { background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15); color: var(--text); padding: 4px 8px; border-radius: 6px; font-size: 11px; font-family: inherit; color-scheme: dark; }

  .archive-wrapper { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 4px; }
  .archive-checkbox { margin-top: 18px; width: 16px; height: 16px; accent-color: var(--coral); cursor: pointer; }
  .archive-card-content { flex: 1; min-width: 0; }

  /* ===================================================== */
  /* MICROPHONE BUTTON                                     */
  /* ===================================================== */
  .chat-input-row button.mic-btn {
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.15);
    color: var(--text-soft);
    border-radius: 14px;
    width: 42px; height: 42px;
    padding: 0; /* Me-reset padding yang "bocor" dari tombol Kirim */
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; flex-shrink: 0;
    transition: all 0.2s;
  }
  .chat-input-row button.mic-btn svg { 
    width: 20px; height: 20px; /* Ukuran proporsional */
  }
  .chat-input-row button.mic-btn:hover:not(:disabled) { 
    background: rgba(255,255,255,0.15); color: var(--text); 
  }
  
  .chat-input-row button.mic-btn.listening {
    background: var(--coral-soft);
    color: #c9503f;
    border-color: var(--coral);
    animation: pulseMic 1.5s infinite;
  }
  
  @keyframes pulseMic {
    0% { box-shadow: 0 0 0 0 rgba(255, 150, 134, 0.4); }
    70% { box-shadow: 0 0 0 8px rgba(255, 150, 134, 0); }
    100% { box-shadow: 0 0 0 0 rgba(255, 150, 134, 0); }
  }

  .badge-dot {
    position: absolute; top: 8px; right: 8px; width: 8px; height: 8px;
    background: var(--coral); border-radius: 50%;
    box-shadow: 0 0 0 2px #2b3350;
  }
  
  .notif-card {
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 12px; padding: 14px;
    margin-bottom: 10px; transition: background 0.2s;
  }
  .notif-card.unread {
    background: rgba(146,227,196,0.1);
    border-color: rgba(146,227,196,0.3);
  }
  .notif-header {
    display: flex; justify-content: space-between; align-items: center;
    margin-bottom: 8px;
  }
  .notif-header strong { font-family: var(--font-display); font-size: 13.5px; color: var(--text); }
  .notif-header small { font-size: 11px; color: var(--text-faint); }
  .notif-body { font-size: 13px; color: var(--text-soft); }

  .notif-delete-btn {
    background: none; border: none; cursor: pointer;
    color: var(--text-faint); display: flex; align-items: center; justify-content: center;
    padding: 2px; border-radius: 4px; transition: color 0.2s, background 0.2s;
  }
  .notif-delete-btn svg { width: 12px; height: 12px; }
  .notif-delete-btn:hover { color: var(--coral); background: rgba(255,255,255,0.08); }

  .loading-screen {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    height: 50vh; gap: 20px; color: var(--text-soft); font-size: 14px;
    font-family: var(--font-display); font-weight: 500; letter-spacing: 0.05em;
  }
  .loader-pulse {
    width: 48px; height: 48px;
    border-radius: 50%;
    background: var(--amber);
    box-shadow: 0 0 20px rgba(244, 184, 118, 0.4);
    animation: pulse-loader 1.5s infinite ease-in-out;
  }
  
  @keyframes pulse-loader {
    0% { transform: scale(0.8); opacity: 0.5; }
    50% { transform: scale(1.1); opacity: 1; }
    100% { transform: scale(0.8); opacity: 0.5; }
  }

  .dynamic-links-container { display: flex; flex-direction: column; gap: 8px; margin-bottom: 4px; }
  .dynamic-links-container label { margin-bottom: 2px; }
  .link-row { display: flex; gap: 8px; align-items: center; }
  .link-title-input { flex: 1; min-width: 100px; }
  .link-url-input { flex: 2; }
  
  .remove-link-btn {
    background: rgba(201, 80, 63, 0.15);
    border: 1px solid rgba(201, 80, 63, 0.3);
    color: var(--coral);
    width: 38px; height: 38px; border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; flex-shrink: 0; transition: background 0.2s;
  }
  .remove-link-btn:hover { background: rgba(201, 80, 63, 0.3); }
  .remove-link-btn svg { width: 14px; height: 14px; }
  
  .add-link-btn {
    background: transparent; border: 1px dashed rgba(255,255,255,0.25);
    color: var(--text-soft); font-size: 12px; font-weight: 600;
    padding: 8px; border-radius: 10px; cursor: pointer;
    transition: all 0.2s; width: 100%; margin-top: 2px;
  }
  .add-link-btn:hover { background: rgba(255,255,255,0.05); color: var(--text); border-color: var(--text-faint); }

  .toast-container {
    position: fixed; bottom: 30px; right: 30px;
    display: flex; flex-direction: column; gap: 12px;
    z-index: 400; pointer-events: none;
  }
  .toast {
    background: rgba(35, 37, 58, 0.95);
    backdrop-filter: blur(14px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: var(--text);
    padding: 14px 20px;
    border-radius: 14px;
    font-size: 13.5px; font-weight: 500;
    box-shadow: 0 12px 30px rgba(0,0,0,0.4);
    animation: slideInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: auto;
  }
  .toast.error {
    background: rgba(45, 25, 25, 0.95);
    border-left: 4px solid var(--coral);
  }
  
  @keyframes slideInUp {
    from { opacity: 0; transform: translateY(30px) scale(0.95); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }

  .confirm-box {
    background: rgba(28,29,46,0.95);
    backdrop-filter: blur(20px) saturate(140%);
    border: 1px solid rgba(255,255,255,0.15);
    border-radius: 20px;
    padding: 24px; width: 100%; max-width: 340px;
    text-align: center;
    box-shadow: 0 24px 60px rgba(5,6,20,0.5);
    animation: zoomIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .confirm-icon { font-size: 32px; margin-bottom: 12px; line-height: 1; }
  .confirm-box p { color: var(--text-soft); font-size: 14px; line-height: 1.5; margin: 0 0 24px; }
  
  .confirm-actions { display: flex; gap: 12px; justify-content: center; }
  .confirm-actions .pill-btn { flex: 1; justify-content: center; padding: 12px; }
  
  .pill-btn.outline {
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.15);
    color: var(--text-soft);
  }
  .pill-btn.outline:hover { background: rgba(255,255,255,0.1); color: var(--text); }
  
  @keyframes zoomIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }

  .task-item.overdue {
    background: rgba(255, 246, 245, 0.95);
    box-shadow: inset 4px 0 0 var(--coral), 0 6px 18px rgba(201, 80, 63, 0.12);
  }
  .task-item.overdue:hover {
    box-shadow: inset 4px 0 0 var(--coral), 0 10px 26px rgba(201, 80, 63, 0.22);
  }
  .task-item.overdue .task-title { color: #a83a26; }
  .task-item.overdue .task-meta { color: #a83a26; background: rgba(201, 80, 63, 0.08); }

  .dock-status .dot.online { background: var(--mint); box-shadow: 0 0 8px var(--mint); }
  .dock-status .dot.offline { background: var(--coral); box-shadow: 0 0 8px var(--coral); }
  .dock-status .dot.checking {
    background: var(--amber); 
    box-shadow: 0 0 8px var(--amber);
    animation: pulse-loader 1s infinite ease-in-out;
  }
</style>