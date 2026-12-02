<script lang="ts">
  import { page } from '$app/state';
  import '../app.css';
  import favicon from '$lib/assets/favicon.svg';
  import PublicFooter from '$lib/components/PublicFooter.svelte';

  let { data, children } = $props();
  let isLoggedIn = $derived(Boolean(data?.user));
  let showFooter = $derived(!page.url.pathname.startsWith('/login'));
</script>

<svelte:head>
  <link rel="icon" type="image/svg+xml" href={favicon} />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700&family=Inter:wght@400;500;600;700&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<div class="layout-frame">
  <div class="layout-main">
    {@render children()}
  </div>
  {#if showFooter}
    <PublicFooter compact={isLoggedIn} />
  {/if}
</div>

<style>
  .layout-frame {
    min-block-size: 100dvb;
    display: flex;
    flex-direction: column;
  }

  .layout-main {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
</style>
