<script lang="ts">
  import type { ConfirmState, ToastMsg } from '$lib/types';

  let {
    confirmState,
    toasts,
    onDismissToast
  }: {
    confirmState: ConfirmState;
    toasts: ToastMsg[];
    onDismissToast: (id: number) => void;
  } = $props();
</script>

{#if confirmState.isOpen}
  <div class="modal-overlay" style="z-index: 300;">
    <div class="confirm-box">
      <div class="confirm-icon">⚠️</div>
      <p>{confirmState.message}</p>
      <div class="confirm-actions">
        <button class="pill-btn outline" onclick={() => confirmState.onCancel?.()}>Batal</button>
        <button class="pill-btn danger" onclick={() => confirmState.onConfirm?.()}>Ya, Lanjutkan</button>
      </div>
    </div>
  </div>
{/if}

<div class="toast-container">
  {#each toasts as toast (toast.id)}
    <div class="toast {toast.type}">
      <span>{toast.message}</span>
      {#if toast.undoLabel && toast.onUndo}
        <button
          class="undo-btn"
          onclick={() => {
            toast.onUndo?.();
            onDismissToast(toast.id);
          }}
        >
          {toast.undoLabel}
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toast-container {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    z-index: 400;
    pointer-events: none;
  }

  .toast {
    background: var(--surface);
    border: 1px solid var(--border-strong);
    color: var(--text);
    padding: 12px 16px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 500;
    box-shadow: var(--shadow-md);
    display: flex;
    align-items: center;
    gap: 12px;
    animation: slideInUp 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: auto;
  }

  .toast.error {
    border-left: 4px solid var(--danger);
  }

  .toast.success {
    border-left: 4px solid var(--success);
  }

  .undo-btn {
    background: var(--accent-soft);
    color: var(--accent);
    border: none;
    border-radius: 7px;
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .undo-btn:hover { opacity: 0.85; }

  @keyframes slideInUp {
    from { opacity: 0; transform: translateY(18px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .confirm-box {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 24px;
    width: 100%;
    max-width: 360px;
    text-align: center;
    box-shadow: var(--shadow-md);
  }

  .confirm-icon { font-size: 28px; margin-bottom: 10px; line-height: 1; }
  .confirm-box p { color: var(--text-soft); font-size: 14px; line-height: 1.5; margin: 0 0 20px; }
  .confirm-actions { display: flex; gap: 10px; justify-content: center; }
  .confirm-actions .pill-btn { flex: 1; }

  @media (max-width: 760px) {
    .toast-container {
      bottom: 84px;
      left: 16px;
      right: 16px;
    }
  }
</style>
