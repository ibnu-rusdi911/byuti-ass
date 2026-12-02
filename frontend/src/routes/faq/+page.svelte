<script lang="ts">
  import PublicHeader from '$lib/components/PublicHeader.svelte';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data } = $props();

  const faqs = [
    {
      q: 'Apa bedanya Byuti dengan Trello, Notion, atau Jira?',
      a: 'Trello dan Jira dibuat untuk kolaborasi tim. Byuti dibuat khusus untuk asisten pribadimu sendiri: kamu cukup tempel chat WA atau email yang berantakan, bicara lewat mikrofon, atau tanya deadline — Byuti otomatis merapikan prioritas, mengingatkan tenggat, dan menyiapkan laporan siap kirim untuk atasan atau klien.'
    },
    {
      q: 'Bagaimana cara kerja Smart Paste WA / Email?',
      a: 'Saat kamu menempel pesan panjang (atau klik mode Paste WA / Email), AI akan membaca konteks, mengenali siapa pengirim/kliennya, mengekstrak satu atau beberapa tugas sekaligus beserta deadline WIB (GMT+7), lalu menampilkan kartu Preview agar kamu bisa mengecek dan mengedit sebelum disimpan.'
    },
    {
      q: 'Apakah aplikasi ini gratis? Bagaimana sistem API Key (BYOK)?',
      a: 'Untuk Gemini default, tersedia mode hosted bawaan untuk mencoba langsung. Jika ingin memakai kuota pribadi tanpa batas dari server atau memakai model OpenAI GPT / Anthropic Claude, kamu cukup memasukkan API Key milikmu sendiri (Bring Your Own Key / BYOK) di menu Pengaturan.'
    },
    {
      q: 'Apakah API Key BYOK saya aman?',
      a: 'API Key BYOK disimpan secara lokal di browser perangkatmu (localStorage), bukan di database server, dan tidak pernah dicatat ke log. Selain itu, seluruh tampilan Markdown dilindungi sanitasi anti-XSS (DOMPurify).'
    },
    {
      q: 'Bisakah asisten ini dipakai di HP (Android / iPhone)?',
      a: 'Bisa. Antarmuka Byuti didesain ringan tanpa efek blur berat sehingga responsif dan cepat di browser HP. Fitur input suara juga mendukung perekaman audio fallback (MediaRecorder) untuk iPhone Safari dan Firefox.'
    },
    {
      q: 'Bisakah saya membuat laporan mendadak kalau tiba-tiba ditanya atasan?',
      a: 'Ya! Klik tombol "Laporan Atasan", pilih periode (Hari Ini, Mingguan, atau filter Klien/Tag tertentu), lalu Byuti akan menghasilkan dua format siap copy sekaligus: ringkas bergaya WhatsApp dan formal bergaya Email.'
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
  <title>FAQ — Pertanyaan Umum | Byuti AI Personal Assistant</title>
  <meta
    name="description"
    content="Jawaban atas pertanyaan seputar Byuti: Smart Paste WhatsApp & Email, keamanan BYOK API Key, laporan atasan instan, dan dukungan mobile."
  />
  {@html `<script type="application/ld+json">${faqSchema}</script>`}
</svelte:head>

<PublicHeader isLoggedIn={Boolean(data.user)} />

<main class="doc-shell">
  <div class="doc-header">
    <span class="eyebrow">Pusat Bantuan</span>
    <h1>Pertanyaan yang Sering Diajukan (FAQ)</h1>
    <p>Semua hal penting tentang cara kerja Byuti, keamanan data, dan opsi API Key pribadi.</p>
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
      <strong>Masih penasaran? Langsung coba gratis dalam 10 detik.</strong>
      <p>Masuk dengan akun Google-mu dan rapikan pesan tugas pertamamu hari ini.</p>
    </div>
    <a href={data.user ? '/' : '/login'} class="pill-btn">Mulai Sekarang</a>
  </div>
</main>

<PublicFooter />

<style>
  .doc-shell {
    max-width: 820px;
    margin: 0 auto;
    padding: 40px 24px 24px;
  }

  .doc-header { margin-bottom: 28px; }

  .eyebrow {
    display: inline-block;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 4px 10px;
    border-radius: 999px;
    margin-bottom: 10px;
  }

  h1 {
    font-family: var(--font-display);
    font-size: 30px;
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
    gap: 12px;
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
  }

  .faq-item[open] summary::after {
    content: '−';
    color: var(--accent);
  }

  .faq-item p {
    margin: 10px 0 0;
    font-size: 14px;
    line-height: 1.65;
    color: var(--text-soft);
  }

  .cta-banner {
    margin-top: 32px;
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

  .cta-banner strong { font-family: var(--font-display); font-size: 15px; }
  .cta-banner p { margin: 4px 0 0; font-size: 13px; color: var(--text-soft); }
  .cta-banner a { text-decoration: none; }
</style>
