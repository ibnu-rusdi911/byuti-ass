<script lang="ts">
  import PublicHeader from '$lib/components/PublicHeader.svelte';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data } = $props();

  const faqs = [
    {
      q: 'Apa bedanya Hava dengan Trello, Notion, atau Jira?',
      a: 'Trello dan Jira dirancang untuk koordinasi tim. Hava fokus sebagai asisten pribadi: tempel chat WA atau email, rekam suara, dan biarkan Hava merapikan prioritas WIB serta menyiapkan laporan atasan.'
    },
    {
      q: 'Bagaimana cara kerja Smart Paste WA / Email?',
      a: 'Tempel pesan panjang ke kolom chat, lalu AI mengekstrak judul, pengirim, deadline WIB (GMT+7), dan checklist ke kartu Preview agar bisa dicek sebelum disimpan.'
    },
    {
      q: 'Apakah aplikasi ini gratis? Bagaimana sistem API Key (BYOK)?',
      a: 'Gemini bawaan tersedia langsung untuk dicoba. Untuk memakai kuota pribadimu atau model OpenAI GPT / Anthropic Claude, cukup isi API Key sendiri (BYOK) di Pengaturan.'
    },
    {
      q: 'Apakah API Key BYOK saya aman?',
      a: 'API Key disimpan lokal di browser (localStorage), tidak pernah masuk database atau log server, dan seluruh tampilan Markdown terlindungi sanitasi anti-XSS.'
    },
    {
      q: 'Bisakah Hava dipakai dari HP (Android / iPhone)?',
      a: 'Bisa. Antarmuka dirancang ringan dan cepat di browser seluler, lengkap dengan perekam audio fallback untuk Safari iPhone maupun Firefox.'
    },
    {
      q: 'Bagaimana cara membuat laporan mendadak untuk atasan atau klien?',
      a: 'Klik "Laporan Atasan", pilih cakupan waktu atau klien, lalu Hava menyusun draf format WhatsApp ringkas dan Email formal siap salin.'
    }
  ];

  const faqSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a
      }
    }))
  });
</script>

<svelte:head>
  <title>FAQ — Pertanyaan Umum | Hava Personal AI</title>
  <meta
    name="description"
    content="Jawaban singkat seputar Hava: Smart Paste WhatsApp & Email, keamanan BYOK API Key, laporan atasan instan, dan dukungan mobile."
  />
  {@html `<script type="application/ld+json">${faqSchema}</script>`}
</svelte:head>

<PublicHeader isLoggedIn={Boolean(data.user)} />

<main class="doc-shell">
  <div class="doc-header">
    <h1>Pertanyaan yang Sering Diajukan</h1>
    <p>Ringkasan cara kerja Hava, keamanan data, dan penggunaan API Key pribadi.</p>
  </div>

  <div class="faq-list">
    {#each faqs as item, i}
      <details class="faq-item" open={i === 0}>
        <summary>{item.q}</summary>
        <p>{item.a}</p>
      </details>
    {/each}
  </div>

  <div class="cta-banner">
    <div>
      <strong>Siap mencoba langsung?</strong>
      <p>Masuk dengan akun Google dan rapikan pesan tugas pertamamu dalam hitungan detik.</p>
    </div>
    <a href={data.user ? '/' : '/login'} class="pill-btn">Mulai Sekarang</a>
  </div>
</main>

<PublicFooter />

<style>
  .doc-shell {
    max-inline-size: 800px;
    margin-inline: auto;
    padding: 40px 24px 24px;
  }

  .doc-header {
    margin-block-end: 24px;
  }

  h1 {
    font-family: var(--font-display);
    font-size: clamp(26px, 3vw, 32px);
    margin: 0 0 8px;
    letter-spacing: -0.02em;
  }

  .doc-header p {
    margin: 0;
    font-size: 15px;
    color: var(--text-soft);
    line-height: 1.55;
  }

  .faq-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .faq-item {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 16px 18px;
    box-shadow: var(--shadow-sm);
  }

  .faq-item summary {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    list-style: none;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }

  .faq-item summary::after {
    content: '+';
    font-size: 18px;
    color: var(--text-faint);
    flex-shrink: 0;
  }

  .faq-item[open] summary::after {
    content: '−';
    color: var(--accent);
  }

  .faq-item p {
    margin: 10px 0 0;
    font-size: 14px;
    line-height: 1.6;
    color: var(--text-soft);
  }

  .cta-banner {
    margin-block-start: 28px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 20px 22px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .cta-banner strong {
    font-family: var(--font-display);
    font-size: 15px;
  }

  .cta-banner p {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--text-soft);
  }

  .cta-banner a {
    text-decoration: none;
  }

  @media (max-width: 640px) {
    .doc-shell {
      padding: 28px 16px 16px;
    }
  }
</style>
