<script lang="ts">
  import BrandLogo from './BrandLogo.svelte';

  let { isLoggedIn = false }: { isLoggedIn?: boolean } = $props();
</script>

<header class="pub-nav">
  <div class="pub-nav-inner">
    <a href="/" class="brand-link" aria-label="Beranda Hava">
      <BrandLogo size={34} />
    </a>

    <nav class="pub-links" aria-label="Navigasi publik">
      <a href="/#fitur">Fitur</a>
      <a href="/#cara-kerja">Cara Kerja</a>
      <a href="/faq">FAQ</a>
      <a href="/privacy">Privasi</a>
      <a href="/terms">Ketentuan</a>
    </nav>

    <div class="pub-actions">
      <a href={isLoggedIn ? '/' : '/login'} class="pill-btn nav-cta">
        {isLoggedIn ? 'Buka Dashboard' : 'Masuk dengan Google'}
      </a>
    </div>
  </div>
</header>

<style>
  .pub-nav {
    position: sticky;
    top: 0;
    z-index: 50;
    background: var(--bg);
    border-bottom: 1px solid var(--border);
  }

  .pub-nav-inner {
    max-width: 1180px;
    margin: 0 auto;
    padding: 12px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .brand-link { text-decoration: none; }

  .pub-links {
    display: flex;
    align-items: center;
    gap: 22px;
  }

  .pub-links a {
    text-decoration: none;
    color: var(--text-soft);
    font-size: 13.5px;
    font-weight: 600;
    transition: color 0.15s ease;
  }

  .pub-links a:hover { color: var(--text); }

  .nav-cta {
    text-decoration: none;
    height: 38px;
    padding: 0 16px;
  }

  @media (max-width: 760px) {
    .pub-nav-inner { padding: 12px 16px; gap: 10px; }
    .pub-links { gap: 14px; }
    .pub-links a:not([href='/faq']) { display: none; }
  }
</style>
