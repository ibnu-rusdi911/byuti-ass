<script lang="ts">
  import type { ConfirmState, ToastMsg } from '$lib/types';

  let {
    confirmState,
    toasts
  }: {
    confirmState: ConfirmState;
    toasts: ToastMsg[];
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
      {toast.message}
    </div>
  {/each}
</div>

<style>
  .toast-container {
    position: fixed;
    bottom: 30px;
    right: 30px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    z-index: 400;
    pointer-events: none;
  }

  .toast {
    background: rgba(35, 37, 58, 0.95);
    backdrop-filter: blur(14px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: var(--text);
    padding: 14px 20px;
    border-radius: 14px;
    font-size: 13.5px;
    font-weight: 500;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
    animation: slideInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: auto;
  }

  .toast.error {
    background: rgba(45, 25, 25, 0.95);
    border-left: 4px solid var(--coral);
  }

  @keyframes slideInUp {
    from { opacity: 0; transform: translateY(30px) scale(0.95); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }

  .confirm-box {
    background: rgba(28, 29, 46, 0.95);
    backdrop-filter: blur(20px) saturate(140%);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 20px;
    padding: 24px;
    width: 100%;
    max-width: 340px;
    text-align: center;
    box-shadow: 0 24px 60px rgba(5, 6, 20, 0.5);
    animation: zoomIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .confirm-icon { font-size: 32px; margin-bottom: 12px; line-height: 1; }
  .confirm-box p { color: var(--text-soft); font-size: 14px; line-height: 1.5; margin: 0 0 24px; }
  .confirm-actions { display: flex; gap: 12px; justify-content: center; }
  .confirm-actions .pill-btn { flex: 1; justify-content: center; padding: 12px; }

  @keyframes zoomIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }
</style>
