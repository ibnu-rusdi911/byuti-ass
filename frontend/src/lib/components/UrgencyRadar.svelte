<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Task } from '$lib/types';
  import { formatDateTimeTz } from '$lib/utils/datetime';

  let {
    tasks,
    onSelectTask,
    onMarkDone,
    onSetDoing,
    onPostponeTomorrow,
    onAddManual,
    onOpenBoard
  }: {
    tasks: Task[];
    onSelectTask: (task: Task) => void;
    onMarkDone: (task: Task) => void;
    onSetDoing: (task: Task) => void;
    onPostponeTomorrow: (task: Task) => void;
    onAddManual: () => void;
    onOpenBoard: () => void;
  } = $props();

  let collapsedOnMobile = $state(false);

  let activeTasks = $derived(
    tasks.filter((t) => ['todo', 'doing', 'pending'].includes((t.status || '').toLowerCase()))
  );

  let nowMs = $derived(Date.now());
  let soonLimitMs = $derived(nowMs + 48 * 60 * 60 * 1000);

  let overdueTasks = $derived(
    activeTasks.filter((t) => t.due_date && new Date(t.due_date).getTime() < nowMs)
  );

  let dueSoonTasks = $derived(
    activeTasks.filter((t) => {
      if (!t.due_date) return false;
      const ms = new Date(t.due_date).getTime();
      return ms >= nowMs && ms <= soonLimitMs;
    })
  );

  let focusTasks = $derived(
    activeTasks
      .filter((t) => {
        const isOverdue = t.due_date && new Date(t.due_date).getTime() < nowMs;
        const isSoon =
          t.due_date &&
          new Date(t.due_date).getTime() >= nowMs &&
          new Date(t.due_date).getTime() <= soonLimitMs;
        return !isOverdue && !isSoon && (t.status === 'doing' || t.priority === 'urgent' || t.priority === 'high');
      })
      .slice(0, 6)
  );

  let otherActiveTasksAll = $derived.by(() => {
    const shownIds = new Set(
      [...overdueTasks, ...dueSoonTasks, ...focusTasks].map((t) => t.id ?? t.title)
    );
    return activeTasks.filter((t) => !shownIds.has(t.id ?? t.title));
  });

  let otherActiveTasks = $derived(otherActiveTasksAll.slice(0, 8));

  function formatDeadline(iso: string | null | undefined): string {
    if (!iso) return '';
    return formatDateTimeTz(iso, 'Asia/Jakarta', true);
  }
</script>

<aside class="radar-panel" data-tour="radar" aria-label="Radar Deadline dan Fokus">
  <div class="radar-header">
    <div>
      <h3>Radar Prioritas</h3>
      <p class="tabular-nums">{activeTasks.length} tugas aktif · {overdueTasks.length} lewat tenggat</p>
    </div>
    <div class="radar-head-actions">
      <button
        class="radar-add-btn"
        onclick={onAddManual}
        data-tooltip="Tambah tugas manual"
        data-tooltip-pos="bottom-end"
      >
        <Icon name="plus" />
        <span>Tugas</span>
      </button>
      <button
        class="mobile-toggle"
        onclick={() => (collapsedOnMobile = !collapsedOnMobile)}
        data-tooltip={collapsedOnMobile ? 'Buka radar' : 'Tutup radar'}
        data-tooltip-pos="bottom-end"
        aria-label="Tutup atau buka radar"
      >
        <Icon name="chevron-down" />
      </button>
    </div>
  </div>

  <div class="radar-body" class:collapsed={collapsedOnMobile}>
    <!-- 1. OVERDUE -->
    <div class="radar-group">
      <div class="group-title danger">
        <Icon name="alert" />
        <span>Lewat Deadline ({overdueTasks.length})</span>
      </div>
      {#if overdueTasks.length === 0}
        <p class="group-empty">Aman, tidak ada tugas yang telat.</p>
      {:else}
        {#each overdueTasks as task (task.id ?? task.title)}
          <div class="radar-item danger">
            <button
              class="done-check"
              onclick={() => onMarkDone(task)}
              data-tooltip="Tandai selesai"
              data-tooltip-pos="right"
              aria-label="Tandai selesai"
            >
              <Icon name="check" />
            </button>
            <button class="item-main" onclick={() => onSelectTask(task)}>
              <span class="item-title">{task.title}</span>
              <span class="item-meta tabular-nums">
                {formatDeadline(task.due_date)}
                {#if task.project_or_client}· {task.project_or_client}{/if}
              </span>
            </button>
            <div class="radar-item-actions">
              {#if task.status !== 'doing'}
                <button
                  class="triage-btn"
                  onclick={() => onSetDoing(task)}
                  data-tooltip="Mulai kerjakan (Doing)"
                  data-tooltip-pos="top"
                  aria-label="Mulai kerjakan"
                >
                  <Icon name="rocket" />
                </button>
              {/if}
              <button
                class="triage-btn"
                onclick={() => onPostponeTomorrow(task)}
                data-tooltip="Undur ke besok"
                data-tooltip-pos="top-end"
                aria-label="Undur deadline ke besok"
              >
                <Icon name="clock" />
              </button>
              <span class="prio-tag {task.priority}">{task.priority}</span>
            </div>
          </div>
        {/each}
      {/if}
    </div>

    <!-- 2. DUE SOON -->
    <div class="radar-group">
      <div class="group-title warning">
        <Icon name="clock" />
        <span>Jatuh Tempo ≤ 48 Jam ({dueSoonTasks.length})</span>
      </div>
      {#if dueSoonTasks.length === 0}
        <p class="group-empty">Tidak ada deadline mendesak dalam 48 jam.</p>
      {:else}
        {#each dueSoonTasks as task (task.id ?? task.title)}
          <div class="radar-item warning">
            <button
              class="done-check"
              onclick={() => onMarkDone(task)}
              data-tooltip="Tandai selesai"
              data-tooltip-pos="right"
              aria-label="Tandai selesai"
            >
              <Icon name="check" />
            </button>
            <button class="item-main" onclick={() => onSelectTask(task)}>
              <span class="item-title">{task.title}</span>
              <span class="item-meta tabular-nums">
                {formatDeadline(task.due_date)}
                {#if task.requester}· dari {task.requester}{/if}
              </span>
            </button>
            <div class="radar-item-actions">
              {#if task.status !== 'doing'}
                <button
                  class="triage-btn"
                  onclick={() => onSetDoing(task)}
                  data-tooltip="Mulai kerjakan (Doing)"
                  data-tooltip-pos="top"
                  aria-label="Mulai kerjakan"
                >
                  <Icon name="rocket" />
                </button>
              {/if}
              <button
                class="triage-btn"
                onclick={() => onPostponeTomorrow(task)}
                data-tooltip="Undur ke besok"
                data-tooltip-pos="top-end"
                aria-label="Undur deadline ke besok"
              >
                <Icon name="clock" />
              </button>
              <span class="prio-tag {task.priority}">{task.priority}</span>
            </div>
          </div>
        {/each}
      {/if}
    </div>

    <!-- 3. FOCUS -->
    <div class="radar-group">
      <div class="group-title focus">
        <Icon name="rocket" />
        <span>Fokus & Sedang Dikerjakan ({focusTasks.length})</span>
      </div>
      {#if focusTasks.length === 0}
        <p class="group-empty">Belum ada tugas berstatus Doing / prioritas tinggi.</p>
      {:else}
        {#each focusTasks as task (task.id ?? task.title)}
          <div class="radar-item">
            <button
              class="done-check"
              onclick={() => onMarkDone(task)}
              data-tooltip="Tandai selesai"
              data-tooltip-pos="right"
              aria-label="Tandai selesai"
            >
              <Icon name="check" />
            </button>
            <button class="item-main" onclick={() => onSelectTask(task)}>
              <span class="item-title">{task.title}</span>
              <span class="item-meta">
                {task.status.toUpperCase()}
                {#if task.project_or_client}· {task.project_or_client}{/if}
              </span>
            </button>
            <div class="radar-item-actions">
              {#if task.status !== 'doing'}
                <button
                  class="triage-btn"
                  onclick={() => onSetDoing(task)}
                  data-tooltip="Mulai kerjakan (Doing)"
                  data-tooltip-pos="top-end"
                  aria-label="Mulai kerjakan"
                >
                  <Icon name="rocket" />
                </button>
              {/if}
              <span class="prio-tag {task.priority}">{task.priority}</span>
            </div>
          </div>
        {/each}
      {/if}
    </div>

    <!-- 4. DAFTAR TUGAS LAINNYA (TODO / MASUK) -->
    {#if otherActiveTasksAll.length > 0}
      <div class="radar-group">
        <div class="group-title todo">
          <Icon name="kanban" />
          <span>Daftar Tugas Masuk ({otherActiveTasksAll.length})</span>
        </div>
        {#each otherActiveTasks as task (task.id ?? task.title)}
          <div class="radar-item">
            <button
              class="done-check"
              onclick={() => onMarkDone(task)}
              data-tooltip="Tandai selesai"
              data-tooltip-pos="right"
              aria-label="Tandai selesai"
            >
              <Icon name="check" />
            </button>
            <button class="item-main" onclick={() => onSelectTask(task)}>
              <span class="item-title">{task.title}</span>
              <span class="item-meta tabular-nums">
                {task.status.toUpperCase()}
                {#if task.due_date}· {formatDeadline(task.due_date)}{/if}
                {#if task.project_or_client}· {task.project_or_client}{/if}
              </span>
            </button>
            <div class="radar-item-actions">
              <button
                class="triage-btn"
                onclick={() => onSetDoing(task)}
                data-tooltip="Mulai kerjakan (Doing)"
                data-tooltip-pos="top-end"
                aria-label="Mulai kerjakan"
              >
                <Icon name="rocket" />
              </button>
              <span class="prio-tag {task.priority}">{task.priority}</span>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <div class="radar-footer">
    <button type="button" class="board-jump-btn" onclick={onOpenBoard}>
      <span>Lihat semua di Board (Kanban)</span>
      <span aria-hidden="true">→</span>
    </button>
  </div>
</aside>

<style>
  .radar-panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 122px);
    overflow: hidden;
  }

  .radar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .radar-header h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
  }

  .radar-header p {
    margin: 2px 0 0;
    font-size: 12px;
    color: var(--text-faint);
  }

  .radar-head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .radar-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 11px;
    border-radius: 9px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .radar-add-btn:hover { background: var(--surface-hover); }
  .radar-add-btn :global(svg) { width: 14px; height: 14px; }

  .mobile-toggle {
    display: none;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface-subtle);
    color: var(--text-soft);
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .mobile-toggle :global(svg) { width: 14px; height: 14px; }

  .radar-body {
    flex: 1;
    overflow-y: auto;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .group-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin-bottom: 8px;
  }

  .group-title :global(svg) { width: 14px; height: 14px; }
  .group-title.danger { color: var(--danger); }
  .group-title.warning { color: var(--warning); }
  .group-title.focus { color: var(--accent); }
  .group-title.todo { color: var(--text-soft); }

  .radar-footer {
    padding: 10px 14px;
    border-top: 1px solid var(--border);
    background: var(--surface-subtle);
    flex-shrink: 0;
  }

  .board-jump-btn {
    width: 100%;
    height: 34px;
    border-radius: 9px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-family: var(--font-body);
    font-size: 12.5px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease;
  }

  .board-jump-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  .group-empty {
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--surface-subtle);
    font-size: 12.5px;
    color: var(--text-faint);
  }

  .radar-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 10px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--surface);
    margin-bottom: 6px;
    transition: background 0.12s ease, border-color 0.12s ease;
  }

  .radar-item:hover { background: var(--surface-subtle); }
  .radar-item.danger { border-left: 3px solid var(--danger); }
  .radar-item.warning { border-left: 3px solid var(--warning); }

  .done-check {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    border: 1.5px solid var(--border-strong);
    background: transparent;
    color: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }

  .done-check :global(svg) { width: 13px; height: 13px; }
  .done-check:hover {
    border-color: var(--success);
    background: var(--success-soft);
    color: var(--success);
  }

  .item-main {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    text-align: left;
    padding: 0;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .item-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .item-meta {
    font-size: 11.5px;
    color: var(--text-faint);
  }

  .radar-item-actions {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }

  .triage-btn {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface-subtle);
    color: var(--text-soft);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }

  .triage-btn :global(svg) { width: 12px; height: 12px; }
  .triage-btn:hover { background: var(--accent-soft); color: var(--accent); border-color: var(--accent); }

  .prio-tag {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 2px 7px;
    border-radius: 6px;
    flex-shrink: 0;
  }
  .prio-tag.urgent { background: var(--danger-soft); color: var(--danger); }
  .prio-tag.high { background: var(--warning-soft); color: var(--warning); }
  .prio-tag.medium { background: var(--info-soft); color: var(--info); }
  .prio-tag.low { background: var(--success-soft); color: var(--success); }

  @media (max-width: 960px) {
    .radar-panel { max-height: none; }
    .mobile-toggle { display: flex; }
    .radar-body.collapsed { display: none; }
  }
</style>
