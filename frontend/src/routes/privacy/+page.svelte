<script lang="ts">
  import PublicHeader from '$lib/components/PublicHeader.svelte';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>Kebijakan Privasi (Privacy Policy) | Hava Personal AI</title>
  <meta
    name="description"
    content="Kebijakan privasi Hava: perlindungan data akun Google, daftar tugas, riwayat chat, dan keamanan API Key BYOK Anda."
  />
</svelte:head>

<PublicHeader isLoggedIn={Boolean(data.user)} />

<main class="legal-shell">
  <h1>Kebijakan Privasi</h1>
  <p class="updated">Terakhir diperbarui: 2 Desember 2026</p>

  <article class="legal-card">
    <section>
      <h2>1. Data yang Kami Kumpulkan</h2>
      <p>
        Saat masuk via <strong>Google OAuth</strong>, Hava hanya menerima alamat email, nama tampilan, dan URL foto profil untuk menyiapkan akun Anda.
      </p>
      <p>
        Data kerja yang Anda buat sendiri (tugas, log status, preferensi asisten, custom personality prompt, riwayat chat, dan arsip briefing/laporan) disimpan khusus untuk ruang kerja Anda.
      </p>
    </section>

    <section>
      <h2>2. Kebijakan API Key Pribadi (BYOK)</h2>
      <ul>
        <li>API Key Gemini, OpenAI GPT, atau Anthropic Claude disimpan lokal di browser Anda (<code>localStorage</code>) dan <strong>tidak disimpan di database kami</strong>.</li>
        <li>Key dikirim melalui HTTPS per permintaan ke penyedia AI pilihan Anda dan tidak pernah dicatat di log server.</li>
      </ul>
    </section>

    <section>
      <h2>3. Pemrosesan Audio &amp; Pesan AI</h2>
      <p>
        Teks tugas, pesan tempel, maupun rekaman suara fallback diproses penyedia AI semata-mata untuk mengekstrak tugas, menyusun briefing, atau transkripsi suara.
      </p>
    </section>

    <section>
      <h2>4. Keamanan &amp; Isolasi Data (RLS)</h2>
      <p>
        Basis data PostgreSQL (Supabase) menerapkan <strong>Row Level Security (RLS)</strong> sehingga setiap baris data hanya dapat diakses pemilik akun terautentikasi (<code>auth.uid() = user_id</code>).
      </p>
    </section>

    <section>
      <h2>5. Kontrol &amp; Penghapusan Data</h2>
      <p>
        Anda dapat menghapus riwayat chat, briefing, maupun tugas secara permanen kapan saja langsung dari aplikasi, atau mengekspor daftar tugas ke format CSV.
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

  code {
    background: var(--surface-subtle);
    padding: 2px 6px;
    border-radius: 5px;
    font-size: 12.5px;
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
