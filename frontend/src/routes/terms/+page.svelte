<script lang="ts">
  import PublicHeader from '$lib/components/PublicHeader.svelte';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>Ketentuan Layanan (Terms of Service) | Byuti AI Personal Assistant</title>
  <meta
    name="description"
    content="Ketentuan penggunaan aplikasi Byuti AI Personal Assistant untuk manajemen tugas harian, Smart Paste, dan integrasi BYOK API Key."
  />
</svelte:head>

<PublicHeader isLoggedIn={Boolean(data.user)} />

<main class="legal-shell">
  <span class="eyebrow">Legal</span>
  <h1>Ketentuan Penggunaan Aplikasi</h1>
  <p class="updated">Terakhir diperbarui: 2 Desember 2026</p>

  <article class="legal-card">
    <section>
      <h2>1. Ruang Lingkup Layanan</h2>
      <p>
        <strong>Byuti</strong> adalah asisten tugas pribadi berbasis AI yang dirancang untuk membantu pekerja dan freelancer mencatat tugas dari chat, suara, dan pesan tempel (WA/Email), memantau tenggat waktu, serta menyusun ringkasan progres.
      </p>
    </section>

    <section>
      <h2>2. Akun & Tanggung Jawab Pengguna</h2>
      <ul>
        <li>Akses aplikasi menggunakan autentikasi Google resmi. Anda bertanggung jawab menjaga keamanan akun Google dan perangkat pribadi Anda.</li>
        <li>Anda dilarang menggunakan aplikasi untuk aktivitas ilegal, spam, atau menyalahgunakan kuota API bawaan secara otomatis/massal.</li>
      </ul>
    </section>

    <section>
      <h2>3. Penggunaan API Key Pribadi (BYOK)</h2>
      <p>
        Jika Anda memasukkan API Key milik sendiri (Google Gemini, OpenAI, atau Claude), seluruh biaya pemakaian token dan kepatuhan terhadap ketentuan penyedia model AI terkait sepenuhnya menjadi tanggung jawab pemilik API Key tersebut.
      </p>
    </section>

    <section>
      <h2>4. Batasan Akurasi AI</h2>
      <p>
        Ekstraksi tugas, estimasi prioritas, dan draf laporan yang dihasilkan oleh AI bersifat membantu (*assistive*). Kami menyediakan fitur <strong>Preview Ekstraksi</strong> sebelum penyimpanan agar Anda tetap memegang kendali penuh dan memverifikasi keakuratan tanggal maupun isi tugas sebelum dikirim ke atasan atau klien.
      </p>
    </section>

    <section>
      <h2>5. Ketersediaan Layanan</h2>
      <p>
        Layanan terus dikembangkan secara berkala dan dapat mengalami pemeliharaan atau penyesuaian fitur. Kami berupaya menjaga ketersediaan sistem sebaik mungkin tanpa menjamin bebas gangguan 100% dari pihak ketiga (Cloudflare, Supabase, atau penyedia API AI).
      </p>
    </section>
  </article>
</main>

<PublicFooter />

<style>
  .legal-shell {
    max-width: 820px;
    margin: 0 auto;
    padding: 40px 24px 24px;
  }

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
    margin: 0 0 6px;
    letter-spacing: -0.02em;
  }

  .updated {
    margin: 0 0 24px;
    font-size: 13px;
    color: var(--text-faint);
  }

  .legal-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 26px 28px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  section h2 {
    font-family: var(--font-display);
    font-size: 16px;
    margin: 0 0 8px;
  }

  section p,
  section li {
    font-size: 14px;
    line-height: 1.65;
    color: var(--text-soft);
    margin: 0 0 8px;
  }

  section ul { margin: 0; padding-left: 20px; }
</style>
