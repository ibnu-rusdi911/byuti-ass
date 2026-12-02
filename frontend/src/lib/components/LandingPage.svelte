<script lang="ts">
  import { page } from '$app/state';
  import PublicHeader from './PublicHeader.svelte';
  import PublicFooter from './PublicFooter.svelte';
  import Icon, { type IconName } from './Icon.svelte';

  type SampleTab = 'paste' | 'report';
  let sampleTab = $state<SampleTab>('paste');
  let pasteTabEl: HTMLButtonElement | undefined = $state();
  let reportTabEl: HTMLButtonElement | undefined = $state();

  let origin = $derived(page.url.origin);
  const seoTitle = 'Byuti — Asisten Tugas Harian AI untuk Pekerja & Freelancer';
  const seoDesc =
    'Ubah chat WhatsApp, email, dan voice note menjadi daftar tugas terstruktur lengkap dengan radar deadline WIB dan generator laporan atasan instan.';

  let softwareJsonLd = $derived(
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Byuti — Personal AI Task Assistant',
      applicationCategory: 'ProductivityApplication',
      operatingSystem: 'Web',
      inLanguage: 'id-ID',
      url: origin,
      description: seoDesc,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'IDR'
      }
    })
  );

  const features: { icon: IconName; title: string; desc: string }[] = [
    {
      icon: 'paste',
      title: 'Smart Paste WA & Email',
      desc: 'Copas chat acak, Byuti ekstrak judul, deadline WIB, dan checklist sebelum disimpan.'
    },
    {
      icon: 'clock',
      title: 'Radar Deadline Otomatis',
      desc: 'Tugas lewat tenggat dan 48 jam ke depan otomatis naik ke prioritas teratas.'
    },
    {
      icon: 'mic',
      title: 'Voice Note Cross-Browser',
      desc: 'Rekam perintah suara dari browser apa saja, langsung ditranskrip jadi tugas.'
    },
    {
      icon: 'bell',
      title: 'Briefing Pagi, Sore & Mingguan',
      desc: 'Ringkasan fokus pagi, evaluasi sore, dan rekap mingguan tersusun otomatis.'
    },
    {
      icon: 'file-text',
      title: 'Laporan Atasan Sekali Klik',
      desc: 'Hasilkan update progres format WhatsApp ringkas atau Email formal siap salin.'
    },
    {
      icon: 'gear',
      title: 'Kepribadian & BYOK Sendiri',
      desc: 'Atur gaya bahasa asisten dan pakai API key Gemini, GPT, atau Claude milikmu.'
    }
  ];

  const steps = [
    {
      num: '01',
      title: 'Login Google',
      desc: 'Sekali klik langsung masuk ke ruang kerja pribadi tanpa setup papan rumit.'
    },
    {
      num: '02',
      title: 'Paste atau Rekam',
      desc: 'Tempel pesan kerja atau ucapkan tugas, akurat dalam zona waktu WIB.'
    },
    {
      num: '03',
      title: 'Eksekusi & Lapor',
      desc: 'Tuntaskan radar prioritas harian dan kirim laporan progres dalam hitungan detik.'
    }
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
    content="asisten pribadi AI, task manager AI Indonesia, smart paste WhatsApp, laporan progres harian, produktivitas freelancer, BYOK Gemini OpenAI Claude"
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
          <div class="eyebrow">
            <Icon name="sparkle" class="eyebrow-icon" />
            <span>Asisten Tugas Pribadi AI</span>
          </div>

          <h1>
            Kerjaan dari WA &amp; Email?
            <span class="highlight">Biar Byuti yang Beresin.</span>
          </h1>

          <p class="hero-lead">
            Tempel chat klien atau rekam suara. Byuti otomatis merapikan jadwal WIB, memantau
            deadline, dan menyiapkan laporan progres siap kirim.
          </p>

          <div class="hero-cta-row">
            <a href="/login" class="btn-primary">
              <span>Masuk Gratis dengan Google</span>
              <span aria-hidden="true">→</span>
            </a>
            <a href="#cara-kerja" class="btn-secondary">Lihat Cara Kerja</a>
          </div>

          <ul class="trust-pills" aria-label="Keunggulan utama">
            <li>BYOK Gemini, GPT &amp; Claude</li>
            <li>Zona Waktu WIB Akurat</li>
            <li>Tanpa Setup Tim</li>
          </ul>
        </div>

        <div class="hero-visual">
          <figure class="portrait-frame">
            <img
              src="/images/assistant-hero.svg"
              alt="Ilustrasi asisten pribadi AI Byuti memegang tablet workspace"
              width="640"
              height="720"
              loading="eager"
              decoding="async"
            />
          </figure>
        </div>
      </div>
    </section>

    <!-- COMPARE -->
    <section class="compare-section">
      <div class="container">
        <div class="section-head">
          <h2>Dibuat untuk kerja mandiri, bukan rapat tim</h2>
          <p>Cepat diinput, jelas prioritasnya, dan siap lapor kapan saja.</p>
        </div>

        <div class="compare-grid">
          <article class="compare-card">
            <h3>Kanban &amp; Tracker Biasa</h3>
            <ul>
              <li>Harus isi judul, tanggal, dan tag satu per satu secara manual.</li>
              <li>Pesan WA penting sering tercecer sebelum sempat dicatat.</li>
              <li>Rekap progres mingguan tetap dirangkum manual tiap Jumat.</li>
            </ul>
          </article>

          <article class="compare-card highlight-card">
            <h3>Dengan Byuti</h3>
            <ul>
              <li>Copas satu chat WA/Email, otomatis jadi draf tugas + jam WIB.</li>
              <li>Radar urgensi menempatkan <strong>Overdue</strong> &amp; <strong>48 jam</strong> di baris teratas.</li>
              <li>Satu klik menghasilkan laporan rapi untuk WhatsApp atau Email.</li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <!-- SHOWCASE WITH ACCESSIBLE TABS -->
    <section class="showcase-section">
      <div class="container">
        <div class="showcase-box">
          <div class="showcase-header">
            <div>
              <h2>Dari pesan acak ke progres terukur</h2>
              <p class="showcase-sub">Pilih simulasi alur kerja di sebelah kanan.</p>
            </div>

            <div
              class="tablist"
              role="tablist"
              aria-label="Simulasi alur kerja Byuti"
            >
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
                  <p class="demo-hint">Deteksi otomatis: WIB · 2 tugas terpisah</p>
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
                    <div><dt>Sumber</dt><dd>5 Selesai · 2 Berjalan</dd></div>
                  </dl>
                  <p class="demo-hint">Tersedia juga opsi Email Formal dengan subjek otomatis.</p>
                </div>

                <div class="demo-pane result">
                  <div class="demo-label">Draft Siap Salin</div>
                  <pre class="demo-report-preview">*Update Progres — Minggu Ini*

✅ *Selesai:*
• Revisi deck presentasi PT Maju (disetujui)
• Follow up invoice termin 2 ke finance

🚧 *Berjalan:*
• Finalisasi integrasi webhook (80%)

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
        <div class="section-head">
          <h2>Semua yang kamu butuhkan dalam satu workspace</h2>
          <p>Dirancang agar waktu kamu habis untuk eksekusi, bukan administrasi tracker.</p>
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

    <!-- STEPS -->
    <section id="cara-kerja" class="steps-section">
      <div class="container">
        <div class="section-head">
          <h2>Mulai tertib dalam 3 langkah</h2>
        </div>

        <div class="steps-grid">
          {#each steps as step}
            <article class="step-card">
              <span class="step-num">{step.num}</span>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </article>
          {/each}
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="cta-section">
      <div class="container">
        <div class="cta-banner">
          <div class="cta-copy">
            <h2>Kerja lebih tenang tanpa catatan tercecer</h2>
            <p>Masuk gratis dengan Google dan hubungkan API key AI pilihanmu kapan saja.</p>
          </div>
          <div class="cta-actions">
            <a href="/login" class="btn-primary large">Mulai Sekarang Gratis →</a>
            <a href="/faq" class="btn-ghost-light">Baca FAQ</a>
          </div>
        </div>
      </div>
    </section>
  </main>

  <PublicFooter />
</div>

<style>
  .landing-page {
    min-block-size: 100dvb;
    background: var(--bg);
    color: var(--text);
  }

  .container {
    max-inline-size: 1120px;
    margin-inline: auto;
    padding-inline: 24px;
  }

  /* HERO */
  .hero-section {
    padding-block: 48px 56px;
  }

  .hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 40px;
    align-items: center;
  }

  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 12.5px;
    font-weight: 700;
    margin-block-end: 16px;
  }

  .eyebrow :global(.eyebrow-icon) {
    inline-size: 14px;
    block-size: 14px;
  }

  .hero-copy h1 {
    font-family: var(--font-display);
    font-size: clamp(32px, 4.1vw, 46px);
    line-height: 1.13;
    letter-spacing: -0.03em;
    margin: 0 0 14px;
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
    max-inline-size: 50ch;
  }

  .hero-cta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-block-end: 20px;
  }

  .btn-primary {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    border-radius: 12px;
    background: var(--accent);
    color: #fff;
    font-weight: 600;
    font-size: 15px;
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
    padding: 13px 24px;
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 12px 18px;
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border-strong);
    font-weight: 600;
    font-size: 15px;
    text-decoration: none;
    transition: border-color 0.15s ease, background 0.15s ease;
  }

  .btn-secondary:hover {
    border-color: var(--accent);
    background: var(--surface-subtle);
  }

  .trust-pills {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    flex-wrap: balance;
    gap: 8px 18px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-soft);
  }

  .trust-pills li::before {
    content: '✓ ';
    color: var(--accent);
    font-weight: 700;
  }

  .hero-visual {
    display: flex;
    justify-content: center;
  }

  .portrait-frame {
    margin: 0;
    inline-size: 100%;
    max-inline-size: 380px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 10px;
    box-shadow: var(--shadow-md);
  }

  .portrait-frame img {
    display: block;
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: 640 / 720;
    border-radius: 14px;
  }

  /* SHARED HEAD */
  .section-head {
    max-inline-size: 620px;
    margin: 0 auto 28px;
    text-align: center;
  }

  .section-head h2 {
    font-family: var(--font-display);
    font-size: clamp(23px, 2.8vw, 32px);
    line-height: 1.2;
    letter-spacing: -0.02em;
    margin: 0 0 8px;
  }

  .section-head p {
    margin: 0;
    font-size: 15px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  /* COMPARE */
  .compare-section {
    padding-block: 48px;
    border-block-start: 1px solid var(--border);
    background: var(--surface-subtle);
  }

  .compare-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
  }

  .compare-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 22px 24px;
  }

  .compare-card.highlight-card {
    border-color: var(--accent);
    box-shadow: var(--shadow-sm);
  }

  .compare-card h3 {
    font-family: var(--font-display);
    font-size: 18px;
    margin: 0 0 12px;
  }

  .compare-card.highlight-card h3 {
    color: var(--accent);
  }

  .compare-card ul {
    margin: 0;
    padding-inline-start: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--text-soft);
  }

  /* SHOWCASE TABS */
  .showcase-section {
    padding-block: 52px;
  }

  .showcase-box {
    container: showcase / inline-size;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 26px;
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
    font-size: 22px;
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
    padding-block: 48px 56px;
    border-block-start: 1px solid var(--border);
  }

  .features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 16px;
  }

  .feature-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 20px;
    display: grid;
    grid-template-rows: auto auto 1fr;
    gap: 8px;
    min-inline-size: 0;
  }

  .feature-icon {
    inline-size: 36px;
    block-size: 36px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-block-end: 4px;
  }

  .feature-icon :global(svg) {
    inline-size: 18px;
    block-size: 18px;
  }

  .feature-card h3 {
    font-family: var(--font-display);
    font-size: 16.5px;
    margin: 0;
  }

  .feature-card p {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--text-soft);
  }

  /* STEPS */
  .steps-section {
    padding-block: 48px 56px;
    background: var(--surface-subtle);
    border-block-start: 1px solid var(--border);
  }

  .steps-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 16px;
  }

  .step-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 20px;
    display: grid;
    grid-template-rows: auto auto 1fr;
    gap: 8px;
    justify-items: start;
    min-inline-size: 0;
  }

  .step-num {
    display: inline-block;
    font-family: var(--font-display);
    font-size: 12.5px;
    font-weight: 800;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 3px 9px;
    border-radius: 8px;
  }

  .step-card h3 {
    font-family: var(--font-display);
    font-size: 17px;
    margin: 0;
  }

  .step-card p {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--text-soft);
  }

  /* CTA BANNER */
  .cta-section {
    padding-block: 52px;
  }

  .cta-banner {
    background: #1e1b4b;
    color: #fff;
    border-radius: 20px;
    padding: 32px;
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
    font-size: clamp(22px, 2.6vw, 28px);
    margin: 0 0 6px;
    color: #fff;
  }

  .cta-copy p {
    margin: 0;
    font-size: 14.5px;
    line-height: 1.5;
    color: #c7d2fe;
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
    border: 1px solid rgba(255, 255, 255, 0.3);
    color: #fff;
    text-decoration: none;
    font-weight: 600;
    font-size: 14.5px;
  }

  .btn-ghost-light:hover {
    background: rgba(255, 255, 255, 0.1);
  }

  @media (max-width: 900px) {
    .hero-grid,
    .compare-grid {
      grid-template-columns: 1fr;
    }

    .hero-section {
      padding-block: 32px 44px;
    }
  }

  @media (max-width: 640px) {
    .container {
      padding-inline: 16px;
    }

    .showcase-box,
    .cta-banner {
      padding: 20px 16px;
    }
  }
</style>
