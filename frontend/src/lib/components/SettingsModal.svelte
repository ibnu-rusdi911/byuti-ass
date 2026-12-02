<script lang="ts">
  import Icon from './Icon.svelte';
  import type { AiProvider, BriefingType, ByokKeys, UserProfile } from '$lib/types';

  let {
    open = $bindable(),
    profile = $bindable(),
    byokKeys = $bindable(),
    onSaveProfile,
    onTestBriefing,
    onTestAiConnection
  }: {
    open: boolean;
    profile: UserProfile;
    byokKeys: ByokKeys;
    onSaveProfile: () => Promise<void>;
    onTestBriefing: (type: BriefingType) => void;
    onTestAiConnection: (params: {
      ai_provider: AiProvider;
      preferred_model: string;
      apiKey: string;
    }) => Promise<{ ok: boolean; message: string }>;
  } = $props();

  let isSaving = $state(false);
  let isTestingAi = $state(false);
  let testResult = $state<{ ok: boolean; message: string } | null>(null);

  const MODEL_PRESETS: Record<AiProvider, string[]> = {
    gemini: ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-pro'],
    openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    claude: ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest']
  };

  function handleProviderChange(newProvider: AiProvider) {
    profile.ai_provider = newProvider;
    profile.preferred_model = MODEL_PRESETS[newProvider][0];
    testResult = null;
  }

  async function runAiTest() {
    isTestingAi = true;
    testResult = null;
    testResult = await onTestAiConnection({
      ai_provider: profile.ai_provider,
      preferred_model: profile.preferred_model,
      apiKey: byokKeys[profile.ai_provider] || ''
    });
    isTestingAi = false;
  }

  async function saveAndClose() {
    isSaving = true;
    await onSaveProfile();
    isSaving = false;
    open = false;
  }
</script>

{#if open}
  <div class="modal-overlay" onclick={() => (open = false)} role="presentation">
    <div
      class="modal-content"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => {
        if (e.key === 'Escape') open = false;
        e.stopPropagation();
      }}
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >
      <div class="modal-header">
        <h2>Pengaturan Asisten & AI</h2>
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
            Panggilan Anda
            <input type="text" bind:value={profile.display_name} placeholder="Misal: Bos, Anam..." />
          </label>
          <label>
            Nama Asisten AI
            <input type="text" bind:value={profile.assistant_name} placeholder="Misal: Jarvis, Byuti..." />
          </label>
        </div>

        <div class="form-row cols-3">
          <label>
            Briefing Pagi
            <input type="time" bind:value={profile.morning_briefing_time} />
          </label>
          <label>
            Evaluasi Sore
            <input type="time" bind:value={profile.evening_briefing_time} />
          </label>
          <label>
            Rekap Mingguan
            <select bind:value={profile.weekly_recap_day}>
              <option value={1}>Senin</option>
              <option value={2}>Selasa</option>
              <option value={3}>Rabu</option>
              <option value={4}>Kamis</option>
              <option value={5}>Jumat</option>
              <option value={6}>Sabtu</option>
              <option value={0}>Minggu</option>
            </select>
          </label>
        </div>

        <label>
          Custom Personality Prompt (Gaya Bicara Asisten)
          <textarea
            bind:value={profile.custom_personality_prompt}
            rows="2"
            placeholder="Contoh: Bicara santai tapi tegas seperti manajer pribadi, pakai poin singkat."
          ></textarea>
        </label>

        <div class="section-box">
          <div class="section-box-title">AI Model & BYOK (Bring Your Own Key)</div>
          <div class="form-row">
            <label>
              Provider AI
              <select
                value={profile.ai_provider}
                onchange={(e) => handleProviderChange((e.currentTarget as HTMLSelectElement).value as AiProvider)}
              >
                <option value="gemini">Google Gemini (Default)</option>
                <option value="openai">OpenAI GPT</option>
                <option value="claude">Anthropic Claude</option>
              </select>
            </label>

            <label>
              Model
              <input
                type="text"
                bind:value={profile.preferred_model}
                list="model-presets"
                placeholder={MODEL_PRESETS[profile.ai_provider][0]}
              />
              <datalist id="model-presets">
                {#each MODEL_PRESETS[profile.ai_provider] as preset}
                  <option value={preset}></option>
                {/each}
              </datalist>
            </label>
          </div>

          <div class="byok-row">
            <label class="byok-input-label">
              API Key {profile.ai_provider.toUpperCase()} (Disimpan lokal di browser ini)
              <input
                type="password"
                bind:value={byokKeys[profile.ai_provider]}
                oninput={() => (testResult = null)}
                placeholder={profile.ai_provider === 'gemini'
                  ? 'Kosongkan jika ingin memakai kuota Gemini bawaan server'
                  : `Masukkan API Key ${profile.ai_provider.toUpperCase()} Anda`}
                autocomplete="off"
              />
            </label>
            <button
              type="button"
              class="pill-btn outline test-key-btn"
              onclick={runAiTest}
              disabled={isTestingAi}
            >
              {isTestingAi ? 'Mengetes...' : 'Test Koneksi'}
            </button>
          </div>
          {#if testResult}
            <div class="test-status" class:ok={testResult.ok} class:err={!testResult.ok}>
              {testResult.message}
            </div>
          {/if}
          <p class="hint">
            *Preferensi & kepribadian asisten tersinkron ke akun Google Anda. API Key BYOK hanya disimpan di browser perangkat ini dan tidak pernah dicatat ke database atau log server.
          </p>
        </div>

        <div class="briefing-tests">
          <button class="pill-btn outline" onclick={() => onTestBriefing('morning_briefing')}>
            🚀 Test Pagi
          </button>
          <button class="pill-btn outline" onclick={() => onTestBriefing('evening_briefing')}>
            🌙 Test Sore
          </button>
          <button class="pill-btn outline" onclick={() => onTestBriefing('weekly_recap')}>
            📊 Test Mingguan
          </button>
        </div>

        <button class="pill-btn full" onclick={saveAndClose} disabled={isSaving}>
          {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .section-box {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
  }

  .section-box-title {
    font-family: var(--font-display);
    font-size: 12.5px;
    font-weight: 700;
    color: var(--text);
    margin-bottom: 10px;
  }

  .hint {
    margin: 8px 0 0;
    font-size: 11.5px;
    color: var(--text-faint);
    line-height: 1.45;
  }

  .briefing-tests {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .briefing-tests button {
    flex: 1;
    min-width: 110px;
  }

  .byok-row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 10px;
    align-items: end;
    margin-top: 12px;
  }

  .byok-input-label { min-width: 0; }
  .test-key-btn { height: 40px; white-space: nowrap; }

  .test-status {
    margin-top: 8px;
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
  }
  .test-status.ok { background: var(--success-soft); color: var(--success); }
  .test-status.err { background: var(--danger-soft); color: var(--danger); }

  @media (max-width: 540px) {
    .byok-row { grid-template-columns: 1fr; }
  }
</style>
