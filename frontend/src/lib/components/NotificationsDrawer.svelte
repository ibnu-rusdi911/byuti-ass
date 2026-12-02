<script lang="ts">
  import Icon from './Icon.svelte';
  import type { BriefingItem } from '$lib/types';
  import { renderMarkdown } from '$lib/utils/markdown';

  let {
    open = $bindable(),
    briefings,
    unreadCount,
    onMarkAllRead,
    onDeleteSelected,
    onDeleteAll,
    onDeleteSingle
  }: {
    open: boolean;
    briefings: BriefingItem[];
    unreadCount: number;
    onMarkAllRead: () => void;
    onDeleteSelected: (ids: string[]) => void;
    onDeleteAll: () => void;
    onDeleteSingle: (id: string) => void;
  } = $props();

  let selectedIds = $state<string[]>([]);

  function closePanel() {
    open = false;
    if (unreadCount > 0) onMarkAllRead();
  }

  function toggleSelection(id: string) {
    if (selectedIds.includes(id)) {
      selectedIds = selectedIds.filter((i) => i !== id);
    } else {
      selectedIds = [...selectedIds, id];
    }
  }

  function toggleAll() {
    if (selectedIds.length === briefings.length) {
      selectedIds = [];
    } else {
      selectedIds = briefings.map((b) => b.id);
    }
  }
</script>

<div class="scrim" class:show={open} style="z-index: 105;" onclick={closePanel} role="presentation"></div>
<div class="hidden-panel" class:open={open}>
  <div class="hidden-panel-head">
    <h2>Briefing & Laporan {#if unreadCount > 0}({unreadCount}){/if}</h2>
    <button
      class="close-btn"
      onclick={closePanel}
      data-tooltip="Tutup (Esc)"
      data-tooltip-pos="left"
      aria-label="Tutup"
    ><Icon name="x" /></button>
  </div>

  <div class="hidden-panel-body">
    {#if briefings.length > 0}
      <div class="archive-controls" style="margin-bottom: 14px;">
        <label class="check-all-label">
          <input
            type="checkbox"
            checked={selectedIds.length === briefings.length}
            onchange={toggleAll}
          />
          Pilih Semua
        </label>
        <div class="archive-actions-row">
          <button
            class="archive-btn danger"
            onclick={() => {
              onDeleteSelected(selectedIds);
              selectedIds = [];
            }}
            disabled={selectedIds.length === 0}
          >
            Hapus Terpilih ({selectedIds.length})
          </button>
          <button
            class="archive-btn"
            onclick={() => {
              onDeleteAll();
              selectedIds = [];
            }}
          >
            Bersihkan Semua
          </button>
        </div>
      </div>
    {/if}

    <div class="task-list-mini">
      {#each briefings as item (item.id)}
        <div class="archive-wrapper">
          <input
            type="checkbox"
            class="archive-checkbox"
            checked={selectedIds.includes(item.id)}
            onchange={() => toggleSelection(item.id)}
          />
          <div class="archive-card-content">
            <div class="notif-card" class:unread={!item.is_read}>
              <div class="notif-header">
                <strong>{item.title}</strong>
                <div class="notif-actions">
                  <small class="tabular-nums">
                    {new Date(item.created_at).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </small>
                  <button
                    class="notif-delete-btn"
                    onclick={(e) => {
                      e.stopPropagation();
                      onDeleteSingle(item.id);
                    }}
                    data-tooltip="Hapus riwayat"
                    data-tooltip-pos="left"
                    aria-label="Hapus riwayat"
                  >
                    <Icon name="x" />
                  </button>
                </div>
              </div>
              <div class="notif-body markdown-body">
                {@html renderMarkdown(item.content)}
              </div>
            </div>
          </div>
        </div>
      {:else}
        <div class="empty-slot">Belum ada riwayat briefing atau laporan.</div>
      {/each}
    </div>
  </div>
</div>

<style>
  .notif-card {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px;
  }

  .notif-card.unread {
    background: var(--accent-soft);
    border-color: var(--accent);
  }

  .notif-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 6px;
  }

  .notif-header strong {
    font-family: var(--font-display);
    font-size: 13px;
    color: var(--text);
  }

  .notif-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .notif-header small { font-size: 11px; color: var(--text-faint); }
  .notif-body { font-size: 12.5px; color: var(--text-soft); }

  .notif-delete-btn {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-faint);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2px;
    border-radius: 4px;
  }
  .notif-delete-btn :global(svg) { width: 12px; height: 12px; }
  .notif-delete-btn:hover { color: var(--danger); }
</style>
