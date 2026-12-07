<script lang="ts">
  import { page } from '$app/state';
  import PublicHeader from '$lib/components/PublicHeader.svelte';

  type ProviderKey = 'gemini' | 'openai' | 'claude';

  let { data } = $props();
  let activeProvider = $state<ProviderKey>('gemini');

  let origin = $derived(page.url.origin);

  const providers: Record<
    ProviderKey,
    {
      label: string;
      badge: string;
      portalName: string;
      portalUrl: string;
      keyPrefix: string;
      billingNote: string;
      recommendedModels: string[];
      steps: string[];
    }
  > = {
    gemini: {
      label: 'Google Gemini',
      badge: 'Ada kuota gratis',
      portalName: 'Google AI Studio',
      portalUrl: 'https://aistudio.google.com/apikey',
      keyPrefix: 'AIza...',
      billingNote:
        'Google menyediakan kuota gratis harian untuk API Gemini tanpa kartu kredit. Jika pemakaian sangat tinggi, kamu bisa mengaktifkan billing di Google Cloud.',
      recommendedModels: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
      steps: [
        'Buka halaman API Key Google AI Studio lewat tombol di bawah dan masuk dengan akun Google milikmu.',
        'Klik tombol "Create API key". Jika diminta memilih proyek, pilih "Create API key in new project".',
        'Salin kode kunci yang muncul (biasanya diawali huruf "AIza"). Simpan di tempat aman.',
        'Kembali ke Hava, buka menu Pengaturan (ikon gerigi), pilih provider "Google Gemini", lalu tempel kode ke kolom API Key.',
        'Klik "Test Koneksi" untuk memastikan kunci aktif, lalu klik "Simpan Pengaturan".'
      ]
    },
    openai: {
      label: 'OpenAI GPT',
      badge: 'Prabayar mulai $5',
      portalName: 'OpenAI Platform',
      portalUrl: 'https://platform.openai.com/api-keys',
      keyPrefix: 'sk-proj-...',
      billingNote:
        'API OpenAI terpisah dari langganan ChatGPT Plus. Kamu perlu mengisi saldo kredit API (minimal $5) di menu Settings > Billing agar kunci bisa dipakai.',
      recommendedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
      steps: [
        'Buka OpenAI Platform lewat tombol di bawah, lalu masuk atau daftar akun OpenAI.',
        'Buka menu Settings > Billing, lalu isi saldo kredit (pay-as-you-go) sesuai kebutuhan.',
        'Masuk ke menu API Keys, klik "Create new secret key", beri nama (misalnya "Hava"), lalu klik "Create secret key".',
        'Langsung salin kunci yang diawali "sk-" karena OpenAI hanya menampilkannya satu kali.',
        'Buka Pengaturan di Hava, pilih provider "OpenAI GPT", tempel kunci tersebut, klik "Test Koneksi", lalu simpan.'
      ]
    },
    claude: {
      label: 'Anthropic Claude',
      badge: 'Prabayar mulai $5',
      portalName: 'Anthropic Console',
      portalUrl: 'https://console.anthropic.com/settings/keys',
      keyPrefix: 'sk-ant-...',
      billingNote:
        'API Claude juga terpisah dari akun Claude Pro web. Isi saldo kredit di menu Plans & Billing pada Anthropic Console sebelum menjalankan tes koneksi.',
      recommendedModels: ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest'],
      steps: [
        'Buka Anthropic Console lewat tombol di bawah dan masuk dengan akun Anthropic milikmu.',
        'Masuk ke menu Plans & Billing untuk menambahkan saldo kredit API.',
        'Buka menu API Keys, klik "Create Key", isi nama kunci (misalnya "Hava"), lalu konfirmasi.',
        'Salin kode kunci yang diawali "sk-ant-" sebelum menutup jendela pop-up.',
        'Buka Pengaturan di Hava, pilih provider "Anthropic Claude", tempel kunci tersebut, lalu klik "Test Koneksi".'
      ]
    }
  };

  let current = $derived(providers[activeProvider]);
</script>

<svelte:head>
  <title>Panduan Cara Mendapatkan API Key Gemini, OpenAI & Claude | Hava</title>
  <meta
    name="description"
    content="Tutorial langkah demi langkah cara membuat API key Google Gemini, OpenAI GPT, dan Anthropic Claude untuk fitur BYOK di Hava."
  />
  <link rel="canonical" href={`${origin}/panduan-api-key`} />
</svelte:head>

<div class="guide-page">
  <PublicHeader isLoggedIn={data.isLoggedIn} />

  <main class="guide-shell">
    <div class="guide-top">
      <a href={data.isLoggedIn ? '/' : '/#harga'} class="back-link">
        ← {data.isLoggedIn ? 'Kembali ke Workspace' : 'Kembali ke Beranda'}
      </a>
    </div>

    <header class="guide-head">
      <p class="kicker">Panduan BYOK (Bring Your Own Key)</p>
      <h1>Cara mendapatkan API key Gemini, OpenAI, dan Claude</h1>
      <p class="lead">
        Dengan fitur BYOK di paket Hava Pro Selamanya, kamu bisa menghubungkan API key milikmu sendiri untuk pemakaian chat tanpa batas kuota server. Pilih provider di bawah untuk melihat langkahnya.
      </p>
    </header>

    <div class="provider-tabs" role="tablist" aria-label="Pilih provider AI">
      {#each (['gemini', 'openai', 'claude'] as ProviderKey[]) as key}
        <button
          type="button"
          role="tab"
          aria-selected={activeProvider === key}
          class="provider-tab"
          class:active={activeProvider === key}
          onclick={() => (activeProvider = key)}
        >
          <span>{providers[key].label}</span>
          <small>{providers[key].badge}</small>
        </button>
      {/each}
    </div>

    <section class="guide-card" role="tabpanel">
      <div class="card-top">
        <div>
          <h2>{current.label}</h2>
          <p class="card-sub">
            Format kunci: <code>{current.keyPrefix}</code>
          </p>
        </div>
        <a
          href={current.portalUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="pill-btn portal-btn"
        >
          Buka {current.portalName} ↗
        </a>
      </div>

      <ol class="step-list">
        {#each current.steps as stepText, idx}
          <li>
            <span class="step-num">{idx + 1}</span>
            <p>{stepText}</p>
          </li>
        {/each}
      </ol>

      <div class="info-grid">
        <div class="info-box">
          <h3>Model yang disarankan</h3>
          <div class="model-chips">
            {#each current.recommendedModels as modelName}
              <code>{modelName}</code>
            {/each}
          </div>
        </div>

        <div class="info-box">
          <h3>Catatan biaya</h3>
          <p>{current.billingNote}</p>
        </div>
      </div>
    </section>

    <section class="security-box">
      <h2>Bagaimana Hava menyimpan API key kamu?</h2>
      <ul>
        <li>API key hanya disimpan di penyimpanan lokal (<code>localStorage</code>) browser perangkatmu, bukan di database Hava.</li>
        <li>Setiap kali kamu mengirim pesan, kunci dikirim lewat jalur HTTPS terenkripsi langsung ke provider AI pilihanmu dan tidak dicatat di log server.</li>
        <li>Kalau perangkat berpindah atau browser dibersihkan, kamu cukup menempel ulang kunci di menu Pengaturan.</li>
      </ul>
    </section>
  </main>
</div>

<style>
  .guide-page {
    flex: 1;
    background: var(--bg);
    color: var(--text);
  }

  .guide-shell {
    max-width: 820px;
    margin: 0 auto;
    padding: 28px 24px 64px;
  }

  .guide-top {
    margin-bottom: 18px;
  }

  .back-link {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-soft);
    text-decoration: none;
  }

  .back-link:hover {
    color: var(--accent);
  }

  .guide-head {
    margin-bottom: 24px;
  }

  .kicker {
    margin: 0 0 8px;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--accent);
    letter-spacing: 0.02em;
  }

  .guide-head h1 {
    font-family: var(--font-display);
    font-size: clamp(26px, 3.6vw, 36px);
    line-height: 1.18;
    letter-spacing: -0.025em;
    margin: 0 0 12px;
  }

  .lead {
    margin: 0;
    font-size: 15px;
    line-height: 1.6;
    color: var(--text-soft);
    max-width: 66ch;
  }

  .provider-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 16px;
  }

  .provider-tab {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    font-family: var(--font-body);
    cursor: pointer;
    text-align: left;
    transition: border-color 0.15s ease, background 0.15s ease;
  }

  .provider-tab span {
    font-size: 14px;
    font-weight: 700;
  }

  .provider-tab small {
    font-size: 12px;
    color: var(--text-soft);
  }

  .provider-tab:hover {
    border-color: var(--accent);
  }

  .provider-tab.active {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .provider-tab.active span {
    color: var(--accent);
  }

  .guide-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 24px;
    box-shadow: var(--shadow-sm);
  }

  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 20px;
  }

  .card-top h2 {
    font-family: var(--font-display);
    font-size: 20px;
    margin: 0 0 4px;
  }

  .card-sub {
    margin: 0;
    font-size: 13px;
    color: var(--text-soft);
  }

  .portal-btn {
    text-decoration: none;
  }

  .step-list {
    list-style: none;
    padding: 0;
    margin: 0 0 22px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .step-list li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .step-num {
    width: 26px;
    height: 26px;
    border-radius: 8px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 1px;
  }

  .step-list p {
    margin: 0;
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--text);
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .info-box {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 16px;
  }

  .info-box h3 {
    margin: 0 0 8px;
    font-size: 13px;
    font-weight: 700;
    color: var(--text);
  }

  .info-box p {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--text-soft);
  }

  .model-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .model-chips code {
    font-size: 12px;
    padding: 3px 8px;
    border-radius: 6px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text);
  }

  .security-box {
    margin-top: 18px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px 20px;
  }

  .security-box h2 {
    margin: 0 0 10px;
    font-family: var(--font-display);
    font-size: 15.5px;
  }

  .security-box ul {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  @media (max-width: 640px) {
    .guide-shell {
      padding: 20px 16px 48px;
    }

    .provider-tabs,
    .info-grid {
      grid-template-columns: 1fr;
    }

    .guide-card {
      padding: 18px 16px;
    }
  }
</style>
