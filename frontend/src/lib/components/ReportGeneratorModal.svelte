<script lang="ts">
  import Icon from './Icon.svelte';

  let {
    open = $bindable(),
    availableClients,
    onGenerate,
    onNotify
  }: {
    open: boolean;
    availableClients: string[];
    onGenerate: (params: {
      scope: 'today' | 'week' | 'all_active' | 'client';
      client_filter: string;
      save_to_history: boolean;
    }) => Promise<{ title: string; wa_text: string; email_text: string } | null>;
    onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  } = $props();

  let scope = $state<'today' | 'week' | 'all_active' | 'client'>('today');
  let clientFilter = $state<string>('');
  let saveToHistory = $state<boolean>(true);
  let activeFormat = $state<'wa' | 'email'>('wa');
  let isGenerating = $state<boolean>(false);
  let copiedFormat = $state<'wa' | 'email' | null>(null);
  let result = $state<{ title: string; wa_text: string; email_text: string } | null>(null);

  async function handleGenerate() {
    isGenerating = true;
    const res = await onGenerate({ scope, client_filter: clientFilter, save_to_history: saveToHistory });
    if (res) {
      result = res;
      copiedFormat = null;
    }
    isGenerating = false;
  }

  async function copyActiveText() {
    if (!result) return;
    const text = activeFormat === 'wa' ? result.wa_text : result.email_text;
    await navigator.clipboard.writeText(text);
    copiedFormat = activeFormat;
    onNotify(`📋 Laporan format ${activeFormat === 'wa' ? 'WhatsApp' : 'Email'} berhasil disalin!`, 'success');
    setTimeout(() => {
      if (copiedFormat === activeFormat) copiedFormat = null;
    }, 2000);
  }
</script>

{#if open}
  <div class="modal-overlay" onclick={() => (open = false)} role="presentation">
    <div
      class="modal-content"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => { if (e.key === 'Escape') open = false; e.stopPropagation(); }}
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >
      <div class="modal-header">
        <h2>Generator Laporan Atasan / Klien</h2>
        <button
          class="close-btn"
          onclick={() => (open = false)}
          data-tooltip="Tutup (Esc)"
          data-tooltip-pos="left"
          aria-label="Tutup"
        ><Icon name="x" /></button>
      </div>

      <div class="modal-body form-grid">
        <div class="form-row">
          <label>
            Cakupan Periode
            <select bind:value={scope}>
              <option value="today">Progres Hari Ini</option>
              <option value="week">Rekap Mingguan</option>
              <option value="all_active">Semua Tugas Aktif</option>
              <option value="client">Khusus Klien / Proyek</option>
            </select>
          </label>

          <label>
            Filter Klien / Tag (Opsional)
            <input
              type="text"
              bind:value={clientFilter}
              list="client-suggestions"
              placeholder="Misal: Pak Budi, Klien A..."
            />
            <datalist id="client-suggestions">
              {#each availableClients as client}
                <option value={client}></option>
              {/each}
            </datalist>
          </label>
        </div>

        <label class="inline-check">
          <input type="checkbox" bind:checked={saveToHistory} />
          <span>Simpan hasil laporan ke Riwayat Briefing</span>
        </label>

        <button class="pill-btn full" onclick={handleGenerate} disabled={isGenerating}>
          <Icon name="sparkle" />
          <span>{isGenerating ? 'Menyusun Laporan...' : 'Buat Laporan Sekarang'}</span>
        </button>

        {#if result}
          <div class="report-result">
            <div class="report-tabs" role="tablist" aria-label="Format laporan">
              <button
                type="button"
                role="tab"
                aria-selected={activeFormat === 'wa'}
                onclick={() => (activeFormat = 'wa')}
              >
                Format WhatsApp
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeFormat === 'email'}
                onclick={() => (activeFormat = 'email')}
              >
                Format Email Formal
              </button>
              <button type="button" class="copy-btn" onclick={copyActiveText}>
                <Icon name={copiedFormat === activeFormat ? 'check' : 'copy'} />
                {copiedFormat === activeFormat ? 'Tersalin' : 'Copy'}
              </button>
            </div>
            <pre class="report-pre">{activeFormat === 'wa' ? result.wa_text : result.email_text}</pre>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .inline-check {
    flex-direction: row !important;
    align-items: center;
    gap: 8px !important;
    cursor: pointer;
  }

  .report-result {
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface-subtle);
    overflow: hidden;
  }

  .report-tabs {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 10px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }

  .report-tabs button {
    position: relative;
    padding: 6px 10px 8px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .report-tabs [role='tab'][aria-selected='true'] {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .report-tabs [role='tab'][aria-selected='true']::after {
    content: '';
    position: absolute;
    inset: auto 8px 0;
    border-block-end: 2px solid var(--accent);
  }

  .report-tabs .copy-btn {
    margin-left: auto;
    padding: 6px 11px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--accent);
    color: var(--accent-contrast);
  }

  .report-tabs .copy-btn :global(svg) { width: 13px; height: 13px; }

  .report-pre {
    margin: 0;
    padding: 14px;
    font-family: var(--font-body);
    font-size: 13px;
    line-height: 1.55;
    white-space: pre-wrap;
    color: var(--text);
    max-height: 280px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
</style>
