<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Task } from '$lib/types';
  import { formatDateTimeTz } from '$lib/utils/datetime';
  import { renderMarkdown } from '$lib/utils/markdown';

  let {
    task,
    isHidden = false,
    onSelect,
    onEdit,
    onArchive,
    onHardDelete,
    onDragStart,
    onDragEnd
  }: {
    task: Task;
    isHidden?: boolean;
    onSelect: (task: Task) => void;
    onEdit: (task: Task, event: Event) => void;
    onArchive: (task: Task, event: Event) => void;
    onHardDelete: (task: Task, event: Event) => void;
    onDragStart?: (event: DragEvent, task: Task) => void;
    onDragEnd?: (event: DragEvent) => void;
  } = $props();

  let isOverdue = $derived(
    Boolean(task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done' && task.status !== 'archived')
  );
</script>

<div
  class="task-item"
  class:overdue={isOverdue}
  draggable={!isHidden}
  ondragstart={(e) => !isHidden && onDragStart?.(e, task)}
  ondragend={(e) => onDragEnd?.(e)}
  onclick={() => onSelect(task)}
  onkeydown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(task);
    }
  }}
  role="button"
  tabindex="0"
>
  <div class="task-top">
    <span class="task-title">{task.title}</span>
    <span class="priority-pill {task.priority}">{task.priority}</span>
  </div>

  {#if task.project_or_client || task.requester}
    <div class="context-line">
      {#if task.project_or_client}<span class="ctx-pill">{task.project_or_client}</span>{/if}
      {#if task.requester}<span class="ctx-from">dari {task.requester}</span>{/if}
    </div>
  {/if}

  {#if task.tags && task.tags.length > 0}
    <div class="task-tags">
      {#each task.tags as tag}
        <span class="tag-pill">#{tag}</span>
      {/each}
    </div>
  {/if}

  {#if task.notes}
    <div class="task-notes markdown-body">{@html renderMarkdown(task.notes)}</div>
  {/if}

  {#if task.start_date || task.due_date}
    <div class="task-meta tabular-nums">
      {#if task.start_date}
        <span><Icon name="rocket" /> Mulai · {formatDateTimeTz(task.start_date, 'Asia/Jakarta', true)}</span>
      {/if}
      {#if task.due_date}
        <span><Icon name="clock" /> Deadline · {formatDateTimeTz(task.due_date, 'Asia/Jakarta', true)}</span>
      {/if}
    </div>
  {/if}

  {#if task.external_links && task.external_links.length > 0}
    <div class="card-footer">
      {#each task.external_links as link, i}
        <a
          href={typeof link === 'string' ? link : link.url}
          target="_blank"
          rel="noopener noreferrer"
          class="task-link"
          onclick={(e) => e.stopPropagation()}
        >
          <Icon name="link" /> {typeof link === 'string' ? `Link ${i + 1}` : link.title || `Link ${i + 1}`}
        </a>
      {/each}
    </div>
  {/if}

  <div class="card-actions">
    <button
      class="mini-icon-btn"
      onclick={(e) => onEdit(task, e)}
      data-tooltip="Edit tugas"
      data-tooltip-pos="top"
      aria-label="Edit tugas"
    >
      <Icon name="edit" />
    </button>

    {#if !isHidden}
      <button
        class="mini-icon-btn"
        onclick={(e) => onArchive(task, e)}
        data-tooltip="Arsipkan tugas"
        data-tooltip-pos="top-end"
        aria-label="Arsipkan tugas"
      >
        <Icon name="archive" />
      </button>
    {:else}
      <button
        class="mini-icon-btn danger"
        onclick={(e) => onHardDelete(task, e)}
        data-tooltip="Hapus permanen"
        data-tooltip-pos="top-end"
        aria-label="Hapus permanen"
      >
        <Icon name="circle-x" />
      </button>
    {/if}
  </div>
</div>

<style>
  .task-item {
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 13px 10px;
    box-shadow: var(--shadow-sm);
    cursor: pointer;
    transition: transform 0.12s ease, border-color 0.12s ease;
  }

  .task-item:hover {
    transform: translateY(-1px);
    border-color: var(--border-strong);
  }

  :global(.task-item.dragging) {
    opacity: 0.5;
    border-color: var(--accent);
  }

  .task-item.overdue {
    border-left: 3px solid var(--danger);
  }

  .task-item.overdue .task-title { color: var(--danger); }

  .task-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 6px;
  }

  .task-title {
    font-family: var(--font-display);
    font-size: 13.5px;
    font-weight: 700;
    line-height: 1.35;
  }

  .priority-pill {
    flex-shrink: 0;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.03em;
    padding: 2px 7px;
    border-radius: 6px;
    text-transform: uppercase;
  }
  .priority-pill.urgent { background: var(--danger-soft); color: var(--danger); }
  .priority-pill.high { background: var(--warning-soft); color: var(--warning); }
  .priority-pill.medium { background: var(--info-soft); color: var(--info); }
  .priority-pill.low { background: var(--success-soft); color: var(--success); }

  .context-line {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 6px;
    font-size: 11px;
  }

  .ctx-pill {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text-soft);
    padding: 1px 7px;
    border-radius: 6px;
    font-weight: 600;
  }

  .ctx-from { color: var(--text-faint); }

  .task-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 6px;
  }

  .tag-pill {
    font-size: 10.5px;
    font-weight: 600;
    background: var(--accent-soft);
    color: var(--accent);
    padding: 2px 7px;
    border-radius: 999px;
  }

  .task-notes.markdown-body {
    font-size: 12.5px;
    color: var(--text-soft);
    line-height: 1.45;
    margin: 0 0 8px;
  }

  .task-meta {
    font-size: 11px;
    color: var(--text-soft);
    background: var(--surface-subtle);
    border-radius: 8px;
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 6px;
  }

  .task-meta span { display: flex; align-items: center; gap: 6px; }
  .task-meta :global(svg) { width: 12px; height: 12px; flex-shrink: 0; }

  .card-actions {
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    margin-top: 6px;
  }

  .mini-icon-btn {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    cursor: pointer;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-soft);
  }

  .mini-icon-btn :global(svg) { width: 13px; height: 13px; }
  .mini-icon-btn:hover { background: var(--surface-hover); color: var(--text); }
  .mini-icon-btn.danger { color: var(--danger); }
  .mini-icon-btn.danger:hover { background: var(--danger-soft); }
</style>
