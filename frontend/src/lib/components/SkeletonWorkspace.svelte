<div class="skeleton-grid" aria-busy="true" aria-label="Memuat ruang kerja">
  <div class="skeleton-panel">
    <div class="skeleton-box" style="height: 24px; width: 42%; margin-bottom: 14px;"></div>
    <div class="skeleton-box" style="height: 68px; width: 82%; margin-bottom: 12px;"></div>
    <div class="skeleton-box" style="height: 54px; width: 65%; margin-left: auto; margin-bottom: 12px;"></div>
    <div class="skeleton-box" style="height: 92px; width: 88%; margin-bottom: 18px;"></div>
    <div class="skeleton-box" style="height: 52px; width: 100%; margin-top: auto;"></div>
  </div>
  <div class="skeleton-side">
    <div class="skeleton-card">
      <div class="skeleton-box" style="height: 16px; width: 48%; margin-bottom: 12px;"></div>
      <div class="skeleton-box" style="height: 44px; width: 100%; margin-bottom: 8px;"></div>
      <div class="skeleton-box" style="height: 44px; width: 100%;"></div>
    </div>
    <div class="skeleton-card">
      <div class="skeleton-box" style="height: 16px; width: 55%; margin-bottom: 12px;"></div>
      <div class="skeleton-box" style="height: 44px; width: 100%; margin-bottom: 8px;"></div>
      <div class="skeleton-box" style="height: 44px; width: 100%;"></div>
    </div>
  </div>
</div>

<style>
  .skeleton-grid {
    display: grid;
    grid-template-columns: 1.45fr 1fr;
    gap: 18px;
    min-height: 520px;
  }

  .skeleton-panel,
  .skeleton-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px;
    display: flex;
    flex-direction: column;
  }

  .skeleton-side {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  @media (max-width: 960px) {
    .skeleton-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
