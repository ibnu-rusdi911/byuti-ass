<script lang="ts">
  import Icon from './Icon.svelte';
  import type { NotificationItem } from '$lib/types';
  import { renderMarkdown } from '$lib/utils/markdown';

  let {
    open = $bindable(),
    notifications = $bindable(),
    unreadCount
  }: {
    open: boolean;
    notifications: NotificationItem[];
    unreadCount: number;
  } = $props();

  let selectedNotifIds = $state<number[]>([]);

  function closeAndMarkRead() {
    open = false;
    notifications = notifications.map((n) => ({ ...n, isRead: true }));
  }

  function toggleNotifSelection(id: number) {
    if (selectedNotifIds.includes(id)) {
      selectedNotifIds = selectedNotifIds.filter((i) => i !== id);
    } else {
      selectedNotifIds = [...selectedNotifIds, id];
    }
  }

  function toggleAllNotifs() {
    if (selectedNotifIds.length === notifications.length) {
      selectedNotifIds = [];
    } else {
      selectedNotifIds = notifications.map((n) => n.id);
    }
  }

  function deleteSelectedNotifs() {
    if (selectedNotifIds.length === 0) return;
    notifications = notifications.filter((n) => !selectedNotifIds.includes(n.id));
    selectedNotifIds = [];
  }

  function clearAllNotifications() {
    notifications = [];
    selectedNotifIds = [];
  }

  function deleteNotification(id: number, event: Event) {
    event.stopPropagation();
    notifications = notifications.filter((n) => n.id !== id);
  }
</script>

<div class="scrim" class:show={open} style="z-index: 105;" onclick={closeAndMarkRead} role="presentation"></div>
<div class="hidden-panel" class:open={open}>
  <div class="hidden-panel-head">
    <h2>Notifikasi {#if unreadCount > 0}({unreadCount}){/if}</h2>
    <button class="close-btn" onclick={closeAndMarkRead}><Icon name="x" /></button>
  </div>

  <div class="hidden-panel-body">
    {#if notifications.length > 0}
      <div class="archive-controls" style="margin-bottom: 16px;">
        <label class="check-all-label">
          <input
            type="checkbox"
            checked={selectedNotifIds.length === notifications.length}
            onchange={toggleAllNotifs}
          />
          Pilih Semua
        </label>
        <div class="archive-actions-row">
          <button
            class="archive-btn danger"
            onclick={deleteSelectedNotifs}
            disabled={selectedNotifIds.length === 0}
          >
            Hapus Terpilih ({selectedNotifIds.length})
          </button>
          <button class="archive-btn" onclick={clearAllNotifications}>Bersihkan Semua</button>
        </div>
      </div>
    {/if}

    <div class="task-list-mini">
      {#each [...notifications].reverse() as notif (notif.id)}
        <div class="archive-wrapper">
          <input
            type="checkbox"
            class="archive-checkbox"
            checked={selectedNotifIds.includes(notif.id)}
            onchange={() => toggleNotifSelection(notif.id)}
          />
          <div class="archive-card-content">
            <div class="notif-card" class:unread={!notif.isRead}>
              <div class="notif-header">
                <strong>{notif.title}</strong>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <small>{new Date(notif.date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</small>
                  <button class="notif-delete-btn" onclick={(e) => deleteNotification(notif.id, e)} title="Hapus Notifikasi">
                    <Icon name="x" />
                  </button>
                </div>
              </div>
              <div class="notif-body markdown-body">
                {@html renderMarkdown(notif.message)}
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

<style>
  .notif-card {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 12px;
    padding: 14px;
    margin-bottom: 10px;
    transition: background 0.2s;
  }

  .notif-card.unread {
    background: rgba(146, 227, 196, 0.1);
    border-color: rgba(146, 227, 196, 0.3);
  }

  .notif-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  .notif-header strong {
    font-family: var(--font-display);
    font-size: 13.5px;
    color: var(--text);
  }

  .notif-header small {
    font-size: 11px;
    color: var(--text-faint);
  }

  .notif-body {
    font-size: 13px;
    color: var(--text-soft);
  }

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
    transition: color 0.2s, background 0.2s;
  }

  .notif-delete-btn :global(svg) { width: 12px; height: 12px; }
  .notif-delete-btn:hover { color: var(--coral); background: rgba(255, 255, 255, 0.08); }
</style>
