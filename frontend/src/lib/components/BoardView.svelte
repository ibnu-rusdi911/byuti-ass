<script lang="ts">
  import Icon from './Icon.svelte';
  import TaskCard from './TaskCard.svelte';
  import type { Task } from '$lib/types';

  let {
    tasks,
    onSelectTask,
    onEditTask,
    onArchiveTask,
    onHardDeleteTask,
    onDragStart,
    onDragEnd,
    onDropColumn,
    onAddManual
  }: {
    tasks: Task[];
    onSelectTask: (task: Task) => void;
    onEditTask: (task: Task, event: Event) => void;
    onArchiveTask: (task: Task, event: Event) => void;
    onHardDeleteTask: (task: Task, event: Event) => void;
    onDragStart: (event: DragEvent, task: Task) => void;
    onDragEnd: (event: DragEvent) => void;
    onDropColumn: (event: DragEvent, status: string) => void;
    onAddManual: () => void;
  } = $props();

  let selectedTag = $state<string>('');
  let selectedClient = $state<string>('');
  let activeMobileCol = $state<'todo' | 'doing' | 'done'>('todo');
  let dragOverCol = $state<'todo' | 'doing' | 'done' | null>(null);

  function statusIs(task: Task, value: string): boolean {
    return (task.status || '').toString().trim().toLowerCase() === value;
  }

  let mainBoardTasks = $derived(
    tasks.filter((t) => statusIs(t, 'todo') || statusIs(t, 'doing') || statusIs(t, 'done'))
  );
  let availableTags = $derived([...new Set(mainBoardTasks.flatMap((t) => t.tags || []))]);
  let availableClients = $derived(
    [...new Set(mainBoardTasks.map((t) => t.project_or_client).filter((c): c is string => Boolean(c)))]
  );

  let filteredTasks = $derived(
    mainBoardTasks.filter((t) => {
      const matchTag = !selectedTag || (t.tags && t.tags.includes(selectedTag));
      const matchClient = !selectedClient || t.project_or_client === selectedClient;
      return matchTag && matchClient;
    })
  );

  let todoTasks = $derived(filteredTasks.filter((t) => statusIs(t, 'todo')));
  let doingTasks = $derived(filteredTasks.filter((t) => statusIs(t, 'doing')));
  let doneTasks = $derived(filteredTasks.filter((t) => statusIs(t, 'done')));
</script>

<section class="board-wrap">
  <div class="board-toolbar">
    <div class="tag-filter-bar" aria-label="Filter tag">
      <span class="filter-label">Tag</span>
      <div class="tag-scroll">
        <button class="filter-chip" class:active={selectedTag === ''} onclick={() => (selectedTag = '')}>
          Semua
        </button>
        {#each availableTags as tag}
          <button class="filter-chip" class:active={selectedTag === tag} onclick={() => (selectedTag = tag)}>
            #{tag}
          </button>
        {/each}
      </div>
    </div>

    <div class="toolbar-actions">
      {#if availableClients.length > 0}
        <select class="client-select" bind:value={selectedClient} aria-label="Filter klien atau proyek">
          <option value="">Semua Klien/Proyek</option>
          {#each availableClients as c}
            <option value={c}>{c}</option>
          {/each}
        </select>
      {/if}

      <button class="pill-btn toolbar-add" onclick={onAddManual}>
        <Icon name="plus" /> Tambah Tugas
      </button>
    </div>
  </div>

  <div class="mobile-col-tabs">
    <button class:active={activeMobileCol === 'todo'} onclick={() => (activeMobileCol = 'todo')}>
      To Do ({todoTasks.length})
    </button>
    <button class:active={activeMobileCol === 'doing'} onclick={() => (activeMobileCol = 'doing')}>
      Doing ({doingTasks.length})
    </button>
    <button class:active={activeMobileCol === 'done'} onclick={() => (activeMobileCol = 'done')}>
      Done ({doneTasks.length})
    </button>
  </div>

  <div class="board-grid">
    <div
      class="column-card"
      class:active={activeMobileCol === 'todo'}
      class:drag-over={dragOverCol === 'todo'}
      ondragover={(e) => {
        e.preventDefault();
        dragOverCol = 'todo';
      }}
      ondragleave={() => {
        if (dragOverCol === 'todo') dragOverCol = null;
      }}
      ondrop={(e) => {
        dragOverCol = null;
        onDropColumn(e, 'todo');
      }}
      role="region"
      aria-label="Kolom To Do"
    >
      <div class="column-head">
        <div class="col-title"><span class="dot amber"></span> To Do</div>
        <span class="count-chip tabular-nums">{todoTasks.length}</span>
      </div>
      <div class="task-list" role="list">
        {#each todoTasks as task (task.id ?? task.title)}
          <TaskCard
            {task}
            onSelect={onSelectTask}
            onEdit={onEditTask}
            onArchive={onArchiveTask}
            onHardDelete={onHardDeleteTask}
            {onDragStart}
            {onDragEnd}
          />
        {:else}
          <div class="empty-slot">Belum ada tugas</div>
        {/each}
      </div>
    </div>

    <div
      class="column-card"
      class:active={activeMobileCol === 'doing'}
      class:drag-over={dragOverCol === 'doing'}
      ondragover={(e) => {
        e.preventDefault();
        dragOverCol = 'doing';
      }}
      ondragleave={() => {
        if (dragOverCol === 'doing') dragOverCol = null;
      }}
      ondrop={(e) => {
        dragOverCol = null;
        onDropColumn(e, 'doing');
      }}
      role="region"
      aria-label="Kolom Doing"
    >
      <div class="column-head">
        <div class="col-title"><span class="dot indigo"></span> Doing</div>
        <span class="count-chip tabular-nums">{doingTasks.length}</span>
      </div>
      <div class="task-list" role="list">
        {#each doingTasks as task (task.id ?? task.title)}
          <TaskCard
            {task}
            onSelect={onSelectTask}
            onEdit={onEditTask}
            onArchive={onArchiveTask}
            onHardDelete={onHardDeleteTask}
            {onDragStart}
            {onDragEnd}
          />
        {:else}
          <div class="empty-slot">Area kerja kosong</div>
        {/each}
      </div>
    </div>

    <div
      class="column-card"
      class:active={activeMobileCol === 'done'}
      class:drag-over={dragOverCol === 'done'}
      ondragover={(e) => {
        e.preventDefault();
        dragOverCol = 'done';
      }}
      ondragleave={() => {
        if (dragOverCol === 'done') dragOverCol = null;
      }}
      ondrop={(e) => {
        dragOverCol = null;
        onDropColumn(e, 'done');
      }}
      role="region"
      aria-label="Kolom Done"
    >
      <div class="column-head">
        <div class="col-title"><span class="dot emerald"></span> Done</div>
        <span class="count-chip tabular-nums">{doneTasks.length}</span>
      </div>
      <div class="task-list" role="list">
        {#each doneTasks as task (task.id ?? task.title)}
          <TaskCard
            {task}
            onSelect={onSelectTask}
            onEdit={onEditTask}
            onArchive={onArchiveTask}
            onHardDelete={onHardDeleteTask}
            {onDragStart}
            {onDragEnd}
          />
        {:else}
          <div class="empty-slot">Belum ada tugas selesai</div>
        {/each}
      </div>
    </div>
  </div>
</section>

<style>
  .board-wrap { display: flex; flex-direction: column; gap: 14px; }

  .board-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: var(--shadow-sm);
  }

  .tag-filter-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
  }

  .filter-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-faint);
    flex-shrink: 0;
  }

  .tag-scroll {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    scrollbar-width: none;
    padding-right: 16px;
    -webkit-mask-image: linear-gradient(to right, black calc(100% - 18px), transparent 100%);
    mask-image: linear-gradient(to right, black calc(100% - 18px), transparent 100%);
  }

  .tag-scroll::-webkit-scrollbar { display: none; }

  .filter-chip {
    height: 30px;
    padding: 0 11px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface-subtle);
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }

  .filter-chip:hover { background: var(--surface-hover); color: var(--text); }

  .filter-chip.active {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .client-select {
    height: 36px;
    padding: 0 32px 0 11px;
    border-radius: 10px;
    border: 1px solid var(--border-strong);
    background-color: var(--surface);
    background-image: var(--select-arrow);
    background-repeat: no-repeat;
    background-position: right 9px center;
    background-size: 14px;
    color: var(--text);
    font-family: var(--font-body);
    font-size: 12.5px;
    font-weight: 600;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
  }

  .toolbar-add { height: 36px; padding: 0 14px; }

  @media (max-width: 760px) {
    .board-toolbar { flex-direction: column; align-items: stretch; }
    .toolbar-actions { justify-content: space-between; }
    .client-select { flex: 1; }
  }

  .mobile-col-tabs { display: none; gap: 8px; }

  .board-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
  }

  .column-card {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 16px;
    display: flex;
    flex-direction: column;
    min-height: 360px;
    max-height: calc(100vh - 200px);
    overflow: hidden;
    transition: border-color 0.15s ease, background 0.15s ease;
  }

  .column-card.drag-over {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .column-head {
    padding: 12px 15px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }

  .col-title {
    font-family: var(--font-display);
    font-size: 14.5px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .dot { width: 8px; height: 8px; border-radius: 50%; }
  .dot.amber { background: var(--warning); }
  .dot.indigo { background: var(--accent); }
  .dot.emerald { background: var(--success); }

  .count-chip {
    min-width: 24px;
    height: 24px;
    padding: 0 7px;
    border-radius: 7px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-soft);
  }

  .task-list {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  @media (max-width: 900px) {
    .mobile-col-tabs { display: flex; }
    .mobile-col-tabs button {
      flex: 1;
      padding: 8px 10px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text-soft);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .mobile-col-tabs button.active {
      background: var(--accent-soft);
      border-color: var(--accent);
      color: var(--accent);
    }

    .board-grid { grid-template-columns: 1fr; }
    .column-card { display: none; max-height: none; }
    .column-card.active { display: flex; }
  }
</style>
