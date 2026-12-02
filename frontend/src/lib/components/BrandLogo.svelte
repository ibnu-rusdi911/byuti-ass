<script lang="ts">
  let {
    size = 32,
    showText = true,
    subtitle = 'Personal AI'
  }: {
    size?: number;
    showText?: boolean;
    subtitle?: string;
  } = $props();
</script>

<span class="brand-logo">
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="brand-bg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#4F46E5" />
        <stop offset="100%" stop-color="#312E81" />
      </linearGradient>
      <linearGradient id="brand-spark" x1="40" y1="10" x2="54" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FDE68A" />
        <stop offset="100%" stop-color="#F59E0B" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#brand-bg)" />
    <rect x="5" y="5" width="54" height="54" rx="15" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="2" />
    <path
      d="M21 18H33C38.5228 18 42.5 21.3 42.5 25.8C42.5 28.9 40.6 31.3 37.6 32.3C41.3 33.2 43.5 36.1 43.5 39.8C43.5 44.7 39.3 48 33.4 48H21V18Z"
      stroke="#FFFFFF"
      stroke-width="4.2"
      stroke-linejoin="round"
    />
    <path d="M21 32.5H33.2" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" />
    <path
      d="M47 11L48.7 15.3L53 17L48.7 18.7L47 23L45.3 18.7L41 17L45.3 15.3L47 11Z"
      fill="url(#brand-spark)"
    />
  </svg>
  {#if showText}
    <span class="brand-copy">
      <strong>Byuti</strong>
      {#if subtitle}<small>{subtitle}</small>{/if}
    </span>
  {/if}
</span>

<style>
  .brand-logo {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
  }

  .brand-copy {
    display: flex;
    flex-direction: column;
    line-height: 1.1;
  }

  .brand-copy strong {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    color: var(--text);
    letter-spacing: -0.02em;
  }

  .brand-copy small {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--text-faint);
    letter-spacing: 0.02em;
  }
</style>
