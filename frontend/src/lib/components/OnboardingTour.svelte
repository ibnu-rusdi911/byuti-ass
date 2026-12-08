<script lang="ts">
  import { tick } from 'svelte';

  export interface TourStep {
    selector: string;
    title: string;
    body: string;
  }

  let {
    open = $bindable(),
    onFinish
  }: {
    open: boolean;
    onFinish: () => void;
  } = $props();

  const STEPS: TourStep[] = [
    {
      selector: '[data-tour="chat"]',
      title: 'Chat, Voice & Smart Paste',
      body: 'Ketik tugas santai, rekam suara, atau tempel chat WA dan email di sini. Hava otomatis menyusun judul, prioritas, dan jam deadline WIB.'
    },
    {
      selector: '[data-tour="radar"]',
      title: 'Radar Prioritas & Tugas Masuk',
      body: 'Semua tugas yang baru kamu catat langsung muncul di panel ini. Tugas lewat tenggat dan 48 jam ke depan otomatis naik ke baris paling atas.'
    },
    {
      selector: '[data-tour="board-tab"]',
      title: 'Papan Board (Kanban)',
      body: 'Klik tab Board kapan saja untuk melihat seluruh tugas dalam kolom Todo, Doing, dan Done, atau geser statusnya langsung.'
    },
    {
      selector: '[data-tour="report"]',
      title: 'Laporan Atasan sekali klik',
      body: 'Butuh kirim update ke bos atau klien? Klik tombol ini untuk menyusun ringkasan progres format WhatsApp atau Email yang siap salin.'
    }
  ];

  let stepIndex = $state(0);
  let targetRect = $state<{ top: number; left: number; width: number; height: number } | null>(null);
  let popoverStyle = $state('top: 50%; left: 50%; transform: translate(-50%, -50%);');

  let currentStep = $derived(STEPS[stepIndex] ?? STEPS[0]);
  let isLast = $derived(stepIndex >= STEPS.length - 1);

  function computePosition() {
    if (typeof window === 'undefined' || !open) return;

    const el = document.querySelector(currentStep.selector) as HTMLElement | null;
    if (!el) {
      targetRect = null;
      popoverStyle = 'top: 50%; left: 50%; transform: translate(-50%, -50%);';
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Batasi kotak sorot agar tidak keluar viewport
    const top = Math.max(8, r.top - pad);
    const left = Math.max(8, r.left - pad);
    const width = Math.min(vw - left - 8, r.width + pad * 2);
    const height = Math.min(vh - top - 8, r.height + pad * 2);

    targetRect = { top, left, width, height };

    const popW = Math.min(340, vw - 24);
    const popH = 215;
    const spaceBelow = vh - (top + height);
    const spaceAbove = top;

    let popTop: number;
    if (spaceBelow >= popH + 16) {
      popTop = top + height + 12;
    } else if (spaceAbove >= popH + 16) {
      popTop = top - popH - 12;
    } else {
      popTop = Math.max(12, vh - popH - 16);
    }

    const preferredLeft = left + width / 2 - popW / 2;
    const popLeft = Math.max(12, Math.min(vw - popW - 12, preferredLeft));

    popoverStyle = `top: ${Math.round(popTop)}px; left: ${Math.round(popLeft)}px; width: ${Math.round(popW)}px;`;
  }

  async function focusCurrentTarget() {
    if (typeof window === 'undefined' || !open) return;
    await tick();
    const el = document.querySelector(currentStep.selector) as HTMLElement | null;
    if (el) {
      const r = el.getBoundingClientRect();
      const outOfView = r.top < 20 || r.bottom > window.innerHeight - 20;
      if (outOfView) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(computePosition, 280);
      }
    }
    computePosition();
  }

  $effect(() => {
    if (!open) return;
    stepIndex = 0;
  });

  $effect(() => {
    if (!open) return;
    stepIndex;
    focusCurrentTarget();

    const onUpdate = () => computePosition();
    window.addEventListener('resize', onUpdate);
    window.addEventListener('scroll', onUpdate, true);
    return () => {
      window.removeEventListener('resize', onUpdate);
      window.removeEventListener('scroll', onUpdate, true);
    };
  });

  function closeTour() {
    open = false;
    onFinish();
  }

  function nextStep() {
    if (isLast) {
      closeTour();
    } else {
      stepIndex += 1;
    }
  }

  function prevStep() {
    if (stepIndex > 0) {
      stepIndex -= 1;
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeTour();
    } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
      e.preventDefault();
      nextStep();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevStep();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div class="tour-layer" role="dialog" aria-modal="true" aria-label="Panduan singkat Hava">
    <!-- Backdrop klik untuk lewati atau blok interaksi -->
    <div class="tour-click-shield" onclick={closeTour} role="presentation"></div>

    {#if targetRect}
      <div
        class="spotlight-ring"
        style="top: {targetRect.top}px; left: {targetRect.left}px; width: {targetRect.width}px; height: {targetRect.height}px;"
        aria-hidden="true"
      ></div>
    {:else}
      <div class="tour-dim-fallback" aria-hidden="true"></div>
    {/if}

    <div class="tour-card" style={popoverStyle}>
      <div class="tour-head">
        <span class="tour-step-badge tabular-nums">Langkah {stepIndex + 1} dari {STEPS.length}</span>
        <button type="button" class="tour-skip" onclick={closeTour}>Lewati</button>
      </div>

      <h3 class="tour-title">{currentStep.title}</h3>
      <p class="tour-body">{currentStep.body}</p>

      <div class="tour-foot">
        <div class="tour-dots" aria-hidden="true">
          {#each STEPS as _, i}
            <span class="tour-dot" class:active={i === stepIndex}></span>
          {/each}
        </div>
        <div class="tour-actions">
          {#if stepIndex > 0}
            <button type="button" class="pill-btn outline tour-btn" onclick={prevStep}>Kembali</button>
          {/if}
          <button type="button" class="pill-btn tour-btn" onclick={nextStep}>
            {isLast ? 'Mulai Pakai' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .tour-layer {
    position: fixed;
    inset: 0;
    z-index: 200;
  }

  .tour-click-shield {
    position: fixed;
    inset: 0;
    z-index: 201;
    background: transparent;
  }

  .tour-dim-fallback {
    position: fixed;
    inset: 0;
    background: rgba(15, 17, 23, 0.62);
    z-index: 201;
    pointer-events: none;
  }

  .spotlight-ring {
    position: fixed;
    z-index: 202;
    border-radius: 14px;
    border: 2px solid var(--accent);
    box-shadow:
      0 0 0 9999px rgba(15, 17, 23, 0.62),
      0 0 0 4px rgba(67, 56, 202, 0.25);
    pointer-events: none;
    transition:
      top 0.24s cubic-bezier(0.16, 1, 0.3, 1),
      left 0.24s cubic-bezier(0.16, 1, 0.3, 1),
      width 0.24s cubic-bezier(0.16, 1, 0.3, 1),
      height 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .tour-card {
    position: fixed;
    z-index: 203;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border-strong);
    border-radius: 16px;
    padding: 16px 18px;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
    box-sizing: border-box;
    transition:
      top 0.24s cubic-bezier(0.16, 1, 0.3, 1),
      left 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .tour-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .tour-step-badge {
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 3px 8px;
    border-radius: 999px;
  }

  .tour-skip {
    background: transparent;
    border: none;
    color: var(--text-soft);
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    padding: 2px 4px;
  }

  .tour-skip:hover {
    color: var(--text);
  }

  .tour-title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    margin: 0 0 6px;
    color: var(--text);
  }

  .tour-body {
    margin: 0 0 14px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--text-soft);
  }

  .tour-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .tour-dots {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .tour-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--border-strong);
    transition: width 0.2s ease, background 0.2s ease;
  }

  .tour-dot.active {
    width: 16px;
    background: var(--accent);
  }

  .tour-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .tour-btn {
    padding: 7px 13px;
    font-size: 12.5px;
    border-radius: 9px;
  }
</style>
