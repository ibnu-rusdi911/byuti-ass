<script lang="ts">
  import BrandLogo from './BrandLogo.svelte';
</script>

<footer class="pub-footer">
  <div class="pub-footer-inner">
    <div class="footer-brand">
      <BrandLogo size={30} />
      <p>
        Asisten tugas pribadi untuk pekerja &amp; freelancer. Ubah chat WA, email, dan suara menjadi prioritas jelas &amp; laporan siap kirim.
      </p>
    </div>

    <div class="footer-cols">
      <div>
        <h4>Produk</h4>
        <a href="/#fitur">Fitur Utama</a>
        <a href="/#cara-kerja">Cara Kerja</a>
        <a href="/faq">FAQ</a>
        <a href="/login">Masuk</a>
      </div>
      <div>
        <h4>Legal & Privasi</h4>
        <a href="/privacy">Kebijakan Privasi</a>
        <a href="/terms">Ketentuan Layanan</a>
        <a href="/sitemap.xml">Sitemap</a>
      </div>
    </div>
  </div>

  <div class="footer-bottom">
    <span>© {new Date().getFullYear()} Hava Assistant. Dibuat untuk kerja mandiri yang lebih satset.</span>
  </div>
</footer>

<style>
  .pub-footer {
    border-top: 1px solid var(--border);
    background: var(--surface);
    margin-top: 64px;
  }

  .pub-footer-inner {
    max-width: 1180px;
    margin: 0 auto;
    padding: 40px 24px 28px;
    display: flex;
    justify-content: space-between;
    gap: 32px;
    flex-wrap: wrap;
  }

  .footer-brand { max-width: 340px; }
  .footer-brand p {
    margin: 12px 0 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--text-soft);
  }

  .footer-cols {
    display: flex;
    gap: 48px;
    flex-wrap: wrap;
  }

  .footer-cols h4 {
    margin: 0 0 12px;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    color: var(--text);
  }

  .footer-cols div {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .footer-cols a {
    text-decoration: none;
    font-size: 13px;
    color: var(--text-soft);
  }

  .footer-cols a:hover { color: var(--accent); }

  .footer-bottom {
    max-width: 1180px;
    margin: 0 auto;
    padding: 16px 24px 24px;
    border-top: 1px solid var(--border);
    font-size: 12px;
    color: var(--text-faint);
  }
</style>
