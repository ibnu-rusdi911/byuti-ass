<script lang="ts">
  import PublicHeader from '$lib/components/PublicHeader.svelte';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>Ketentuan Layanan (Terms of Service) | Hava Personal AI</title>
  <meta
    name="description"
    content="Ketentuan penggunaan Hava Personal AI untuk manajemen tugas harian, Smart Paste, dan integrasi BYOK API Key."
  />
</svelte:head>

<PublicHeader isLoggedIn={Boolean(data.user)} />

<main class="legal-shell">
  <h1>Ketentuan Penggunaan Aplikasi</h1>
  <p class="updated">Terakhir diperbarui: 2 Desember 2026</p>

  <article class="legal-card">
    <section>
      <h2>1. Ruang Lingkup Layanan</h2>
      <p>
        <strong>Hava</strong> adalah asisten tugas pribadi berbasis AI untuk membantu pekerja dan freelancer mencatat tugas dari chat WA, email, dan suara, memantau tenggat WIB, serta menyusun ringkasan progres.
      </p>
    </section>

    <section>
      <h2>2. Akun &amp; Tanggung Jawab Pengguna</h2>
      <ul>
        <li>Masuk menggunakan autentikasi Google resmi; Anda bertanggung jawab menjaga keamanan akun dan perangkat Anda.</li>
        <li>Dilarang menggunakan layanan untuk aktivitas ilegal, spam, atau penyalahgunaan kuota API bawaan secara otomatis maupun massal.</li>
      </ul>
    </section>

    <section>
      <h2>3. Penggunaan API Key Pribadi (BYOK)</h2>
      <p>
        Pemakaian API Key milik sendiri (Google Gemini, OpenAI, atau Anthropic) sepenuhnya tunduk pada biaya token serta ketentuan dari masing-masing penyedia AI terkait.
      </p>
    </section>

    <section>
      <h2>4. Batasan Akurasi AI</h2>
      <p>
        Hasil ekstraksi tugas, prioritas, dan draf laporan bersifat membantu (<em>assistive</em>). Gunakan fitur <strong>Preview Ekstraksi</strong> untuk memeriksa tanggal dan isi sebelum menyimpan atau mengirim ke atasan maupun klien.
      </p>
    </section>

    <section>
      <h2>5. Ketersediaan Layanan</h2>
      <p>
        Kami berupaya menjaga ketersediaan sistem sebaik mungkin, tanpa menjamin bebas gangguan 100% dari layanan pihak ketiga (Cloudflare, Supabase, atau penyedia API AI).
      </p>
    </section>
  </article>
</main>

<PublicFooter />

<style>
  .legal-shell {
    max-inline-size: 800px;
    margin-inline: auto;
    padding: 40px 24px 24px;
  }

  h1 {
    font-family: var(--font-display);
    font-size: clamp(26px, 3vw, 32px);
    margin: 0 0 6px;
    letter-spacing: -0.02em;
  }

  .updated {
    margin: 0 0 22px;
    font-size: 13px;
    color: var(--text-faint);
  }

  .legal-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 24px 26px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  section h2 {
    font-family: var(--font-display);
    font-size: 15.5px;
    margin: 0 0 6px;
  }

  section p,
  section li {
    font-size: 14px;
    line-height: 1.6;
    color: var(--text-soft);
    margin: 0 0 6px;
  }

  section ul {
    margin: 0;
    padding-inline-start: 20px;
  }

  @media (max-width: 640px) {
    .legal-shell {
      padding: 28px 16px 16px;
    }

    .legal-card {
      padding: 20px 18px;
    }
  }
</style>
