<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Task, TaskLog } from '$lib/types';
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
  {@const startTimestamp = task.start_date || task.start_time}
  <div class="modal-overlay" onclick={onClose} role="presentation">
    <div
      class="modal-content"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => { if (e.key === 'Escape') onClose(); e.stopPropagation(); }}
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >
      <div class="modal-header">
        <h2>{task.title}</h2>
        <button class="close-btn" onclick={onClose}><Icon name="x" /></button>
      </div>

      <div class="modal-body">
        <div class="modal-meta">
          <span class="badge">{task.status}</span>
          <span class="badge">{task.priority}</span>
        </div>

        {#if task.notes}
          <div class="modal-notes">
            <strong>Deskripsi</strong>
            <div class="markdown-body">{@html renderMarkdown(task.notes)}</div>
          </div>
        {/if}

        <div class="modal-times">
          <p><strong>Mulai:</strong> {startTimestamp ? new Date(startTimestamp).toLocaleString('id-ID') : '-'}</p>
          <p><strong>Deadline:</strong> {task.due_date ? new Date(task.due_date).toLocaleString('id-ID') : '-'}</p>
        </div>

        {#if task.external_links && task.external_links.length > 0}
          <div class="card-footer" style="margin-top:10px;">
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
          <button class="pill-btn" onclick={onEdit}><Icon name="edit" /> Edit Manual</button>
          <button class="pill-btn danger" onclick={() => onArchive(task)}>
            <Icon name="trash" /> Hapus (Arsip)
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-meta { display: flex; gap: 8px; margin-bottom: 16px; }
  .badge {
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    background: rgba(255, 255, 255, 0.10);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    padding: 4px 10px;
    color: var(--text-soft);
  }
  .modal-notes {
    background: rgba(255, 255, 255, 0.06);
    padding: 14px;
    border-radius: 14px;
    margin-bottom: 16px;
  }
  .modal-notes strong {
    font-family: var(--font-display);
    font-size: 12px;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--text-soft);
  }
  .modal-notes .markdown-body { color: var(--text-soft); font-size: 13px; }
  .modal-times p { margin: 5px 0; font-size: 13px; color: var(--text-soft); }
  .modal-body hr { border: 0; border-top: 1px solid rgba(255, 255, 255, 0.10); margin: 20px 0; }
  .modal-body h3 { font-family: var(--font-display); font-size: 13.5px; margin: 0 0 10px; font-weight: 600; }
  .log-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 4px; }
  .log-list li { padding: 8px 0; border-bottom: 1px dashed rgba(255, 255, 255, 0.1); font-size: 12.5px; color: var(--text-soft); }
  .log-list small { color: var(--text-faint); display: block; margin-bottom: 2px; }
  .empty-log { font-style: italic; color: var(--text-faint); font-size: 13px; }
  .modal-actions { display: flex; gap: 10px; margin-top: 6px; }
  .modal-actions .pill-btn { flex: 1; justify-content: center; }
</style>
