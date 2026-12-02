<script lang="ts">
  import PublicHeader from '$lib/components/PublicHeader.svelte';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>Kebijakan Privasi (Privacy Policy) | Byuti AI Personal Assistant</title>
  <meta
    name="description"
    content="Kebijakan privasi Byuti: bagaimana kami melindungi data akun Google, catatan tugas, riwayat chat, dan keamanan API Key BYOK Anda."
  />
</svelte:head>

<PublicHeader isLoggedIn={Boolean(data.user)} />

<main class="legal-shell">
  <span class="eyebrow">Legal</span>
  <h1>Kebijakan Privasi</h1>
  <p class="updated">Terakhir diperbarui: 2 Desember 2026</p>

  <article class="legal-card">
    <section>
      <h2>1. Data yang Kami Kumpulkan</h2>
      <p>
        Saat Anda masuk menggunakan <strong>Google OAuth</strong>, kami hanya menerima informasi dasar akun berupa alamat email, nama tampilan, dan URL foto profil untuk membuat profil pribadi Anda.
      </p>
      <p>
        Selain itu, kami menyimpan data yang Anda buat sendiri di dalam aplikasi: daftar tugas, log status tugas, preferensi asisten (nama panggilan, nama asisten, jadwal briefing, custom personality prompt), riwayat percakapan chat, dan arsip briefing/laporan.
      </p>
    </section>

    <section>
      <h2>2. Kebijakan API Key Pribadi (BYOK)</h2>
      <p>
        Jika Anda menggunakan fitur <strong>Bring Your Own Key (BYOK)</strong> untuk Gemini, OpenAI GPT, atau Anthropic Claude:
      </p>
      <ul>
        <li>API Key Anda disimpan secara lokal di browser Anda (<code>localStorage</code>) dan <strong>tidak disimpan di database kami</strong>.</li>
        <li>API Key hanya diteruskan melalui koneksi terenkripsi (HTTPS) per permintaan ke penyedia model AI yang Anda pilih dan tidak pernah dicatat ke dalam log server.</li>
      </ul>
    </section>

    <section>
      <h2>3. Pemrosesan Audio & Pesan AI</h2>
      <p>
        Teks tugas, pesan yang ditempel, maupun rekaman suara fallback dikirim ke penyedia AI (Google Gemini, OpenAI, atau Anthropic) semata-mata untuk mengekstrak tugas, membuat ringkasan, atau mentranskrip suara Anda.
      </p>
    </section>

    <section>
      <h2>4. Keamanan & Isolasi Data (Row Level Security)</h2>
      <p>
        Seluruh data tersimpan di PostgreSQL (Supabase) dengan kebijakan <strong>Row Level Security (RLS)</strong> yang membatasi akses setiap baris data hanya kepada pemilik akun yang terautentikasi (<code>auth.uid() = user_id</code>).
      </p>
    </section>

    <section>
      <h2>5. Kontrol & Penghapusan Data</h2>
      <p>
        Anda dapat menghapus riwayat chat, riwayat briefing, maupun menghapus tugas secara permanen kapan saja langsung dari dalam aplikasi, serta mengekspor seluruh tugas ke format CSV.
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
  code {
    background: var(--surface-subtle);
    padding: 2px 6px;
    border-radius: 5px;
    font-size: 12.5px;
  }
</style>
