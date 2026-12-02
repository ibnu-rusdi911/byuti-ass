<script lang="ts">
  import { page } from '$app/state';
  import PublicHeader from './PublicHeader.svelte';
  import PublicFooter from './PublicFooter.svelte';
  import Icon, { type IconName } from './Icon.svelte';

  let sampleTab = $state<'paste' | 'report'>('paste');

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

  const features: { icon: IconName; title: string; badge: string; desc: string }[] = [
    {
      icon: 'paste',
      badge: 'Anti Ribet',
      title: 'Smart Paste WA & Email',
      desc: 'Copas pesan panjang dari bos atau klien langsung ke kolom chat. Byuti ekstrak judul, deadline WIB, prioritas, dan checklist ke dalam kartu preview sebelum disimpan.'
    },
    {
      icon: 'clock',
      badge: 'Anti Kecolongan',
      title: 'Radar Deadline Otomatis',
      desc: 'Semua tugas yang lewat tenggat (Overdue) atau jatuh tempo 48 jam ke depan otomatis naik ke Radar Prioritas. Tidak ada lagi kerjaan penting yang tenggelam.'
    },
    {
      icon: 'mic',
      badge: 'Cross-Browser',
      title: 'Voice Note ke Tugas',
      desc: 'Lagi di jalan atau malas ngetik? Rekam suara langsung dari browser (Chromium, Safari, Firefox), otomatis ditranskrip dan diubah menjadi tugas terstruktur.'
    },
    {
      icon: 'bell',
      badge: 'Chief of Staff',
      title: 'Briefing Pagi, Sore & Mingguan',
      desc: 'Dapatkan rangkuman fokus pagi (jam 07:00), evaluasi progres sore (17:00), dan rekap mingguan agar ritme kerja pribadi tetap terukur tanpa stres.'
    },
    {
      icon: 'file-text',
      badge: 'Siap Lapor',
      title: 'Generator Laporan Atasan',
      desc: 'Butuh update ke bos atau klien? Pilih rentang waktu dan klik buat laporan. Tersedia format WA ringkas dan Email rapi lengkap dengan tombol sekali salin.'
    },
    {
      icon: 'gear',
      badge: 'BYOK & Personal',
      title: 'Kepribadian & AI Key Sendiri',
      desc: 'Atur sapaan, gaya bahasa asisten (tegas, suportif, atau jenaka), serta pilih mesin AI favorit Anda: Google Gemini, OpenAI GPT, atau Anthropic Claude.'
    }
  ];

  const steps = [
    {
      num: '01',
      title: 'Masuk dengan Google',
      desc: 'Sekali klik login Google. Tidak perlu setup board rumit, tidak perlu undang tim—langsung masuk ke ruang kerja pribadi Anda.'
    },
    {
      num: '02',
      title: 'Curhat atau Copas Tugas',
      desc: 'Tempel chat WhatsApp, forward email, atau ketik/rekam perintah suara. Asisten langsung memahami konteks tanggal Indonesia (WIB/besok/lusa).'
    },
    {
      num: '03',
      title: 'Eksekusi & Kirim Laporan',
      desc: 'Pantau radar prioritas harian, catat log progres di setiap kartu tugas, lalu generate laporan WA/Email ke atasan dalam hitungan detik.'
    }
  ];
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
    <!-- HERO SECTION -->
    <section class="hero-section">
      <div class="container hero-grid">
        <div class="hero-copy">
          <div class="eyebrow">
            <Icon name="sparkle" class="eyebrow-icon" />
            <span>Personal AI Chief of Staff · Khusus Kerja Mandiri</span>
          </div>

          <h1>
            Kerjaan Numpuk di WA &amp; Email?
            <span class="highlight">Serahkan ke Asisten Pribadimu.</span>
          </h1>

          <p class="hero-lead">
            <strong>Byuti</strong> bukan sekadar papan Kanban yang bikin capek isi form. Cukup tempel chat
            bos atau klien, rekam suara, dan biarkan asisten pribadimu merapikan deadline, mengingatkan
            prioritas mendesak, hingga menyiapkan laporan progres siap kirim.
          </p>

          <div class="hero-cta-row">
            <a href="/login" class="btn-primary">
              <span>Masuk Gratis dengan Google</span>
              <span class="arrow" aria-hidden="true">→</span>
            </a>
            <a href="#cara-kerja" class="btn-secondary">Lihat Cara Kerja</a>
          </div>

          <div class="trust-pills">
            <span>✓ Bawa API Key Sendiri (BYOK)</span>
            <span>✓ Akurat Zona Waktu WIB / Asia</span>
            <span>✓ Tanpa Kartu Kredit</span>
          </div>
        </div>

        <div class="hero-visual">
          <div class="portrait-frame">
            <img
              src="/images/assistant-hero.svg"
              alt="Ilustrasi asisten pribadi AI Byuti memegang tablet workspace"
              width="640"
              height="720"
              loading="eager"
            />
            <div class="floating-quote">
              <div class="quote-avatar">B</div>
              <div>
                <p class="quote-title">Briefing Pagi Siap, Bos!</p>
                <p class="quote-sub">3 tugas deadline hari ini &amp; 1 draft laporan klien menunggu ACC.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- PROBLEM VS SOLUTION -->
    <section class="compare-section">
      <div class="container">
        <div class="section-head">
          <span class="section-tag">Kenapa Byuti Berbeda?</span>
          <h2>Alat manajemen tim terlalu berat untuk kerja harian pribadi</h2>
          <p>
            Aplikasi proyek biasa dirancang untuk rapat tim 20 orang. Saat kerja sendirian atau jadi freelancer,
            kamu butuh kecepatan, bukan ratusan kolom yang kosong.
          </p>
        </div>

        <div class="compare-grid">
          <div class="compare-card bad">
            <div class="compare-badge">Aplikasi Kanban / PM Biasa</div>
            <h3>Habis waktu cuma buat isi form</h3>
            <ul>
              <li>Harus ketik judul, tanggal, tag, dan sub-tugas satu per satu secara manual.</li>
              <li>Chat WhatsApp dari atasan menumpuk dan lupa dipindahkan ke tracker.</li>
              <li>Jumat sore pusing merangkum lagi apa saja yang sudah dikerjakan seminggu penuh.</li>
            </ul>
          </div>

          <div class="compare-card good">
            <div class="compare-badge accent">Byuti · Asisten Pribadi AI</div>
            <h3>Copas, cek preview, langsung beres</h3>
            <ul>
              <li>Paste satu paragraf chat WA/Email — otomatis jadi kartu tugas + tanggal + prioritas.</li>
              <li>Radar urgensi menyaring tugas <strong>Overdue</strong> &amp; <strong>48 jam</strong> di baris teratas.</li>
              <li>Satu klik menghasilkan laporan WA/Email profesional siap kirim ke atasan atau klien.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- INTERACTIVE WORKFLOW PREVIEW -->
    <section class="showcase-section">
      <div class="container showcase-box">
        <div class="showcase-header">
          <div>
            <span class="section-tag">Simulasi Alur Kerja</span>
            <h2>Dari pesan chat acak menjadi progres terukur</h2>
          </div>
          <div class="tab-switch" role="tablist" aria-label="Pilih simulasi fitur">
            <button
              type="button"
              role="tab"
              aria-selected={sampleTab === 'paste'}
              class:active={sampleTab === 'paste'}
              onclick={() => (sampleTab = 'paste')}
            >
              1. Smart Paste WA
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sampleTab === 'report'}
              class:active={sampleTab === 'report'}
              onclick={() => (sampleTab = 'report')}
            >
              2. Laporan Instan
            </button>
          </div>
        </div>

        {#if sampleTab === 'paste'}
          <div class="demo-grid">
            <div class="demo-pane">
              <div class="demo-label">Input Chat Ditempel</div>
              <div class="demo-chat-bubble">
                "Mas tolong revisi deck presentasi klien PT Maju sebelum Kamis jam 2 siang ya. Sekalian follow up invoice termin 2 ke bagian finance besok pagi, ini urgent soalnya."
              </div>
              <div class="demo-hint">Deteksi otomatis: zona waktu WIB · 2 tugas terpisah</div>
            </div>
            <div class="demo-pane result">
              <div class="demo-label">Hasil Preview Byuti (Siap Simpan)</div>
              <div class="demo-task-card">
                <div class="demo-task-top">
                  <span class="prio high">HIGH</span>
                  <span class="due">Kamis, 14:00 WIB</span>
                </div>
                <strong>Revisi deck presentasi klien PT Maju</strong>
                <span class="tags">#klien #presentasi</span>
              </div>
              <div class="demo-task-card">
                <div class="demo-task-top">
                  <span class="prio urgent">URGENT</span>
                  <span class="due">Besok, 09:00 WIB</span>
                </div>
                <strong>Follow up invoice termin 2 ke finance</strong>
                <span class="tags">#finance #invoice</span>
              </div>
            </div>
          </div>
        {:else}
          <div class="demo-grid">
            <div class="demo-pane">
              <div class="demo-label">Parameter Laporan</div>
              <div class="demo-params">
                <div><span>Periode:</span> <strong>Minggu Ini</strong></div>
                <div><span>Format:</span> <strong>WhatsApp Ringkas</strong></div>
                <div><span>Sumber:</span> <strong>5 Tugas Selesai + 2 Berjalan</strong></div>
              </div>
              <div class="demo-hint">Tersedia juga format Email Formal dengan subjek otomatis.</div>
            </div>
            <div class="demo-pane result">
              <div class="demo-label">Draft Siap Salin</div>
              <pre class="demo-report-preview">*Update Progres Pekerjaan — Minggu Ini*

✅ *Selesai:*
• Revisi deck presentasi klien PT Maju (disetujui)
• Follow up invoice termin 2 ke tim finance

🚧 *Sedang Berjalan:*
• Finalisasi integrasi webhook pembayaran (80%)

Mohon infonya jika ada prioritas tambahan. Terima kasih!</pre>
            </div>
          </div>
        {/if}
      </div>
    </section>

    <!-- FEATURES GRID -->
    <section id="fitur" class="features-section">
      <div class="container">
        <div class="section-head">
          <span class="section-tag">Fitur Unggulan</span>
          <h2>Dirancang untuk pekerja modern, freelancer, &amp; solo builder</h2>
          <p>
            Setiap fitur dibuat untuk memotong waktu administrasi harian supaya energi kamu fokus pada pekerjaan inti.
          </p>
        </div>

        <div class="features-grid">
          {#each features as feat}
            <article class="feature-card">
              <div class="feature-top">
                <div class="feature-icon">
                  <Icon name={feat.icon} />
                </div>
                <span class="feature-badge">{feat.badge}</span>
              </div>
              <h3>{feat.title}</h3>
              <p>{feat.desc}</p>
            </article>
          {/each}
        </div>
      </div>
    </section>

    <!-- HOW IT WORKS -->
    <section id="cara-kerja" class="steps-section">
      <div class="container">
        <div class="section-head">
          <span class="section-tag">Cara Kerja</span>
          <h2>Mulai tertib dalam 3 langkah singkat</h2>
        </div>

        <div class="steps-grid">
          {#each steps as step}
            <div class="step-card">
              <span class="step-num">{step.num}</span>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </div>
          {/each}
        </div>
      </div>
    </section>

    <!-- FINAL CTA -->
    <section class="cta-section">
      <div class="container">
        <div class="cta-banner">
          <div class="cta-copy">
            <h2>Siap punya asisten pribadi yang benar-benar membantu?</h2>
            <p>
              Daftar gratis dengan akun Google, pasang API key AI pilihanmu (Gemini, OpenAI, atau Claude),
              dan rasakan kerja harian yang jauh lebih tenang dan terkendali.
            </p>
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
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
  }

  .container {
    max-width: 1160px;
    margin: 0 auto;
    padding: 0 24px;
  }

  /* HERO */
  .hero-section {
    padding: 56px 0 64px;
  }

  .hero-grid {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 44px;
    align-items: center;
  }

  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 12px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 12.5px;
    font-weight: 700;
    margin-bottom: 18px;
  }

  .eyebrow :global(.eyebrow-icon) {
    width: 14px;
    height: 14px;
  }

  .hero-copy h1 {
    font-family: var(--font-display);
    font-size: clamp(32px, 4.2vw, 48px);
    line-height: 1.13;
    letter-spacing: -0.03em;
    margin: 0 0 18px;
  }

  .hero-copy h1 .highlight {
    display: block;
    color: var(--accent);
  }

  .hero-lead {
    font-size: 16.5px;
    line-height: 1.65;
    color: var(--text-soft);
    margin: 0 0 26px;
    max-width: 58ch;
  }

  .hero-cta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 22px;
  }

  .btn-primary {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 13px 22px;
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
    padding: 14px 26px;
    font-size: 15.5px;
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 13px 20px;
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
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-soft);
  }

  .hero-visual {
    display: flex;
    justify-content: center;
  }

  .portrait-frame {
    position: relative;
    width: 100%;
    max-width: 420px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 12px;
    box-shadow: var(--shadow-md);
  }

  .portrait-frame img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 16px;
  }

  .floating-quote {
    margin-top: -32px;
    margin-left: 14px;
    margin-right: 14px;
    position: relative;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    box-shadow: var(--shadow-md);
  }

  .quote-avatar {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: var(--accent);
    color: #fff;
    font-family: var(--font-display);
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .quote-title {
    margin: 0 0 2px;
    font-size: 13px;
    font-weight: 700;
    color: var(--text);
  }

  .quote-sub {
    margin: 0;
    font-size: 12px;
    color: var(--text-soft);
    line-height: 1.4;
  }

  /* SHARED SECTION HEAD */
  .section-head {
    max-width: 680px;
    margin: 0 auto 36px;
    text-align: center;
  }

  .section-tag {
    display: inline-block;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 4px 10px;
    border-radius: 999px;
    margin-bottom: 10px;
  }

  .section-head h2 {
    font-family: var(--font-display);
    font-size: clamp(24px, 3vw, 34px);
    line-height: 1.2;
    letter-spacing: -0.02em;
    margin: 0 0 12px;
  }

  .section-head p {
    margin: 0;
    font-size: 15.5px;
    line-height: 1.6;
    color: var(--text-soft);
  }

  /* COMPARE */
  .compare-section {
    padding: 56px 0;
    border-top: 1px solid var(--border);
    background: var(--surface-subtle);
  }

  .compare-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
  }

  .compare-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 26px;
  }

  .compare-card.good {
    border-color: var(--accent);
    box-shadow: var(--shadow-sm);
  }

  .compare-badge {
    display: inline-block;
    font-size: 12px;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 8px;
    background: var(--surface-subtle);
    color: var(--text-soft);
    margin-bottom: 12px;
  }

  .compare-badge.accent {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .compare-card h3 {
    font-family: var(--font-display);
    font-size: 20px;
    margin: 0 0 14px;
  }

  .compare-card ul {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  /* SHOWCASE */
  .showcase-section {
    padding: 64px 0;
  }

  .showcase-box {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 28px;
    box-shadow: var(--shadow-sm);
  }

  .showcase-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
  }

  .showcase-header h2 {
    font-family: var(--font-display);
    font-size: 24px;
    margin: 0;
  }

  .tab-switch {
    display: inline-flex;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 4px;
    gap: 4px;
  }

  .tab-switch button {
    border: none;
    background: transparent;
    color: var(--text-soft);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    padding: 8px 14px;
    border-radius: 9px;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .tab-switch button.active {
    background: var(--surface);
    color: var(--accent);
    box-shadow: var(--shadow-sm);
  }

  .demo-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
  }

  .demo-pane {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .demo-pane.result {
    background: var(--bg);
  }

  .demo-label {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-faint);
  }

  .demo-chat-bubble {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px;
    font-size: 14px;
    line-height: 1.55;
    color: var(--text);
  }

  .demo-hint {
    font-size: 12.5px;
    color: var(--text-soft);
    font-weight: 500;
  }

  .demo-task-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .demo-task-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11.5px;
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
    font-size: 14px;
  }

  .tags {
    font-size: 12px;
    color: var(--accent);
    font-weight: 600;
  }

  .demo-params {
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px;
    font-size: 13.5px;
  }

  .demo-params div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }

  .demo-params span {
    color: var(--text-soft);
  }

  .demo-report-preview {
    margin: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px;
    font-family: var(--font-body);
    font-size: 13px;
    line-height: 1.55;
    white-space: pre-wrap;
    color: var(--text);
  }

  /* FEATURES */
  .features-section {
    padding: 56px 0 64px;
    border-top: 1px solid var(--border);
  }

  .features-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }

  .feature-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 22px;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }

  .feature-card:hover {
    border-color: var(--accent);
    transform: translateY(-2px);
  }

  .feature-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .feature-icon {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .feature-icon :global(svg) {
    width: 19px;
    height: 19px;
  }

  .feature-badge {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--text-soft);
    background: var(--surface-subtle);
    padding: 4px 9px;
    border-radius: 999px;
  }

  .feature-card h3 {
    font-family: var(--font-display);
    font-size: 17px;
    margin: 0 0 8px;
  }

  .feature-card p {
    margin: 0;
    font-size: 14px;
    line-height: 1.58;
    color: var(--text-soft);
  }

  /* STEPS */
  .steps-section {
    padding: 56px 0 64px;
    background: var(--surface-subtle);
    border-top: 1px solid var(--border);
  }

  .steps-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }

  .step-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 24px;
  }

  .step-num {
    display: inline-block;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 800;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 4px 10px;
    border-radius: 8px;
    margin-bottom: 12px;
  }

  .step-card h3 {
    font-family: var(--font-display);
    font-size: 18px;
    margin: 0 0 8px;
  }

  .step-card p {
    margin: 0;
    font-size: 14px;
    line-height: 1.58;
    color: var(--text-soft);
  }

  /* CTA BANNER */
  .cta-section {
    padding: 64px 0;
  }

  .cta-banner {
    background: #1e1b4b;
    color: #fff;
    border-radius: 22px;
    padding: 36px 34px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
  }

  .cta-copy {
    max-width: 600px;
  }

  .cta-copy h2 {
    font-family: var(--font-display);
    font-size: clamp(22px, 2.8vw, 30px);
    margin: 0 0 10px;
    color: #fff;
  }

  .cta-copy p {
    margin: 0;
    font-size: 15px;
    line-height: 1.55;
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
    padding: 13px 18px;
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

  @media (max-width: 960px) {
    .hero-grid,
    .compare-grid,
    .demo-grid,
    .features-grid,
    .steps-grid {
      grid-template-columns: 1fr;
    }

    .hero-section {
      padding: 36px 0 48px;
    }

    .features-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (max-width: 640px) {
    .container {
      padding: 0 16px;
    }

    .features-grid {
      grid-template-columns: 1fr;
    }

    .showcase-box,
    .cta-banner {
      padding: 22px 18px;
    }
  }
</style>
