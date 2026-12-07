<script lang="ts">
  import { page } from '$app/state';
  import PublicHeader from './PublicHeader.svelte';
  import Icon, { type IconName } from './Icon.svelte';

  type SampleTab = 'paste' | 'report';
  let sampleTab = $state<SampleTab>('paste');
  let pasteTabEl: HTMLButtonElement | undefined = $state();
  let reportTabEl: HTMLButtonElement | undefined = $state();

  let origin = $derived(page.url.origin);
  const seoTitle = 'Hava | Asisten tugas harian untuk pekerja mandiri & freelancer';
  const seoDesc =
    'Tempel chat WhatsApp, email, atau rekam suara menjadi daftar tugas terstruktur dengan deadline WIB, briefing harian, dan laporan atasan siap kirim.';

  let softwareJsonLd = $derived(
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Hava',
      applicationCategory: 'ProductivityApplication',
      operatingSystem: 'Web',
      inLanguage: 'id-ID',
      url: origin,
      description: seoDesc,
      offers: [
        {
          '@type': 'Offer',
          name: 'Free',
          price: '0',
          priceCurrency: 'IDR'
        },
        {
          '@type': 'Offer',
          name: 'Pro Selamanya',
          price: '29000',
          priceCurrency: 'IDR'
        }
      ]
    })
  );

  const features: { icon: IconName; title: string; desc: string }[] = [
    {
      icon: 'paste',
      title: 'Smart Paste WA & Email',
      desc: 'Tempel chat kerja yang panjang. Hava memecahnya menjadi daftar tugas, jam deadline WIB, dan prioritas sebelum kamu simpan.'
    },
    {
      icon: 'clock',
      title: 'Radar deadline WIB',
      desc: 'Tugas yang lewat tenggat dan 48 jam ke depan ditaruh di baris paling atas supaya kamu tahu mana yang dikerjakan dulu.'
    },
    {
      icon: 'mic',
      title: 'Voice note jadi tugas',
      desc: 'Ucapkan tugas langsung dari mikrofon HP atau laptop, lalu sistem menuliskannya ke daftar kerjamu.'
    },
    {
      icon: 'bell',
      title: 'Briefing pagi, sore & Jumat',
      desc: 'Ringkasan fokus pagi, evaluasi sore, dan rekap mingguan disusun otomatis dari tugas aktifmu.'
    },
    {
      icon: 'file-text',
      title: 'Laporan atasan sekali klik',
      desc: 'Susun update progres dalam format WhatsApp ringkas atau email formal yang tinggal salin.'
    },
    {
      icon: 'gear',
      title: 'Telegram, Web Push & BYOK (Pro)',
      desc: 'Di paket Pro, terima briefing otomatis ke Telegram dan HP meski browser ditutup, serta pakai API key Gemini, GPT, atau Claude sendiri.'
    }
  ];

  const freeBenefits = [
    { text: '21 chat AI per hari (reset tiap 00:00 WIB)', included: true },
    { text: '1x Briefing Pagi, 1x Evaluasi Sore, dan 1x Rekap Jumat di dalam aplikasi', included: true },
    { text: 'Smart Paste WA/Email, Voice Note, Radar Deadline WIB & papan Kanban', included: true },
    { text: 'Generator Laporan Atasan format WhatsApp & Email', included: true },
    { text: 'Bisa di-install ke layar utama HP (PWA)', included: true },
    { text: 'BYOK (pakai API key Gemini / OpenAI / Claude sendiri)', included: false },
    { text: 'Notifikasi proaktif otomatis ke Bot Telegram & Web Push HP', included: false }
  ];

  const proBenefits = [
    { text: '100 chat AI per hari memakai kuota server (fair-use, reset 00:00 WIB)', included: true },
    { text: 'BYOK Unlimited: hubungkan API key Gemini, OpenAI GPT, atau Claude milikmu sendiri', included: true },
    { text: 'Notifikasi Proaktif otomatis ke Bot Telegram & Web Push HP walau tab ditutup', included: true },
    { text: 'Briefing Pagi, Evaluasi Sore & Rekap Mingguan tanpa batas di dalam aplikasi', included: true },
    { text: 'Akses model lebih pintar (gemini-3.6-flash) dan kustomisasi gaya bahasa penuh', included: true },
    { text: 'Bayar sekali Rp29.000 via SociaBuzz (QRIS / E-Wallet / VA) atau kode voucher', included: true }
  ];

  function selectTab(next: SampleTab, focusButton = false) {
    sampleTab = next;
    if (focusButton) {
      if (next === 'paste') pasteTabEl?.focus();
      else reportTabEl?.focus();
    }
  }

  function handleTabKeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const next: SampleTab =
        e.key === 'Home'
          ? 'paste'
          : e.key === 'End'
            ? 'report'
            : sampleTab === 'paste'
              ? 'report'
              : 'paste';
      selectTab(next, true);
    }
  }
</script>

<svelte:head>
  <title>{seoTitle}</title>
  <meta name="description" content={seoDesc} />
  <meta
    name="keywords"
    content="asisten pribadi AI, task manager Indonesia, smart paste WhatsApp, laporan progres harian, produktivitas freelancer, BYOK Gemini OpenAI Claude"
  />
  <meta property="og:type" content="website" />
  <meta property="og:title" content={seoTitle} />
  <meta property="og:description" content={seoDesc} />
  <meta property="og:url" content={origin} />
  <meta property="og:image" content={`${origin}/images/assistant-hero.svg`} />
  <meta property="og:locale" content="id_ID" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={seoTitle} />
  <meta name="twitter:description" content={seoDesc} />
  <link rel="canonical" href={`${origin}/`} />
  {@html `<script type="application/ld+json">${softwareJsonLd}</script>`}
</svelte:head>

<div class="landing-page">
  <PublicHeader isLoggedIn={false} />

  <main>
    <!-- HERO -->
    <section class="hero-section">
      <div class="container hero-grid">
        <div class="hero-copy">
          <p class="kicker">Asisten tugas harian untuk kerja mandiri</p>

          <h1>
            Kerjaan dari chat WA dan email,
            <span class="highlight">dirapikan Hava jadi daftar tugas.</span>
          </h1>

          <p class="hero-lead">
            Tempel pesan klien atau rekam perintah suara. Hava menyusun deadline WIB, menaruh tugas
            paling mendesak di atas, dan menyiapkan draf laporan progres saat kamu perlu kirim update.
          </p>

          <div class="hero-cta-row">
            <a href="/login" class="btn-primary">
              <span>Mulai Gratis dengan Google</span>
              <span aria-hidden="true">→</span>
            </a>
            <a href="#harga" class="btn-secondary">Lihat Paket &amp; Harga</a>
          </div>

          <p class="hero-note">
            Gratis 21 chat/hari tanpa kartu kredit. Paket Pro sekali bayar Rp29.000 selamanya.
          </p>
        </div>

        <div class="hero-visual">
          <figure class="portrait-frame">
            <img
              src="/images/assistant-hero.svg"
              alt="Ilustrasi asisten pribadi Hava memegang tablet workspace"
              width="640"
              height="720"
              loading="eager"
              decoding="async"
            />
          </figure>
        </div>
      </div>
    </section>

    <!-- SHOWCASE WITH ACCESSIBLE TABS -->
    <section class="showcase-section">
      <div class="container">
        <div class="showcase-box">
          <div class="showcase-header">
            <div>
              <h2>Lihat cara kerjanya</h2>
              <p class="showcase-sub">Contoh input dari pesan kerja harian dan hasil yang keluar di Hava.</p>
            </div>

            <div class="tablist" role="tablist" aria-label="Simulasi alur kerja Hava">
              <button
                bind:this={pasteTabEl}
                type="button"
                id="tab-paste"
                role="tab"
                aria-selected={sampleTab === 'paste'}
                tabindex={sampleTab === 'paste' ? 0 : -1}
                onclick={() => selectTab('paste')}
                onkeydown={handleTabKeydown}
              >
                Smart Paste WA
              </button>
              <button
                bind:this={reportTabEl}
                type="button"
                id="tab-report"
                role="tab"
                aria-selected={sampleTab === 'report'}
                tabindex={sampleTab === 'report' ? 0 : -1}
                onclick={() => selectTab('report')}
                onkeydown={handleTabKeydown}
              >
                Laporan Instan
              </button>
            </div>
          </div>

          <div class="demo-panels-stage">
            <div
              role="tabpanel"
              aria-labelledby="tab-paste"
              tabindex={sampleTab === 'paste' ? 0 : undefined}
              hidden={sampleTab === 'paste' ? undefined : ('until-found' as unknown as boolean)}
              onbeforematch={() => selectTab('paste')}
            >
              <div class="demo-grid">
                <div class="demo-pane">
                  <div class="demo-label">Chat Ditempel</div>
                  <blockquote class="demo-chat-bubble">
                    "Mas tolong revisi deck PT Maju sebelum Kamis jam 2 siang ya. Sekalian follow up
                    invoice termin 2 besok pagi, ini urgent."
                  </blockquote>
                  <p class="demo-hint">Deteksi otomatis: WIB, 2 tugas terpisah</p>
                </div>

                <div class="demo-pane result">
                  <div class="demo-label">Preview Siap Simpan</div>
                  <div class="demo-task-card">
                    <div class="demo-task-top">
                      <span class="prio high">HIGH</span>
                      <span class="due">Kamis, 14:00 WIB</span>
                    </div>
                    <strong>Revisi deck PT Maju</strong>
                    <span class="tags">#klien #presentasi</span>
                  </div>
                  <div class="demo-task-card">
                    <div class="demo-task-top">
                      <span class="prio urgent">URGENT</span>
                      <span class="due">Besok, 09:00 WIB</span>
                    </div>
                    <strong>Follow up invoice termin 2</strong>
                    <span class="tags">#finance #invoice</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-report"
              tabindex={sampleTab === 'report' ? 0 : undefined}
              hidden={sampleTab === 'report' ? undefined : ('until-found' as unknown as boolean)}
              onbeforematch={() => selectTab('report')}
            >
              <div class="demo-grid">
                <div class="demo-pane">
                  <div class="demo-label">Pengaturan Laporan</div>
                  <dl class="demo-params">
                    <div><dt>Periode</dt><dd>Minggu Ini</dd></div>
                    <div><dt>Format</dt><dd>WhatsApp Ringkas</dd></div>
                    <div><dt>Sumber</dt><dd>5 Selesai, 2 Berjalan</dd></div>
                  </dl>
                  <p class="demo-hint">Tersedia juga versi Email Formal dengan subjek siap salin.</p>
                </div>

                <div class="demo-pane result">
                  <div class="demo-label">Draft Siap Salin</div>
                  <pre class="demo-report-preview">*Update Progres Minggu Ini*

Selesai:
- Revisi deck presentasi PT Maju (disetujui)
- Follow up invoice termin 2 ke finance

Berjalan:
- Finalisasi integrasi webhook (80%)

Info menyusul jika ada prioritas tambahan.</pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- FEATURES -->
    <section id="fitur" class="features-section">
      <div class="container">
        <div class="section-head left">
          <p class="kicker">Yang dikerjakan Hava</p>
          <h2>Biar waktu habis buat eksekusi, bukan isi form tracker</h2>
        </div>

        <div class="features-grid">
          {#each features as feat}
            <article class="feature-card">
              <div class="feature-icon" aria-hidden="true">
                <Icon name={feat.icon} />
              </div>
              <h3>{feat.title}</h3>
              <p>{feat.desc}</p>
            </article>
          {/each}
        </div>
      </div>
    </section>

    <!-- PRICING FLYER -->
    <section id="harga" class="pricing-section">
      <div class="container">
        <div class="section-head left">
          <p class="kicker">Paket &amp; Harga</p>
          <h2>Cukup 2 pilihan: gratis tiap hari, atau Pro sekali bayar selamanya</h2>
          <p>
            Tidak ada langganan bulanan yang mengikat. Mulai gratis dulu, lalu upgrade lewat SociaBuzz atau kode voucher kapan saja kamu butuh notifikasi Telegram dan BYOK.
          </p>
        </div>

        <div class="pricing-flyer-grid">
          <!-- FREE CARD -->
          <article class="plan-card">
            <div class="plan-top">
              <div>
                <h3>Free</h3>
                <p class="plan-tagline">Untuk mulai merapikan tugas harian tanpa setup</p>
              </div>
              <span class="plan-tag">Gratis</span>
            </div>

            <div class="plan-price-row">
              <span class="plan-price tabular-nums">Rp0</span>
              <span class="plan-period">selamanya</span>
            </div>

            <ul class="benefit-list">
              {#each freeBenefits as item}
                <li class:excluded={!item.included}>
                  <span class="mark" aria-hidden="true">{item.included ? '✓' : '×'}</span>
                  <span>{item.text}</span>
                </li>
              {/each}
            </ul>

            <div class="plan-foot">
              <a href="/login" class="btn-secondary full-btn">Mulai Gratis Sekarang</a>
            </div>
          </article>

          <!-- PRO CARD -->
          <article class="plan-card pro-card">
            <div class="plan-top">
              <div>
                <h3>Pro Selamanya</h3>
                <p class="plan-tagline">Untuk pekerja aktif yang ingin pengingat otomatis &amp; bebas batas</p>
              </div>
              <span class="plan-tag pro">Sekali Bayar</span>
            </div>

            <div class="plan-price-row">
              <span class="plan-price tabular-nums">Rp29.000</span>
              <span class="plan-period">bayar sekali, aktif selamanya</span>
            </div>

            <ul class="benefit-list">
              {#each proBenefits as item}
                <li>
                  <span class="mark pro-mark" aria-hidden="true">✓</span>
                  <span>{item.text}</span>
                </li>
              {/each}
            </ul>

            <div class="plan-foot">
              <a href="/login" class="btn-primary full-btn">Masuk &amp; Upgrade ke Pro →</a>
              <p class="plan-micro">
                Aktivasi otomatis via SociaBuzz (QRIS, GoPay, OVO, Dana, VA) atau tukar kode voucher di dalam dashboard.
                <a href="/panduan-api-key">Lihat panduan API key BYOK</a>.
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- CLOSING CTA -->
    <section class="cta-section">
      <div class="container">
        <div class="cta-banner">
          <div class="cta-copy">
            <h2>Masuk dengan Google, langsung pakai dalam 10 detik</h2>
            <p>Coba kuota gratis 21 chat/hari dulu. Upgrade ke Pro Rp29.000 nanti hanya jika kamu merasa cocok.</p>
          </div>
          <div class="cta-actions">
            <a href="/login" class="btn-primary large">Masuk dengan Google →</a>
            <a href="/faq" class="btn-ghost-light">Baca FAQ</a>
          </div>
        </div>
      </div>
    </section>
  </main>
</div>

<style>
  .landing-page {
    flex: 1;
    background: var(--bg);
    color: var(--text);
  }

  .container {
    max-inline-size: 1100px;
    margin-inline: auto;
    padding-inline: 24px;
  }

  .kicker {
    margin: 0 0 10px;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--accent);
    letter-spacing: 0.02em;
  }

  /* HERO */
  .hero-section {
    padding-block: 44px 52px;
  }

  .hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 40px;
    align-items: center;
  }

  .hero-copy h1 {
    font-family: var(--font-display);
    font-size: clamp(32px, 4vw, 46px);
    line-height: 1.13;
    letter-spacing: -0.03em;
    margin: 0 0 16px;
  }

  .hero-copy h1 .highlight {
    display: block;
    color: var(--accent);
  }

  .hero-lead {
    font-size: 16px;
    line-height: 1.6;
    color: var(--text-soft);
    margin: 0 0 24px;
    max-inline-size: 52ch;
  }

  .hero-cta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-block-end: 14px;
  }

  .hero-note {
    margin: 0;
    font-size: 13px;
    color: var(--text-soft);
  }

  .btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 20px;
    border-radius: 12px;
    background: var(--accent);
    color: #fff;
    font-weight: 600;
    font-size: 14.5px;
    text-decoration: none;
    border: 1px solid transparent;
    box-shadow: var(--shadow-sm);
    transition: transform 0.12s ease, opacity 0.15s ease;
  }

  .btn-primary:hover {
    opacity: 0.94;
    transform: translateY(-1px);
  }

  .btn-primary.large {
    padding: 13px 22px;
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 12px 18px;
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border-strong);
    font-weight: 600;
    font-size: 14.5px;
    text-decoration: none;
    transition: border-color 0.15s ease, background 0.15s ease;
  }

  .btn-secondary:hover {
    border-color: var(--accent);
    background: var(--surface-subtle);
  }

  .full-btn {
    inline-size: 100%;
    box-sizing: border-box;
  }

  .hero-visual {
    display: flex;
    justify-content: center;
  }

  .portrait-frame {
    margin: 0;
    inline-size: 100%;
    max-inline-size: 370px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 10px;
    box-shadow: var(--shadow-md);
  }

  .portrait-frame img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: 640 / 720;
    border-radius: 12px;
  }

  /* SECTION HEADS */
  .section-head {
    max-inline-size: 660px;
    margin: 0 0 28px;
  }

  .section-head.left {
    text-align: left;
  }

  .section-head h2 {
    font-family: var(--font-display);
    font-size: clamp(24px, 2.8vw, 32px);
    line-height: 1.2;
    letter-spacing: -0.02em;
    margin: 0 0 8px;
  }

  .section-head p:not(.kicker) {
    margin: 0;
    font-size: 15px;
    line-height: 1.6;
    color: var(--text-soft);
  }

  /* SHOWCASE */
  .showcase-section {
    padding-block: 12px 52px;
  }

  .showcase-box {
    container: showcase / inline-size;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 24px;
    box-shadow: var(--shadow-sm);
  }

  .showcase-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-block-end: 20px;
  }

  .showcase-header h2 {
    font-family: var(--font-display);
    font-size: 20px;
    margin: 0 0 4px;
  }

  .showcase-sub {
    margin: 0;
    font-size: 13.5px;
    color: var(--text-soft);
  }

  .tablist {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    gap: 4px;
    border-block-end: 1px solid var(--border);
  }

  .tablist [role='tab'] {
    position: relative;
    flex: none;
    border: none;
    background: transparent;
    color: var(--text-soft);
    font-family: var(--font-body);
    font-size: 13.5px;
    font-weight: 600;
    padding: 10px 14px 12px;
    cursor: pointer;
    transition: color 0.15s ease;
  }

  .tablist [role='tab']:hover {
    color: var(--text);
  }

  .tablist [role='tab'][aria-selected='true'] {
    color: var(--accent);
  }

  .tablist [role='tab'][aria-selected='true']::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    border-block-end: 2.5px solid var(--accent);
  }

  .demo-panels-stage {
    display: grid;
  }

  .demo-panels-stage > [role='tabpanel'] {
    grid-area: 1 / 1;
    min-inline-size: 0;
  }

  .demo-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  @container showcase (inline-size < 680px) {
    .demo-grid {
      grid-template-columns: 1fr;
    }
  }

  .demo-pane {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-inline-size: 0;
  }

  .demo-pane.result {
    background: var(--bg);
  }

  .demo-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-faint);
  }

  .demo-chat-bubble {
    margin: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--text);
  }

  .demo-hint {
    margin: 0;
    font-size: 12.5px;
    color: var(--text-soft);
    font-weight: 500;
  }

  .demo-task-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 11px 13px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .demo-task-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
  }

  .prio {
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 6px;
  }

  .prio.high {
    background: #fef3c7;
    color: #b45309;
  }

  .prio.urgent {
    background: #fee2e2;
    color: #b91c1c;
  }

  .due {
    color: var(--text-soft);
    font-weight: 600;
  }

  .demo-task-card strong {
    font-size: 13.5px;
  }

  .tags {
    font-size: 12px;
    color: var(--accent);
    font-weight: 600;
  }

  .demo-params {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    font-size: 13.5px;
  }

  .demo-params div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }

  .demo-params dt {
    color: var(--text-soft);
  }

  .demo-params dd {
    margin: 0;
    font-weight: 600;
  }

  .demo-report-preview {
    margin: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    font-family: var(--font-body);
    font-size: 12.5px;
    line-height: 1.5;
    white-space: pre-wrap;
    color: var(--text);
  }

  /* FEATURES */
  .features-section {
    padding-block: 52px;
    border-block-start: 1px solid var(--border);
  }

  .features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
    gap: 16px;
  }

  .feature-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 20px;
    display: grid;
    grid-template-rows: auto auto 1fr;
    gap: 8px;
    min-inline-size: 0;
  }

  .feature-icon {
    inline-size: 34px;
    block-size: 34px;
    border-radius: 9px;
    background: var(--accent-soft);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-block-end: 4px;
  }

  .feature-icon :global(svg) {
    inline-size: 17px;
    block-size: 17px;
  }

  .feature-card h3 {
    font-family: var(--font-display);
    font-size: 16px;
    margin: 0;
  }

  .feature-card p {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  /* PRICING FLYER */
  .pricing-section {
    padding-block: 56px;
    background: var(--surface-subtle);
    border-block-start: 1px solid var(--border);
  }

  .pricing-flyer-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
    align-items: stretch;
  }

  .plan-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 26px 24px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .plan-card.pro-card {
    border: 2px solid var(--accent);
    box-shadow: var(--shadow-md);
  }

  .plan-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .plan-top h3 {
    font-family: var(--font-display);
    font-size: 20px;
    margin: 0 0 4px;
  }

  .plan-tagline {
    margin: 0;
    font-size: 13px;
    color: var(--text-soft);
    line-height: 1.45;
  }

  .plan-tag {
    font-size: 11.5px;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text-soft);
    white-space: nowrap;
  }

  .plan-tag.pro {
    background: var(--accent-soft);
    border-color: transparent;
    color: var(--accent);
  }

  .plan-price-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding-block-end: 16px;
    border-block-end: 1px solid var(--border);
  }

  .plan-price {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--text);
  }

  .plan-period {
    font-size: 13px;
    color: var(--text-soft);
    font-weight: 500;
  }

  .benefit-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1;
  }

  .benefit-list li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 13.5px;
    line-height: 1.45;
    color: var(--text);
  }

  .benefit-list li.excluded {
    color: var(--text-faint);
  }

  .mark {
    inline-size: 18px;
    block-size: 18px;
    border-radius: 999px;
    background: var(--surface-subtle);
    color: var(--text-soft);
    font-size: 11.5px;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-block-start: 1px;
  }

  .mark.pro-mark {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .plan-foot {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-block-start: 4px;
  }

  .plan-micro {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--text-soft);
  }

  .plan-micro a {
    color: var(--accent);
    font-weight: 600;
    text-decoration: none;
  }

  .plan-micro a:hover {
    text-decoration: underline;
  }

  /* CLOSING CTA */
  .cta-section {
    padding-block: 48px 56px;
  }

  .cta-banner {
    background: #18181b;
    color: #fff;
    border-radius: 18px;
    padding: 30px 32px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  .cta-copy {
    max-inline-size: 540px;
  }

  .cta-copy h2 {
    font-family: var(--font-display);
    font-size: clamp(21px, 2.5vw, 27px);
    margin: 0 0 6px;
    color: #fff;
  }

  .cta-copy p {
    margin: 0;
    font-size: 14.5px;
    line-height: 1.55;
    color: #d4d4d8;
  }

  .cta-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .btn-ghost-light {
    display: inline-flex;
    align-items: center;
    padding: 12px 18px;
    border-radius: 12px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    color: #fff;
    text-decoration: none;
    font-weight: 600;
    font-size: 14.5px;
  }

  .btn-ghost-light:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  @media (max-width: 900px) {
    .hero-grid,
    .pricing-flyer-grid {
      grid-template-columns: 1fr;
    }

    .hero-section {
      padding-block: 28px 40px;
    }
  }

  @media (max-width: 640px) {
    .container {
      padding-inline: 16px;
    }

    .showcase-box,
    .plan-card,
    .cta-banner {
      padding: 20px 16px;
    }
  }
</style>
