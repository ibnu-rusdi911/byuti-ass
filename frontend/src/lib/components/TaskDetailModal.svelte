<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Task, TaskLog } from '$lib/types';
  import { formatDateTimeTz } from '$lib/utils/datetime';
  import { renderMarkdown } from '$lib/utils/markdown';

  let {
    task,
    taskLogs,
    onClose,
    onEdit,
    onArchive
  }: {
    task: Task | null;
    taskLogs: TaskLog[];
    onClose: () => void;
    onEdit: () => void;
    onArchive: (task: Task) => void;
  } = $props();
</script>

{#if task}
  <div class="modal-overlay" onclick={onClose} role="presentation">
    <div
      class="modal-content"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => {
        if (e.key === 'Escape') onClose();
        e.stopPropagation();
      }}
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >
      <div class="modal-header">
        <h2>{task.title}</h2>
        <button
          class="close-btn"
          onclick={onClose}
          data-tooltip="Tutup (Esc)"
          data-tooltip-pos="left"
          aria-label="Tutup"
        ><Icon name="x" /></button>
      </div>

      <div class="modal-body">
        <div class="modal-meta">
          <span class="badge">{task.status}</span>
          <span class="badge">{task.priority}</span>
          {#if task.project_or_client}<span class="badge">{task.project_or_client}</span>{/if}
          {#if task.requester}<span class="badge">Dari: {task.requester}</span>{/if}
        </div>

        {#if task.tags && task.tags.length > 0}
          <div class="detail-tags">
            {#each task.tags as tag}
              <span class="detail-tag">#{tag}</span>
            {/each}
          </div>
        {/if}

        {#if task.notes}
          <div class="modal-notes">
            <strong>Deskripsi</strong>
            <div class="markdown-body">{@html renderMarkdown(task.notes)}</div>
          </div>
        {/if}

        {#if task.raw_source_text}
          <details class="raw-source">
            <summary>Lihat pesan sumber asli ({task.source_type || 'paste'})</summary>
            <pre>{task.raw_source_text}</pre>
          </details>
        {/if}

        <div class="modal-times tabular-nums">
          <p><strong>Mulai:</strong> {formatDateTimeTz(task.start_date)}</p>
          <p><strong>Deadline:</strong> {formatDateTimeTz(task.due_date)}</p>
          {#if task.completed_at}
            <p><strong>Selesai:</strong> {formatDateTimeTz(task.completed_at)}</p>
          {/if}
        </div>

        {#if task.external_links && task.external_links.length > 0}
          <div class="card-footer detail-links">
            {#each task.external_links as link, i}
              <a
                href={typeof link === 'string' ? link : link.url}
                target="_blank"
                rel="noopener noreferrer"
                class="task-link"
              >
                <Icon name="link" /> {typeof link === 'string' ? `Link ${i + 1}` : link.title || `Link ${i + 1}`}
              </a>
            {/each}
          </div>
        {/if}

        <hr />

        <h3>Log Perpindahan Status</h3>
        {#if taskLogs.length > 0}
          <ul class="log-list tabular-nums">
            {#each taskLogs as log}
              <li>
                <small>{formatDateTimeTz(log.changed_at)}</small>
                Berubah dari <b>{log.old_status || 'Baru'}</b> menjadi <b>{log.new_status}</b>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="empty-log">Belum ada rekaman log perubahan.</p>
        {/if}

        <hr />

        <div class="modal-actions">
          <button class="pill-btn" onclick={onEdit}><Icon name="edit" /> Edit Manual</button>
          <button class="pill-btn danger" onclick={() => onArchive(task)}>
            <Icon name="trash" /> Arsipkan
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .detail-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
  .detail-tag {
    font-size: 11.5px;
    font-weight: 600;
    background: var(--accent-soft);
    color: var(--accent);
    padding: 3px 9px;
    border-radius: 999px;
  }
  .badge {
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 3px 9px;
    color: var(--text-soft);
  }
  .modal-notes {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    padding: 12px 14px;
    border-radius: 12px;
    margin-bottom: 14px;
  }
  .modal-notes strong {
    display: block;
    font-family: var(--font-display);
    font-size: 11.5px;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--text-faint);
    margin-bottom: 6px;
  }
  .modal-notes .markdown-body { color: var(--text); font-size: 13px; }
  .raw-source {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 12px;
  }
  .raw-source summary { cursor: pointer; font-weight: 600; color: var(--text-soft); }
  .raw-source pre {
    margin: 8px 0 0;
    white-space: pre-wrap;
    font-family: var(--font-body);
    color: var(--text-soft);
  }
  .modal-times p { margin: 4px 0; font-size: 13px; color: var(--text-soft); }
  .detail-links { margin-top: 10px; }
  .modal-body hr { border: 0; border-top: 1px solid var(--border); margin: 16px 0; }
  .modal-body h3 { font-family: var(--font-display); font-size: 13.5px; margin: 0 0 8px; font-weight: 700; }
  .log-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 4px; }
  .log-list li { padding: 7px 0; border-bottom: 1px dashed var(--border); font-size: 12.5px; color: var(--text-soft); }
  .log-list small { color: var(--text-faint); display: block; margin-bottom: 2px; }
  .empty-log { font-style: italic; color: var(--text-faint); font-size: 13px; }
  .modal-actions { display: flex; gap: 10px; margin-top: 6px; }
  .modal-actions .pill-btn { flex: 1; }
</style>
