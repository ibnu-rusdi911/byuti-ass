<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Task } from '$lib/types';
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

  let startTimestamp = $derived(task.start_date || task.start_time);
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
  onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(task); } }}
  role="button"
  tabindex="0"
>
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
    <div class="task-notes markdown-body">{@html renderMarkdown(task.notes)}</div>
  {/if}

  {#if startTimestamp || task.due_date}
    <div class="task-meta">
      {#if startTimestamp}
        <span><Icon name="rocket" /> Mulai · {new Date(startTimestamp).toLocaleString('id-ID')}</span>
      {/if}
      {#if task.due_date}
        <span><Icon name="clock" /> Deadline · {new Date(task.due_date).toLocaleString('id-ID')}</span>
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
    <button class="mini-icon-btn" onclick={(e) => onEdit(task, e)} title="Edit Manual">
      <Icon name="edit" />
    </button>

    {#if !isHidden}
      <button class="mini-icon-btn" onclick={(e) => onArchive(task, e)} title="Arsipkan">
        <Icon name="archive" />
      </button>
    {:else}
      <button class="mini-icon-btn danger" onclick={(e) => onHardDelete(task, e)} title="Hapus Permanen">
        <Icon name="circle-x" />
      </button>
    {/if}
  </div>
</div>

<style>
  .task-item {
    background: rgba(255, 255, 255, 0.85);
    color: #2a2a35;
    border-radius: 16px;
    padding: 14px 14px 12px;
    box-shadow: 0 6px 18px rgba(10, 10, 30, 0.18);
    position: relative;
    cursor: pointer;
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .task-item:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 26px rgba(10, 10, 30, 0.26);
  }

  :global(.task-item.dragging) {
    opacity: 0.5;
    box-shadow: 0 0 0 2px var(--amber);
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

  .task-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 6px;
  }

  .task-title {
    font-family: var(--font-display);
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.3;
    color: #201f2b;
  }

  .priority-pill {
    flex-shrink: 0;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.03em;
    padding: 3px 8px;
    border-radius: 7px;
    text-transform: uppercase;
  }

  .priority-pill.high { background: var(--coral-soft); color: #a83a26; }
  .priority-pill.medium { background: var(--amber-soft); color: #966317; }
  .priority-pill.low { background: var(--mint-soft); color: #1c7a55; }

  .task-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-bottom: 8px;
  }

  .tag-pill {
    font-size: 10px;
    font-weight: 600;
    background: rgba(58, 67, 112, 0.10);
    color: #3a4370;
    padding: 2px 8px;
    border-radius: 10px;
  }

  .task-notes.markdown-body {
    font-size: 12.5px;
    color: #5b596a;
    line-height: 1.45;
    margin: 0 0 8px;
  }

  .task-meta {
    font-size: 11px;
    color: #7a7889;
    background: rgba(0, 0, 0, 0.035);
    border-radius: 8px;
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 6px;
  }

  .task-meta span {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .task-meta :global(svg) {
    width: 12px;
    height: 12px;
    flex-shrink: 0;
    opacity: 0.75;
  }

  .card-actions {
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    margin-top: 6px;
  }

  .mini-icon-btn {
    background: rgba(0, 0, 0, 0.05);
    border: none;
    cursor: pointer;
    width: 26px;
    height: 26px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #6b6980;
    opacity: 0.55;
    transition: opacity 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.12s ease;
  }

  .mini-icon-btn :global(svg) { width: 13px; height: 13px; }
  .mini-icon-btn:hover { opacity: 1; background: rgba(0, 0, 0, 0.09); color: #2a2a35; transform: scale(1.08); }
  .mini-icon-btn.danger { color: #c9503f; }
  .mini-icon-btn.danger:hover { opacity: 1; background: var(--coral-soft); color: #a83a26; }
</style>
