<script lang="ts">
  import Icon from './Icon.svelte';
  import type { ChatMessage, ServerStatus } from '$lib/types';
  import { renderMarkdown } from '$lib/utils/markdown';

  let {
    chatOpen = $bindable(),
    inputMessage = $bindable(),
    chatHistory,
    isLoading,
    isListening,
    assistantName,
    serverStatus,
    serverMessage,
    onSend,
    onToggleVoice
  }: {
    chatOpen: boolean;
    inputMessage: string;
    chatHistory: ChatMessage[];
    isLoading: boolean;
    isListening: boolean;
    assistantName: string;
    serverStatus: ServerStatus;
    serverMessage: string;
    onSend: () => void;
    onToggleVoice: () => void;
  } = $props();

  function handleInputKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  }
</script>

<div class="scrim" class:show={chatOpen} onclick={() => (chatOpen = false)} role="presentation"></div>

<div class="chat-dock" class:open={chatOpen}>
  <button class="dock-bar" onclick={() => (chatOpen = true)}>
    <div class="dock-avatar"><Icon name="sparkle" /></div>
    <div class="dock-placeholder">Suruh saya buat/update tugas...</div>
    <div class="dock-status" title={serverMessage}>
      <span class="dot {serverStatus}"></span>
      {serverStatus === 'online' ? 'Aktif' : serverStatus === 'checking' ? 'Mengecek...' : 'Offline'}
    </div>
  </button>

  <div class="chat-panel">
    <div class="chat-panel-head">
      <div class="chat-panel-title"><span class="dot"></span>{assistantName}</div>
      <button class="close-chip" onclick={() => (chatOpen = false)}>
        <Icon name="chevron-down" />
      </button>
    </div>

    <div class="chat-messages">
      {#each chatHistory as chat}
        <div class="msg {chat.role}">
          <div class="bubble markdown-chat">{@html renderMarkdown(chat.text)}</div>
        </div>
      {/each}
      {#if isLoading}
        <div class="msg bot"><span class="bubble loading">Sedang mengetik...</span></div>
      {/if}
    </div>

    <div class="chat-input-row">
      <button
        class="mic-btn"
        class:listening={isListening}
        onclick={onToggleVoice}
        title="Bicara"
        disabled={isLoading}
      >
        <Icon name="mic" />
      </button>

      <textarea
        bind:value={inputMessage}
        onkeydown={handleInputKeydown}
        placeholder="Ketik atau bicara ke AI..."
        disabled={isLoading}
        rows="1"
      ></textarea>
      <button onclick={onSend} disabled={isLoading}>Kirim</button>
    </div>
  </div>
</div>

<style>
  .chat-dock {
    position: fixed;
    left: 50%;
    bottom: 22px;
    transform: translateX(-50%);
    width: min(560px, calc(100% - 48px));
    z-index: 50;
  }

  .dock-bar {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    height: 58px;
    padding: 0 10px 0 18px;
    background: rgba(30, 30, 46, 0.55);
    backdrop-filter: blur(22px) saturate(140%);
    -webkit-backdrop-filter: blur(22px) saturate(140%);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 29px;
    box-shadow: 0 14px 40px rgba(5, 6, 20, 0.45);
    cursor: pointer;
    font-family: var(--font-body);
  }

  .dock-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: linear-gradient(150deg, var(--amber), var(--coral));
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.25) inset, 0 4px 14px rgba(244, 184, 118, 0.35);
  }

  .dock-avatar :global(svg) { width: 15px; height: 15px; color: #2a1a08; }
  .dock-placeholder { flex: 1; text-align: left; color: var(--text-faint); font-size: 14px; }

  .dock-status {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--text-faint);
    padding-right: 6px;
  }

  .dock-status .dot { width: 6px; height: 6px; border-radius: 50%; }
  .dock-status .dot.online { background: var(--mint); box-shadow: 0 0 8px var(--mint); }
  .dock-status .dot.offline { background: var(--coral); box-shadow: 0 0 8px var(--coral); }
  .dock-status .dot.checking {
    background: var(--amber);
    box-shadow: 0 0 8px var(--amber);
    animation: pulse-loader 1s infinite ease-in-out;
  }

  .chat-panel {
    display: none;
    flex-direction: column;
    height: 520px;
    background: rgba(24, 25, 42, 0.62);
    backdrop-filter: blur(28px) saturate(140%);
    -webkit-backdrop-filter: blur(28px) saturate(140%);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 28px;
    box-shadow: 0 24px 60px rgba(5, 6, 20, 0.5);
    overflow: hidden;
  }

  .chat-dock.open .dock-bar { display: none; }
  .chat-dock.open .chat-panel { display: flex; }

  .chat-panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 18px 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.10);
    flex-shrink: 0;
  }

  .chat-panel-title {
    display: flex;
    align-items: center;
    gap: 9px;
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 14.5px;
  }

  .chat-panel-title .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--mint);
    box-shadow: 0 0 8px var(--mint);
  }

  .close-chip {
    width: 28px;
    height: 28px;
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: var(--text-soft);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .close-chip :global(svg) { width: 14px; height: 14px; }
  .close-chip:hover { background: rgba(255, 255, 255, 0.16); color: var(--text); }

  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .msg { display: flex; }
  .msg.user { justify-content: flex-end; }
  .msg .bubble {
    max-width: 78%;
    padding: 10px 13px;
    font-size: 13.5px;
    line-height: 1.45;
    border-radius: 15px;
  }

  .msg.bot .bubble {
    background: rgba(255, 255, 255, 0.10);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: var(--text);
    border-bottom-left-radius: 4px;
  }

  .msg.user .bubble {
    background: linear-gradient(150deg, var(--amber), #d98a5e);
    color: #2a1a08;
    font-weight: 500;
    border-bottom-right-radius: 4px;
  }

  .bubble.loading { font-style: italic; opacity: 0.75; }

  .chat-input-row {
    display: flex;
    gap: 8px;
    padding: 12px 14px;
    border-top: 1px solid rgba(255, 255, 255, 0.10);
    flex-shrink: 0;
  }

  .chat-input-row textarea {
    flex: 1;
    resize: none;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: var(--text);
    padding: 11px 14px;
    border-radius: 14px;
    font-family: var(--font-body);
    font-size: 13.5px;
    max-height: 90px;
  }

  .chat-input-row textarea::placeholder { color: var(--text-faint); }
  .chat-input-row textarea:focus { outline: none; border-color: var(--amber); }

  .chat-input-row button {
    background: var(--amber);
    color: #2a1a08;
    border: none;
    font-weight: 600;
    font-size: 13px;
    padding: 0 18px;
    border-radius: 14px;
    cursor: pointer;
    align-self: flex-end;
    height: 42px;
  }

  .chat-input-row button:disabled {
    background: rgba(255, 255, 255, 0.15);
    color: var(--text-faint);
  }

  .chat-input-row button.mic-btn {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: var(--text-soft);
    border-radius: 14px;
    width: 42px;
    height: 42px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.2s;
  }

  .chat-input-row button.mic-btn :global(svg) { width: 20px; height: 20px; }

  .chat-input-row button.mic-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.15);
    color: var(--text);
  }

  .chat-input-row button.mic-btn.listening {
    background: var(--coral-soft);
    color: #c9503f;
    border-color: var(--coral);
    animation: pulseMic 1.5s infinite;
  }

  @keyframes pulseMic {
    0% { box-shadow: 0 0 0 0 rgba(255, 150, 134, 0.4); }
    70% { box-shadow: 0 0 0 8px rgba(255, 150, 134, 0); }
    100% { box-shadow: 0 0 0 0 rgba(255, 150, 134, 0); }
  }

  @media (max-width: 860px) {
    .chat-dock { bottom: 16px; width: calc(100% - 32px); }
    .chat-dock.open { bottom: 0; left: 0; right: 0; transform: none; width: 100%; }
    .chat-dock.open .chat-panel { height: 100vh; border-radius: 0; border: none; }
  }
</style>
