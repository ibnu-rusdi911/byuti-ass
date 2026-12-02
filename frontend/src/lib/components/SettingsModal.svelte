<script lang="ts">
  import Icon from './Icon.svelte';
  import type { UserSettings } from '$lib/types';

  let {
    open = $bindable(),
    userSettings = $bindable(),
    onTestBriefing
  }: {
    open: boolean;
    userSettings: UserSettings;
    onTestBriefing: (type: 'pagi' | 'sore') => void;
  } = $props();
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
        <h2>Pengaturan Asisten</h2>
        <button class="close-btn" onclick={() => (open = false)}><Icon name="x" /></button>
      </div>
      <div class="modal-body form-grid">
        <label>
          Panggilan Anda
          <input type="text" bind:value={userSettings.userName} placeholder="Misal: Bos, Master, Nindya..." />
        </label>
        <label>
          Nama Asisten AI
          <input type="text" bind:value={userSettings.assistantName} placeholder="Misal: Jarvis, Jumat..." />
        </label>

        <div class="form-row">
          <label>
            Waktu Briefing Pagi
            <input type="time" bind:value={userSettings.morningTime} />
          </label>
          <label>
            Waktu Evaluasi Sore
            <input type="time" bind:value={userSettings.eveningTime} />
          </label>
        </div>

        <div style="margin-top: 8px; display: flex; gap: 8px;">
          <button
            class="pill-btn"
            style="flex:1; justify-content:center; background: var(--periwinkle); color: #1a2238;"
            onclick={() => onTestBriefing('pagi')}
          >
            🚀 Test Briefing Pagi
          </button>
          <button
            class="pill-btn"
            style="flex:1; justify-content:center; background: var(--periwinkle); color: #1a2238;"
            onclick={() => onTestBriefing('sore')}
          >
            🌙 Test Briefing Sore
          </button>
        </div>

        <p style="font-size: 11px; color: var(--text-faint); margin-top: 10px;">
          *Data pengaturan dan notifikasi disimpan secara lokal di perangkat Anda.
        </p>

        <button class="pill-btn full" onclick={() => (open = false)}>Tutup & Simpan</button>
      </div>
    </div>
  </div>
{/if}
