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
    <path d="M21 18V46" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" />
    <path d="M43 26V46" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" />
    <path d="M21 33C26.5 28.5 37.5 37.5 43 32" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" />
    <path
      d="M45.5 11.5L47.3 15.8L51.6 17.6L47.3 19.4L45.5 23.7L43.7 19.4L39.4 17.6L43.7 15.8L45.5 11.5Z"
      fill="url(#brand-spark)"
    />
  </svg>
  {#if showText}
    <span class="brand-copy">
      <strong>Hava</strong>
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
