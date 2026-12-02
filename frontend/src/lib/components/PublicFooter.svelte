<script lang="ts">
  import BrandLogo from './BrandLogo.svelte';

  let { compact = false }: { compact?: boolean } = $props();
</script>

<footer class="pub-footer" class:compact>
  {#if !compact}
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
          <h4>Legal &amp; Privasi</h4>
          <a href="/privacy">Kebijakan Privasi</a>
          <a href="/terms">Ketentuan Layanan</a>
          <a href="/sitemap.xml">Sitemap</a>
        </div>
        <div>
          <h4>Dukungan</h4>
          <a
            href="https://sociabuzz.com/cangrowthdev/tribe"
            target="_blank"
            rel="noopener noreferrer"
            class="support-link"
          >
            Support Developer ↗
          </a>
          <span class="support-note">Bantu pengembangan Hava tetap berjalan.</span>
        </div>
      </div>
    </div>
  {/if}

  <div class="footer-bottom">
    <span>© {new Date().getFullYear()} Hava Assistant. Dibuat untuk kerja mandiri yang lebih satset.</span>
    <a
      href="https://sociabuzz.com/cangrowthdev/tribe"
      target="_blank"
      rel="noopener noreferrer"
      class="support-pill"
    >
      ☕ Dukung via SociaBuzz
    </a>
  </div>
</footer>

<style>
  .pub-footer {
    border-block-start: 1px solid var(--border);
    background: var(--surface);
    margin-block-start: 32px;
  }

  .pub-footer.compact {
    margin-block-start: 12px;
  }

  .pub-footer.compact .footer-bottom {
    max-inline-size: 1380px;
    border-block-start: none;
    padding-block: 12px;
  }

  .pub-footer-inner {
    max-inline-size: 1180px;
    margin-inline: auto;
    padding: 32px 24px 24px;
    display: flex;
    justify-content: space-between;
    gap: 28px;
    flex-wrap: wrap;
  }

  .footer-brand {
    max-inline-size: 320px;
  }

  .footer-brand p {
    margin: 10px 0 0;
    font-size: 13px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  .footer-cols {
    display: flex;
    gap: 40px;
    flex-wrap: wrap;
  }

  .footer-cols h4 {
    margin: 0 0 10px;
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

  .footer-cols a:hover {
    color: var(--accent);
  }

  .support-link {
    font-weight: 600;
    color: var(--accent) !important;
  }

  .support-note {
    font-size: 12px;
    color: var(--text-faint);
    max-inline-size: 180px;
    line-height: 1.4;
  }

  .footer-bottom {
    max-inline-size: 1180px;
    margin-inline: auto;
    padding: 14px 24px 20px;
    border-block-start: 1px solid var(--border);
    font-size: 12px;
    color: var(--text-faint);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .support-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--surface-subtle);
    color: var(--text);
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
    transition: border-color 0.15s ease, color 0.15s ease;
  }

  .support-pill:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  @media (max-width: 640px) {
    .pub-footer-inner {
      padding: 26px 16px 20px;
    }

    .footer-cols {
      gap: 28px;
    }

    .footer-bottom {
      padding: 14px 16px 20px;
    }
  }
</style>
