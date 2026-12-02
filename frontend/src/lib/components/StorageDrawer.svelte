<script lang="ts">
  import Icon from './Icon.svelte';
  import TaskCard from './TaskCard.svelte';
  import type { Task } from '$lib/types';

  let {
    open = $bindable(),
    pendingTasks,
    archivedTasks,
    selectedArchiveIds = $bindable(),
    deleteBeforeDate = $bindable(),
    onSelectTask,
    onEditTask,
    onArchiveTask,
    onHardDeleteTask,
    onDeleteSelected,
    onDeleteAll,
    onDeleteByDate
  }: {
    open: boolean;
    pendingTasks: Task[];
    archivedTasks: Task[];
    selectedArchiveIds: string[];
    deleteBeforeDate: string;
    onSelectTask: (task: Task) => void;
    onEditTask: (task: Task, event: Event) => void;
    onArchiveTask: (task: Task, event: Event) => void;
    onHardDeleteTask: (task: Task, event: Event) => void;
    onDeleteSelected: () => void;
    onDeleteAll: () => void;
    onDeleteByDate: () => void;
  } = $props();

  function toggleArchiveSelection(id: string | undefined) {
    if (!id) return;
    if (selectedArchiveIds.includes(id)) {
      selectedArchiveIds = selectedArchiveIds.filter((i) => i !== id);
    } else {
      selectedArchiveIds = [...selectedArchiveIds, id];
    }
  }

  function toggleAllArchives() {
    if (selectedArchiveIds.length === archivedTasks.length) {
      selectedArchiveIds = [];
    } else {
      selectedArchiveIds = archivedTasks.map((t) => t.id).filter((id): id is string => Boolean(id));
    }
  }
</script>

<div class="scrim" class:show={open} onclick={() => (open = false)} role="presentation"></div>
<div class="hidden-panel" class:open={open}>
  <div class="hidden-panel-head">
    <h2>Penyimpanan</h2>
    <button
      class="close-btn"
      onclick={() => (open = false)}
      data-tooltip="Tutup (Esc)"
      data-tooltip-pos="left"
      aria-label="Tutup"
    ><Icon name="x" /></button>
  </div>

  <div class="hidden-panel-body">
    <h3 class="section-title">Pending ({pendingTasks.length})</h3>
    <div class="task-list-mini">
      {#each pendingTasks as task (task.id ?? task.title)}
        <TaskCard
          {task}
          isHidden={true}
          onSelect={onSelectTask}
          onEdit={onEditTask}
          onArchive={onArchiveTask}
          onHardDelete={onHardDeleteTask}
        />
      {:else}
        <div class="empty-slot">Tidak ada tugas tertunda.</div>
      {/each}
    </div>

    <h3 class="section-title" style="margin-top: 28px;">Arsip ({archivedTasks.length})</h3>

    {#if archivedTasks.length > 0}
      <div class="archive-controls">
        <label class="check-all-label">
          <input
            type="checkbox"
            checked={selectedArchiveIds.length === archivedTasks.length}
            onchange={toggleAllArchives}
          />
          Pilih Semua
        </label>

        <div class="archive-actions-row">
          <button
            class="archive-btn danger"
            onclick={onDeleteSelected}
            disabled={selectedArchiveIds.length === 0}
          >
            Hapus Terpilih ({selectedArchiveIds.length})
          </button>
          <button class="archive-btn" onclick={onDeleteAll}>Kosongkan</button>
        </div>

        <div class="archive-date-row">
          <span>Hapus sebelum:</span>
          <input type="date" bind:value={deleteBeforeDate} class="date-picker-mini" />
          <button class="archive-btn" onclick={onDeleteByDate} disabled={!deleteBeforeDate}>Go</button>
        </div>
      </div>
    {/if}

    <div class="task-list-mini">
      {#each archivedTasks as task (task.id ?? task.title)}
        <div class="archive-wrapper">
          <input
            type="checkbox"
            class="archive-checkbox"
            checked={Boolean(task.id && selectedArchiveIds.includes(task.id))}
            onchange={() => toggleArchiveSelection(task.id)}
          />
          <div class="archive-card-content">
            <TaskCard
              {task}
              isHidden={true}
              onSelect={onSelectTask}
              onEdit={onEditTask}
              onArchive={onArchiveTask}
              onHardDelete={onHardDeleteTask}
            />
          </div>
        </div>
      {:else}
        <div class="empty-slot">Arsip bersih.</div>
      {/each}
    </div>
  </div>
</div>

<style>
  .section-title {
    font-family: var(--font-display);
    font-size: 13.5px;
    font-weight: 700;
    color: var(--text-soft);
    border-bottom: 1px solid var(--border);
    padding-bottom: 8px;
    margin-bottom: 12px;
    margin-top: 0;
  }

  .archive-date-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--text-faint);
  }

  .date-picker-mini {
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text);
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-family: inherit;
  }
</style>
