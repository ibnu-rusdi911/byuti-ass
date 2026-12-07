<script lang="ts">
  import Icon from './Icon.svelte';
  import type { AiProvider, BriefingType, ByokKeys, UsageSummary, UserProfile } from '$lib/types';

  let {
    open = $bindable(),
    profile = $bindable(),
    byokKeys = $bindable(),
    usage,
    onSaveProfile,
    onTestBriefing,
    onTestAiConnection,
    onTestNotification,
    onOpenUpgrade
  }: {
    open: boolean;
    profile: UserProfile;
    byokKeys: ByokKeys;
    usage: UsageSummary | null;
    onSaveProfile: () => Promise<void>;
    onTestBriefing: (type: BriefingType) => void;
    onTestAiConnection: (params: {
      ai_provider: AiProvider;
      preferred_model: string;
      apiKey: string;
    }) => Promise<{ ok: boolean; message: string }>;
    onTestNotification: (channel: 'telegram' | 'web_push') => Promise<{ ok: boolean; message: string }>;
    onOpenUpgrade: () => void;
  } = $props();

  let isPro = $derived(profile.plan_tier === 'pro' || Boolean(usage?.is_pro));

  let isSaving = $state(false);
  let isTestingAi = $state(false);
  let testResult = $state<{ ok: boolean; message: string } | null>(null);

  let vapidPublicKey = $state('');
  let telegramConfigured = $state(false);
  let pushCount = $state(0);
  let hasBrowserPushSub = $state(false);
  let pushSupported = $state(false);
  let notificationPermission = $state<NotificationPermission>('default');
  let isTogglingPush = $state(false);
  let isTestingNotif = $state<'telegram' | 'web_push' | null>(null);
  let notifStatus = $state<{ ok: boolean; message: string } | null>(null);

  $effect(() => {
    if (!open) return;
    notifStatus = null;
    loadNotificationState();
  });

  async function loadNotificationState() {
    if (typeof window !== 'undefined') {
      pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      if ('Notification' in window) {
        notificationPermission = Notification.permission;
      }
    }

    try {
      const [cfgRes, pushRes] = await Promise.all([
        fetch('/api/notifications/config'),
        fetch('/api/notifications/push')
      ]);

      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        vapidPublicKey = typeof cfg.vapidPublicKey === 'string' ? cfg.vapidPublicKey : '';
        telegramConfigured = Boolean(cfg.telegramConfigured);
      }

      if (pushRes.ok) {
        const pushData = await pushRes.json();
        pushCount = Number(pushData.count || 0);
      }

      if (pushSupported && navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        hasBrowserPushSub = Boolean(sub);
      }
    } catch {
      // Abaikan error sementara saat memuat status notifikasi
    }
  }

  function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; i++) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  function arrayBufferToBase64Url(buf: ArrayBuffer | null): string {
    if (!buf) return '';
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  async function enableWebPush() {
    if (!pushSupported) {
      notifStatus = { ok: false, message: 'Browser ini belum mendukung Web Push Notification.' };
      return;
    }
    if (!vapidPublicKey) {
      notifStatus = { ok: false, message: 'VAPID_PUBLIC_KEY belum dikonfigurasi di server.' };
      return;
    }

    isTogglingPush = true;
    notifStatus = null;
    try {
      const permission = await Notification.requestPermission();
      notificationPermission = permission;
      if (permission !== 'granted') {
        notifStatus = {
          ok: false,
          message: 'Izin notifikasi belum diberikan. Aktifkan izin notifikasi di pengaturan browser.'
        };
        isTogglingPush = false;
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
        });
      }

      const jsonSub = subscription.toJSON();
      const p256dh = jsonSub.keys?.p256dh || arrayBufferToBase64Url(subscription.getKey('p256dh'));
      const auth = jsonSub.keys?.auth || arrayBufferToBase64Url(subscription.getKey('auth'));

      const res = await fetch('/api/notifications/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          p256dh,
          auth,
          user_agent: navigator.userAgent
        })
      });

      const data = await res.json();
      if (!res.ok) {
        notifStatus = { ok: false, message: data.error || 'Gagal mendaftarkan perangkat Web Push.' };
      } else {
        hasBrowserPushSub = true;
        pushCount = Number(data.count || 1);
        profile.web_push_enabled = true;
        notifStatus = {
          ok: true,
          message: `Web Push aktif di perangkat ini (${pushCount} perangkat terdaftar).`
        };
      }
    } catch (error) {
      notifStatus = {
        ok: false,
        message: error instanceof Error ? error.message : 'Gagal mengaktifkan Web Push.'
      };
    }
    isTogglingPush = false;
  }

  async function disableWebPushOnDevice() {
    isTogglingPush = true;
    notifStatus = null;
    try {
      let endpoint = '';
      if (pushSupported && navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe();
        }
      }

      const res = await fetch('/api/notifications/push', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(endpoint ? { endpoint } : { all: true })
      });
      const data = await res.json();
      hasBrowserPushSub = false;
      pushCount = Number(data.count || 0);
      if (pushCount === 0) profile.web_push_enabled = false;
      notifStatus = { ok: true, message: 'Web Push di perangkat ini dinonaktifkan.' };
    } catch {
      notifStatus = { ok: false, message: 'Gagal menonaktifkan Web Push.' };
    }
    isTogglingPush = false;
  }

  async function runNotificationTest(channel: 'telegram' | 'web_push') {
    isTestingNotif = channel;
    notifStatus = null;
    notifStatus = await onTestNotification(channel);
    isTestingNotif = null;
  }

  const MODEL_PRESETS: Record<AiProvider, string[]> = {
    gemini: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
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
        <div class="plan-banner" class:pro={isPro}>
          <div class="plan-banner-info">
            <div class="plan-banner-title">
              {isPro ? '✨ Hava Pro Selamanya' : 'Paket Free'}
            </div>
            <div class="plan-banner-sub tabular-nums">
              {#if usage}
                Kuota hari ini: {usage.chat_used}/{usage.chat_limit} chat (reset 00:00 WIB)
              {:else if isPro}
                100 chat server/hari + BYOK Unlimited
              {:else}
                Maks. 21 chat/hari + 1x briefing pagi, sore &amp; Jumat
              {/if}
            </div>
          </div>
          <button
            type="button"
            class="pill-btn {isPro ? 'outline' : ''}"
            onclick={() => {
              open = false;
              onOpenUpgrade();
            }}
          >
            {isPro ? 'Detail Paket' : 'Upgrade Rp29rb'}
          </button>
        </div>

        <div class="form-row">
          <label>
            Panggilan Anda
            <input type="text" bind:value={profile.display_name} placeholder="Misal: Bos, Anam..." />
          </label>
          <label>
            Nama Asisten AI
            <input type="text" bind:value={profile.assistant_name} placeholder="Misal: Hava, Jarvis..." />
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
          Gaya Bicara Asisten (Opsional)
          <textarea
            bind:value={profile.custom_personality_prompt}
            rows="2"
            placeholder="Contoh: Bicara santai tapi tegas seperti manajer pribadi, pakai poin singkat."
          ></textarea>
        </label>

        <div class="section-box">
          <div class="section-box-head">
            <div class="section-box-title">AI Model &amp; BYOK (Bring Your Own Key)</div>
            {#if !isPro}<span class="pro-lock-badge">🔒 Khusus Pro</span>{/if}
          </div>
          {#if isPro}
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
              API Key {profile.ai_provider.toUpperCase()} (Lokal di Browser)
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
            Preferensi tersinkron ke akun Google Anda. API Key hanya tersimpan di browser ini dan tidak dicatat ke server.
            <a href="/panduan-api-key" target="_blank" rel="noopener noreferrer" class="guide-inline-link">
              Cara mendapatkan API key Gemini / OpenAI / Claude ↗
            </a>
          </p>
          {:else}
          <div class="locked-panel">
            <p class="hint top-hint">
              Paket Free menggunakan model <strong>gemini-3.5-flash-lite</strong> bawaan server (21 chat/hari). Upgrade ke <strong>Pro Selamanya (Rp29.000)</strong> untuk membuka BYOK Unlimited (Gemini / OpenAI / Claude) &amp; model <code>gemini-3.6-flash</code>.
            </p>
            <div class="locked-actions">
              <button
                type="button"
                class="pill-btn outline"
                onclick={() => {
                  open = false;
                  onOpenUpgrade();
                }}
              >
                Buka BYOK dengan Pro (Rp29.000)
              </button>
              <a href="/panduan-api-key" target="_blank" rel="noopener noreferrer" class="guide-inline-link">
                Panduan cara dapat API key ↗
              </a>
            </div>
          </div>
          {/if}
        </div>

        <div class="section-box">
          <div class="section-box-head">
            <div class="section-box-title">Notifikasi Proaktif (Telegram &amp; Web Push)</div>
            {#if !isPro}<span class="pro-lock-badge">🔒 Khusus Pro</span>{/if}
          </div>
          {#if isPro}
          <p class="hint top-hint">
            Briefing Pagi ({profile.morning_briefing_time.slice(0, 5)}) & Evaluasi Sore ({profile.evening_briefing_time.slice(0, 5)}) otomatis dikirim sesuai jam di atas walaupun tab ditutup.
          </p>

          <div class="notif-channel">
            <label class="switch-row">
              <input type="checkbox" bind:checked={profile.telegram_enabled} />
              <span>Kirim Briefing ke Telegram</span>
            </label>
            <div class="byok-row compact-top">
              <label class="byok-input-label">
                Telegram Chat ID
                <input
                  type="text"
                  bind:value={profile.telegram_chat_id}
                  placeholder="Contoh: 123456789 (kirim /start ke bot)"
                />
              </label>
              <button
                type="button"
                class="pill-btn outline test-key-btn"
                onclick={() => runNotificationTest('telegram')}
                disabled={isTestingNotif !== null || !profile.telegram_chat_id?.trim()}
              >
                {isTestingNotif === 'telegram' ? 'Mengirim...' : 'Test Telegram'}
              </button>
            </div>
            {#if !telegramConfigured}
              <p class="hint">Info: Token bot Telegram belum aktif di server (TELEGRAM_BOT_TOKEN).</p>
            {/if}
          </div>

          <div class="notif-channel divider-top">
            <div class="push-header">
              <div>
                <div class="push-title">Web Push Browser / HP</div>
                <div class="hint no-margin">
                  {#if !pushSupported}
                    Browser ini tidak mendukung Web Push API.
                  {:else if notificationPermission === 'denied'}
                    Izin diblokir browser — buka pengaturan situs untuk mengizinkan.
                  {:else if hasBrowserPushSub}
                    Aktif di perangkat ini ({pushCount} perangkat tersimpan).
                  {:else if pushCount > 0}
                    Aktif di {pushCount} perangkat lain. Perangkat ini belum terdaftar.
                  {:else}
                    Belum diaktifkan di perangkat ini.
                  {/if}
                </div>
              </div>
              <div class="push-actions">
                {#if hasBrowserPushSub}
                  <button
                    type="button"
                    class="pill-btn outline"
                    onclick={() => runNotificationTest('web_push')}
                    disabled={isTestingNotif !== null}
                  >
                    {isTestingNotif === 'web_push' ? 'Mengirim...' : 'Test Push'}
                  </button>
                  <button
                    type="button"
                    class="pill-btn outline"
                    onclick={disableWebPushOnDevice}
                    disabled={isTogglingPush}
                  >
                    {isTogglingPush ? 'Memproses...' : 'Nonaktifkan'}
                  </button>
                {:else}
                  <button
                    type="button"
                    class="pill-btn outline"
                    onclick={enableWebPush}
                    disabled={isTogglingPush || !pushSupported || !vapidPublicKey}
                  >
                    {isTogglingPush ? 'Mengaktifkan...' : 'Aktifkan Push'}
                  </button>
                {/if}
              </div>
            </div>
          </div>

          {#if notifStatus}
            <div class="test-status" class:ok={notifStatus.ok} class:err={!notifStatus.ok}>
              {notifStatus.message}
            </div>
          {/if}
          {:else}
          <div class="locked-panel">
            <p class="hint top-hint">
              Terima Briefing Pagi &amp; Evaluasi Sore otomatis langsung ke <strong>Bot Telegram</strong> dan <strong>Web Push HP</strong> meskipun aplikasi ditutup.
            </p>
            <button
              type="button"
              class="pill-btn outline"
              onclick={() => {
                open = false;
                onOpenUpgrade();
              }}
            >
              Aktifkan dengan Pro Selamanya (Rp29.000)
            </button>
          </div>
          {/if}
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
      </div>

      <div class="modal-footer">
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

  .top-hint { margin-top: 0; margin-bottom: 10px; }
  .no-margin { margin-top: 2px; }
  .compact-top { margin-top: 8px; }
  .notif-channel { padding-top: 4px; }
  .divider-top {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px dashed var(--border);
  }
  .switch-row {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 9px;
    width: fit-content;
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    margin-bottom: 4px;
  }
  .switch-row input[type='checkbox'] {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    accent-color: var(--accent);
    margin: 0;
    cursor: pointer;
  }
  .modal-footer {
    padding: 12px 22px 16px;
    border-top: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }
  .modal-footer .pill-btn.full {
    margin-top: 0;
  }

  .plan-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    flex-wrap: wrap;
  }
  .plan-banner.pro {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .plan-banner-title {
    font-family: var(--font-display);
    font-size: 13.5px;
    font-weight: 700;
    color: var(--text);
  }
  .plan-banner-sub {
    font-size: 12px;
    color: var(--text-soft);
    margin-top: 2px;
  }
  .section-box-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
  }
  .section-box-head .section-box-title {
    margin-bottom: 0;
  }
  .pro-lock-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    white-space: nowrap;
  }
  .locked-panel {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .locked-actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .guide-inline-link {
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
  }
  .guide-inline-link:hover {
    text-decoration: underline;
  }
  .push-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .push-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
  }
  .push-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  @media (max-width: 540px) {
    .byok-row { grid-template-columns: 1fr; }
  }
</style>
