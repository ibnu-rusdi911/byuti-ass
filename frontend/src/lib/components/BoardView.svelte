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
    <div class="filters">
      <button class="filter-chip" class:active={selectedTag === ''} onclick={() => (selectedTag = '')}>
        Semua Tag
      </button>
      {#each availableTags as tag}
        <button class="filter-chip" class:active={selectedTag === tag} onclick={() => (selectedTag = tag)}>
          #{tag}
        </button>
      {/each}

      {#if availableClients.length > 0}
        <select class="client-select" bind:value={selectedClient}>
          <option value="">Semua Klien/Proyek</option>
          {#each availableClients as c}
            <option value={c}>{c}</option>
          {/each}
        </select>
      {/if}
    </div>

    <button class="pill-btn" onclick={onAddManual}>
      <Icon name="plus" /> Tambah Tugas
    </button>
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
    <div class="column-card" class:active={activeMobileCol === 'todo'}>
      <div class="column-head">
        <div>
          <div class="col-title"><span class="dot amber"></span> To Do</div>
          <div class="col-sub">{todoTasks.length} menunggu dikerjakan</div>
        </div>
        <span class="count-chip tabular-nums">{todoTasks.length}</span>
      </div>
      <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => onDropColumn(e, 'todo')} role="list">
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

    <div class="column-card" class:active={activeMobileCol === 'doing'}>
      <div class="column-head">
        <div>
          <div class="col-title"><span class="dot indigo"></span> Doing</div>
          <div class="col-sub">Sedang dikerjakan</div>
        </div>
        <span class="count-chip tabular-nums">{doingTasks.length}</span>
      </div>
      <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => onDropColumn(e, 'doing')} role="list">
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

    <div class="column-card" class:active={activeMobileCol === 'done'}>
      <div class="column-head">
        <div>
          <div class="col-title"><span class="dot emerald"></span> Done</div>
          <div class="col-sub">Selesai baru-baru ini</div>
        </div>
        <span class="count-chip tabular-nums">{doneTasks.length}</span>
      </div>
      <div class="task-list" ondragover={(e) => e.preventDefault()} ondrop={(e) => onDropColumn(e, 'done')} role="list">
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
    flex-wrap: wrap;
  }

  .filters {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
  }

  .filter-chip {
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }

  .filter-chip.active {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }

  .client-select {
    padding: 5px 10px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    font-size: 12px;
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
    max-height: calc(100vh - 210px);
    overflow: hidden;
  }

  .column-head {
    padding: 14px 16px 12px;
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

  .col-sub { font-size: 11.5px; color: var(--text-faint); margin-top: 2px; }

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
