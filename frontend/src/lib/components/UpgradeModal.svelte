<script lang="ts">
  import Icon from './Icon.svelte';
  import type { UsageSummary, UserProfile } from '$lib/types';

  const SOCIABUZZ_URL = 'https://sociabuzz.com/cangrowthdev/tribe';

  let {
    open = $bindable(),
    profile,
    usage,
    onRefreshPlan
  }: {
    open: boolean;
    profile: UserProfile;
    usage: UsageSummary | null;
    onRefreshPlan: () => Promise<boolean>;
  } = $props();

  let voucherCode = $state('');
  let isRedeeming = $state(false);
  let isCheckingStatus = $state(false);
  let statusMsg = $state<{ ok: boolean; text: string } | null>(null);

  let isPro = $derived(profile.plan_tier === 'pro' || Boolean(usage?.is_pro));

  $effect(() => {
    if (!open) return;
    statusMsg = null;
  });

  async function redeemVoucher() {
    const clean = voucherCode.trim();
    if (!clean) return;

    isRedeeming = true;
    statusMsg = null;
    try {
      const res = await fetch('/api/billing/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        voucherCode = '';
        await onRefreshPlan();
        statusMsg = {
          ok: true,
          text: data.message || 'Selamat! Akun kamu sudah aktif sebagai Hava Pro Selamanya.'
        };
      } else {
        statusMsg = { ok: false, text: data.error || 'Kode voucher tidak valid.' };
      }
    } catch {
      statusMsg = { ok: false, text: 'Gagal menghubungi server voucher.' };
    }
    isRedeeming = false;
  }

  async function checkProStatus() {
    isCheckingStatus = true;
    statusMsg = null;
    const upgraded = await onRefreshPlan();
    if (upgraded) {
      statusMsg = { ok: true, text: 'Pembayaran terdeteksi! Hava Pro Selamanya sudah aktif.' };
    } else {
      statusMsg = {
        ok: false,
        text: 'Belum terdeteksi aktif. Pastikan pembayaran via SociaBuzz memakai email akun Hava yang sama (atau tukarkan kode voucher).'
      };
    }
    isCheckingStatus = false;
  }
</script>

{#if open}
  <div class="modal-overlay" onclick={() => (open = false)} role="presentation">
    <div
      class="modal-content upgrade-modal"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => {
        if (e.key === 'Escape') open = false;
        e.stopPropagation();
      }}
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >
      <div class="modal-header">
        <h2>{isPro ? 'Status Hava Pro Selamanya' : 'Upgrade ke Hava Pro Selamanya'}</h2>
        <button
          class="close-btn"
          onclick={() => (open = false)}
          data-tooltip="Tutup (Esc)"
          data-tooltip-pos="left"
          aria-label="Tutup"
        ><Icon name="x" /></button>
      </div>

      <div class="modal-body upgrade-body">
        {#if isPro}
          <div class="pro-active-card">
            <div class="pro-pill">PRO SELAMANYA AKTIF</div>
            <h3>Terima kasih sudah mendukung Hava!</h3>
            <p class="pro-desc">
              Seluruh fitur Pro (BYOK Unlimited, Notifikasi Proaktif Telegram &amp; Web Push, briefing tanpa batas, dan model <code>gemini-3.6-flash</code>) sudah terbuka penuh di akunmu.
            </p>
            {#if usage}
              <div class="usage-box">
                <div class="usage-line">
                  <span>Pemakaian AI server hari ini (WIB)</span>
                  <strong class="tabular-nums">{usage.chat_used} / {usage.chat_limit} chat</strong>
                </div>
                <div class="usage-bar">
                  <div
                    class="usage-fill"
                    style="width: {Math.min(100, Math.round((usage.chat_used / Math.max(1, usage.chat_limit)) * 100))}%"
                  ></div>
                </div>
                <p class="hint">Reset otomatis pukul 00:00 WIB. Pakai API key sendiri (BYOK) di Pengaturan untuk akses unlimited tanpa batas harian.</p>
              </div>
            {/if}
          </div>
        {:else}
          {#if usage}
            <div class="usage-box compact">
              <div class="usage-line">
                <span>Kuota Free hari ini (reset 00:00 WIB)</span>
                <strong class="tabular-nums">{usage.chat_used} / {usage.chat_limit} chat</strong>
              </div>
              <div class="usage-bar">
                <div
                  class="usage-fill"
                  class:warn={usage.chat_remaining <= 3}
                  style="width: {Math.min(100, Math.round((usage.chat_used / Math.max(1, usage.chat_limit)) * 100))}%"
                ></div>
              </div>
            </div>
          {/if}

          <div class="tier-grid">
            <div class="tier-card">
              <div class="tier-head">
                <span class="tier-name">Free</span>
                <span class="tier-badge current">Paket Saat Ini</span>
              </div>
              <div class="tier-price">Rp0</div>
              <ul class="tier-list">
                <li>21 chat AI / hari (reset 00:00 WIB)</li>
                <li>1x Briefing Pagi, 1x Sore &amp; 1x Rekap Jumat di aplikasi</li>
                <li>Kanban, Smart Paste WA &amp; Voice-to-Task</li>
                <li class="muted">Tanpa BYOK (API key sendiri)</li>
                <li class="muted">Tanpa Notifikasi Cron Telegram &amp; Web Push</li>
              </ul>
            </div>

            <div class="tier-card featured">
              <div class="tier-head">
                <span class="tier-name">Pro Selamanya</span>
                <span class="tier-badge accent">Sekali Bayar</span>
              </div>
              <div class="tier-price">Rp29.000 <span class="price-sub">/ selamanya</span></div>
              <ul class="tier-list">
                <li><strong>100 chat AI / hari</strong> (fair-use server key)</li>
                <li><strong>BYOK Unlimited</strong> (Gemini / OpenAI / Claude sendiri)</li>
                <li><strong>Notifikasi Proaktif Cron</strong> ke Telegram &amp; Web Push HP</li>
                <li>Briefing &amp; evaluasi tanpa batas + model <code>gemini-3.6-flash</code></li>
              </ul>
            </div>
          </div>

          <div class="pay-box">
            <div class="pay-title">1. Aktivasi Otomatis via SociaBuzz (QRIS / E-Wallet / VA)</div>
            <p class="hint">
              Transfer minimal <strong>Rp29.000</strong> di SociaBuzz menggunakan email yang sama dengan akun Hava kamu:
              <strong class="email-chip">{profile.email || 'email Google kamu'}</strong> agar Pro aktif otomatis.
            </p>
            <div class="pay-actions">
              <a
                href={SOCIABUZZ_URL}
                target="_blank"
                rel="noopener noreferrer"
                class="pill-btn pay-link"
              >
                Bayar Rp29.000 via SociaBuzz ↗
              </a>
              <button
                type="button"
                class="pill-btn outline"
                onclick={checkProStatus}
                disabled={isCheckingStatus}
              >
                {isCheckingStatus ? 'Mengecek...' : 'Cek Status Pro'}
              </button>
            </div>
          </div>

          <div class="pay-box">
            <div class="pay-title">2. Punya Kode Voucher?</div>
            <div class="voucher-row">
              <input
                type="text"
                bind:value={voucherCode}
                placeholder="Masukkan kode (mis. HAVA-XXXX-XXXX)"
                onkeydown={(e) => {
                  if (e.key === 'Enter') redeemVoucher();
                }}
              />
              <button
                type="button"
                class="pill-btn outline"
                onclick={redeemVoucher}
                disabled={isRedeeming || !voucherCode.trim()}
              >
                {isRedeeming ? 'Memproses...' : 'Tukarkan'}
              </button>
            </div>
          </div>
        {/if}

        {#if statusMsg}
          <div class="status-banner" class:ok={statusMsg.ok} class:err={!statusMsg.ok}>
            {statusMsg.text}
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .upgrade-modal {
    max-width: 640px;
  }

  .upgrade-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .tier-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .tier-card {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .tier-card.featured {
    background: var(--surface);
    border: 1.5px solid var(--accent);
    box-shadow: 0 2px 10px rgba(67, 56, 202, 0.08);
  }

  .tier-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tier-name {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 14px;
    color: var(--text);
  }

  .tier-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
  }

  .tier-badge.current {
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-soft);
  }

  .tier-badge.accent {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .tier-price {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 800;
    color: var(--text);
    letter-spacing: -0.02em;
  }

  .price-sub {
    font-size: 12px;
    font-weight: 600;
    color: var(--text-soft);
  }

  .tier-list {
    margin: 4px 0 0;
    padding-left: 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12.5px;
    color: var(--text-soft);
    line-height: 1.4;
  }

  .tier-list li.muted {
    color: var(--text-faint);
    text-decoration: line-through;
  }

  .pay-box {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .pay-title {
    font-family: var(--font-display);
    font-size: 12.5px;
    font-weight: 700;
    color: var(--text);
  }

  .hint {
    margin: 0;
    font-size: 12px;
    color: var(--text-soft);
    line-height: 1.45;
  }

  .email-chip {
    color: var(--text);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 1px 6px;
    font-size: 11.5px;
  }

  .pay-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 2px;
  }

  .pay-link {
    text-decoration: none;
    flex: 1;
    min-width: 190px;
  }

  .voucher-row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 8px;
  }

  .voucher-row input {
    height: 40px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
    font-family: var(--font-body);
    text-transform: uppercase;
  }

  .usage-box {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .usage-line {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12.5px;
    color: var(--text-soft);
  }

  .usage-line strong {
    color: var(--text);
  }

  .usage-bar {
    height: 7px;
    border-radius: 999px;
    background: var(--border);
    overflow: hidden;
  }

  .usage-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 999px;
    transition: width 0.25s ease;
  }

  .usage-fill.warn {
    background: var(--danger);
  }

  .pro-active-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .pro-pill {
    align-self: flex-start;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.04em;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .pro-active-card h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 17px;
    color: var(--text);
  }

  .pro-desc {
    margin: 0;
    font-size: 13px;
    color: var(--text-soft);
    line-height: 1.5;
  }

  .status-banner {
    padding: 10px 12px;
    border-radius: 10px;
    font-size: 12.5px;
    font-weight: 600;
  }

  .status-banner.ok {
    background: var(--success-soft);
    color: var(--success);
  }

  .status-banner.err {
    background: var(--danger-soft);
    color: var(--danger);
  }

  @media (max-width: 580px) {
    .tier-grid {
      grid-template-columns: 1fr;
    }

    .voucher-row {
      grid-template-columns: 1fr;
    }
  }
</style>
