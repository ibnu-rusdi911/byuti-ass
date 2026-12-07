<script lang="ts">
  import { createSupabaseBrowserClient } from '$lib/supabase/client';
  import BrandLogo from '$lib/components/BrandLogo.svelte';

  let { data } = $props();
  let isSigningIn = $state(false);
  let clientError = $state<string | null>(null);
  let errorMsg = $derived(
    clientError ??
      (data.authError === 'oauth_unconfigured'
        ? 'Konfigurasi Google OAuth belum lengkap di server.'
        : data.authError
          ? 'Gagal masuk dengan Google. Silakan coba lagi.'
          : null)
  );

  async function signInWithGoogle() {
    isSigningIn = true;
    clientError = null;
    if (data.directGoogleEnabled) {
      window.location.assign('/auth/google');
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`
        }
      });
      if (error) {
        clientError = error.message;
        isSigningIn = false;
      }
    } catch (err: unknown) {
      clientError = err instanceof Error ? err.message : 'Gagal memulai login Google.';
      isSigningIn = false;
    }
  }
</script>

<svelte:head>
  <title>Masuk | Hava</title>
  <meta
    name="description"
    content="Masuk ke Hava dengan akun Google untuk mulai merapikan tugas dari WhatsApp, email, dan voice note."
  />
</svelte:head>

<div class="login-shell">
  <div class="login-top">
    <a href="/" class="back-link">← Kembali ke Beranda</a>
    <a href="/#harga" class="back-link">Lihat Paket</a>
  </div>

  <main class="login-frame">
    <section class="login-panel">
      <div class="brand-row">
        <BrandLogo size={34} subtitle="Asisten tugas harian" />
      </div>

      <h1>Masuk ke ruang kerjamu</h1>
      <p class="subtitle">
        Langsung aktif dengan paket Free (21 chat/hari, reset 00:00 WIB) tanpa perlu setup API key atau kartu kredit.
      </p>

      {#if errorMsg}
        <div class="auth-error">{errorMsg}</div>
      {/if}

      <button class="google-btn" onclick={signInWithGoogle} disabled={isSigningIn}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.85z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.76H1.4v3.09A12 12 0 0 0 12 24z"/>
          <path fill="#FBBC05" d="M5.39 14.33a7.18 7.18 0 0 1 0-4.66V6.58H1.4a12 12 0 0 0 0 10.84l3.99-3.09z"/>
          <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.09c.95-2.85 3.6-4.92 6.61-4.92z"/>
        </svg>
        <span>{isSigningIn ? 'Mengalihkan ke Google...' : 'Lanjutkan dengan Google'}</span>
      </button>

      <p class="footnote">
        Data tugas dan riwayat briefing tersimpan privat per akun. Dengan masuk, kamu menyetujui
        <a href="/terms">Ketentuan Layanan</a> dan <a href="/privacy">Kebijakan Privasi</a> Hava.
      </p>
    </section>

    <aside class="login-side" aria-label="Ringkasan fitur dan paket">
      <h2>Yang langsung bisa dipakai</h2>
      <ul class="side-list">
        <li>
          <strong>Smart Paste &amp; Voice Note</strong>
          <span>Tempel chat WA atau rekam suara, otomatis jadi tugas + jam WIB.</span>
        </li>
        <li>
          <strong>Briefing &amp; Laporan Atasan</strong>
          <span>1x briefing pagi, sore, dan rekap Jumat di aplikasi plus draf laporan siap salin.</span>
        </li>
        <li>
          <strong>Upgrade Pro Selamanya (Rp29.000)</strong>
          <span>Buka 100 chat/hari, BYOK Unlimited, dan notifikasi otomatis Telegram &amp; Web Push.</span>
        </li>
      </ul>
      <div class="side-links">
        <a href="/faq">Pertanyaan umum</a>
        <a href="/panduan-api-key">Panduan API key BYOK</a>
      </div>
    </aside>
  </main>
</div>

<style>
  .login-shell {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 24px;
    box-sizing: border-box;
    background: var(--bg);
  }

  .login-top {
    width: 100%;
    max-width: 780px;
    display: flex;
    align-items: center;
    justify-content: space-between;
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

  .login-frame {
    width: 100%;
    max-width: 780px;
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: var(--shadow-md);
    overflow: hidden;
  }

  .login-panel {
    padding: 34px 30px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .brand-row {
    margin-bottom: 20px;
  }

  h1 {
    font-family: var(--font-display);
    font-size: 24px;
    line-height: 1.22;
    margin: 0 0 10px;
    color: var(--text);
    letter-spacing: -0.02em;
  }

  .subtitle {
    margin: 0 0 22px;
    font-size: 14px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  .auth-error {
    background: var(--danger-soft);
    color: var(--danger);
    border: 1px solid var(--danger);
    border-radius: 10px;
    padding: 10px 12px;
    font-size: 13px;
    margin-bottom: 14px;
  }

  .google-btn {
    width: 100%;
    height: 46px;
    border-radius: 12px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    cursor: pointer;
    box-shadow: var(--shadow-sm);
    transition: background 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
  }

  .google-btn:hover:not(:disabled) {
    background: var(--surface-subtle);
    border-color: var(--accent);
  }

  .google-btn:active:not(:disabled) {
    transform: translateY(1px);
  }

  .google-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .footnote {
    margin: 16px 0 0;
    font-size: 12px;
    color: var(--text-faint);
    line-height: 1.5;
  }

  .footnote a {
    color: var(--accent);
    font-weight: 600;
    text-decoration: none;
  }

  .footnote a:hover {
    text-decoration: underline;
  }

  .login-side {
    background: var(--surface-subtle);
    border-left: 1px solid var(--border);
    padding: 34px 28px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 20px;
  }

  .login-side h2 {
    font-family: var(--font-display);
    font-size: 15px;
    margin: 0 0 14px;
    color: var(--text);
  }

  .side-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .side-list li {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .side-list strong {
    font-size: 13.5px;
    color: var(--text);
  }

  .side-list span {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--text-soft);
  }

  .side-links {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
  }

  .side-links a {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--accent);
    text-decoration: none;
  }

  .side-links a:hover {
    text-decoration: underline;
  }

  @media (max-width: 720px) {
    .login-shell {
      padding: 16px;
      justify-content: flex-start;
      padding-top: 24px;
    }

    .login-frame {
      grid-template-columns: 1fr;
    }

    .login-panel,
    .login-side {
      padding: 24px 20px;
    }

    .login-side {
      border-left: none;
      border-top: 1px solid var(--border);
    }
  }
</style>
