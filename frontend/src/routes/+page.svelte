<script lang="ts">
  import LandingPage from '$lib/components/LandingPage.svelte';
  import WorkspaceApp from '$lib/components/WorkspaceApp.svelte';

  let { data } = $props();
</script>

{#if !data.user}
  <LandingPage />
{:else}
  <WorkspaceApp {data} />
{/if}
