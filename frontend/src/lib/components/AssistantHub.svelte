<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import type { ChatMessage, ExtractedTaskPreview, ServerStatus, Task } from '$lib/types';
  import { fromTzDateTimeInput, toTzDateTimeInput } from '$lib/utils/datetime';
  import { renderMarkdown } from '$lib/utils/markdown';

  let {
    assistantName,
    aiProvider,
    usingByok,
    tasks = [],
    chatHistory,
    inputMessage = $bindable(),
    pasteMode = $bindable(),
    isLoading,
    isListening,
    isTranscribing = false,
    serverStatus,
    serverMessage,
    pendingPreview = $bindable(),
    onSend,
    onToggleVoice,
    onSavePreview,
    onDismissPreview,
    onOpenReport,
    onClearChat,
    onSelectTask,
    onOpenBoard
  }: {
    assistantName: string;
    aiProvider: string;
    usingByok: boolean;
    tasks?: Task[];
    chatHistory: ChatMessage[];
    inputMessage: string;
    pasteMode: boolean;
    isLoading: boolean;
    isListening: boolean;
    isTranscribing?: boolean;
    serverStatus: ServerStatus;
    serverMessage: string;
    pendingPreview: ExtractedTaskPreview[];
    onSend: (overrideText?: string, forceMode?: 'chat' | 'extract_preview') => void;
    onToggleVoice: () => void;
    onSavePreview: () => void;
    onDismissPreview: () => void;
    onOpenReport: () => void;
    onClearChat: () => void;
    onSelectTask: (task: Task) => void;
    onOpenBoard: () => void;
  } = $props();

  function getAffectedTasks(ids?: string[]): Task[] {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    const idSet = new Set(ids);
    return tasks.filter((t) => t.id && idSet.has(t.id));
  }

  let messagesEl: HTMLDivElement | undefined = $state();
  let textareaEl: HTMLTextAreaElement | undefined = $state();
  let showPasteSuggestion = $derived(!pasteMode && (inputMessage.length > 140 || inputMessage.split('\n').length >= 3));

  export function focusComposer() {
    textareaEl?.focus();
  }

  function resizeComposer() {
    if (!textareaEl) return;
    textareaEl.style.height = 'auto';
    const maxHeight = 116; // ~5 baris (5 * 20px + 16px padding), lalu scroll internal
    const nextHeight = Math.min(textareaEl.scrollHeight, maxHeight);
    textareaEl.style.height = `${Math.max(36, nextHeight)}px`;
    textareaEl.style.overflowY = textareaEl.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }

  $effect(() => {
    inputMessage;
    pasteMode;
    tick().then(resizeComposer);
  });

  $effect(() => {
    chatHistory.length;
    pendingPreview.length;
    isLoading;
    tick().then(() => {
      if (messagesEl) {
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
    });
  });

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  }

  function handlePaste(e: ClipboardEvent) {
    const pasted = e.clipboardData?.getData('text') || '';
    if (pasted.length > 140 || pasted.split('\n').length >= 3) {
      pasteMode = true;
    }
  }

  let selectedCount = $derived(pendingPreview.filter((t) => t.selected !== false).length);
</script>

<section class="assistant-hub" data-tour="chat" aria-label="Workspace Asisten AI">
  <header class="hub-head">
    <div class="hub-identity">
      <div class="avatar-pill"><Icon name="sparkle" /></div>
      <div>
        <div class="hub-title-row">
          <h2>{assistantName}</h2>
          <span class="provider-badge">
            {aiProvider.toUpperCase()} {usingByok ? '· BYOK' : '· Hosted'}
          </span>
        </div>
        <div class="hub-status" title={serverMessage}>
          <span class="dot {serverStatus}"></span>
          <span>
            {serverStatus === 'online'
              ? 'Siap terima chat, voice, atau paste'
              : serverStatus === 'checking'
                ? 'Memeriksa koneksi AI...'
                : 'Server AI offline'}
          </span>
        </div>
      </div>
    </div>

    <div class="hub-head-actions">
      <button
        class="chip-btn"
        data-tour="report"
        onclick={onOpenReport}
        data-tooltip="Buat laporan cepat untuk atasan"
        data-tooltip-pos="bottom-end"
        aria-label="Laporan Atasan"
      >
        <Icon name="file-text" />
        <span>Laporan Atasan</span>
      </button>
      {#if chatHistory.length > 0}
        <button
          class="chip-btn ghost"
          onclick={onClearChat}
          data-tooltip="Bersihkan riwayat chat"
          data-tooltip-pos="bottom-end"
          aria-label="Bersihkan riwayat chat"
        >
          <Icon name="trash" />
        </button>
      {/if}
    </div>
  </header>

  <div class="quick-prompts">
    <button class="prompt-pill" onclick={() => onSend('Rekap tugas hari ini dan mana yang paling urgent?', 'chat')}>
      ⚡ Rekap hari ini
    </button>
    <button class="prompt-pill" onclick={() => onSend('Cek tugas yang lewat deadline atau jatuh tempo dalam 48 jam.', 'chat')}>
      ⏰ Deadline mepet
    </button>
    <button class="prompt-pill" onclick={() => onSend('Buatkan rekap progres minggu ini.', 'chat')}>
      📊 Rekap mingguan
    </button>
    <button
      class="prompt-pill"
      class:active={pasteMode}
      onclick={() => {
        pasteMode = !pasteMode;
        textareaEl?.focus();
      }}
    >
      <Icon name="paste" /> {pasteMode ? 'Mode Smart Paste: ON' : 'Paste WA / Email'}
    </button>
  </div>

  <div class="chat-feed" bind:this={messagesEl}>
    {#if chatHistory.length === 0 && pendingPreview.length === 0}
      <div class="welcome-empty">
        <p class="welcome-title">Halo! Apa yang perlu saya bantu bereskan hari ini?</p>
        <p class="welcome-sub">
          Tempel chat WA/email, ketik perintah santai, atau tekan mikrofon. Tugas yang kamu catat akan langsung muncul di panel kanan &amp; Board.
        </p>
        <div class="starter-prompts">
          <button
            type="button"
            class="starter-btn"
            onclick={() => onSend('Catat tugas: kirim laporan progres besok jam 15.00 WIB', 'chat')}
          >
            "Catat tugas: kirim laporan progres besok jam 15.00 WIB"
          </button>
          <button
            type="button"
            class="starter-btn"
            onclick={() => onSend('Bantu catat 2 tugas hari ini: revisi materi presentasi dan follow up klien', 'chat')}
          >
            "Catat 2 tugas hari ini: revisi materi &amp; follow up klien"
          </button>
          <button
            type="button"
            class="starter-btn accent"
            onclick={() => {
              pasteMode = true;
              textareaEl?.focus();
            }}
          >
            Coba Mode Smart Paste WA / Email
          </button>
        </div>
      </div>
    {/if}

    {#each chatHistory as msg, idx (msg.id ?? idx)}
      {@const linkedTasks = msg.role === 'assistant' ? getAffectedTasks(msg.affected_task_ids) : []}
      <div class="msg-row {msg.role}">
        <div class="msg-bubble">
          {#if msg.input_mode === 'paste'}
            <div class="msg-tag">Smart Paste</div>
          {:else if msg.input_mode === 'voice'}
            <div class="msg-tag">Voice</div>
          {/if}
          <div class="markdown-body">{@html renderMarkdown(msg.content)}</div>

          {#if msg.role === 'assistant' && (linkedTasks.length > 0 || msg.action_taken === 'create' || msg.action_taken === 'update')}
            <div class="task-confirm-strip">
              {#each linkedTasks as task (task.id)}
                <button
                  type="button"
                  class="task-confirm-chip"
                  onclick={() => onSelectTask(task)}
                >
                  <span class="chip-check" aria-hidden="true">✓</span>
                  <span class="chip-status">{task.status.toUpperCase()}</span>
                  <span class="chip-title">{task.title}</span>
                </button>
              {/each}
              <button type="button" class="task-board-link" onclick={onOpenBoard}>
                Lihat di Board →
              </button>
            </div>
          {/if}
        </div>
      </div>
    {/each}

    {#if pendingPreview.length > 0}
      <div class="preview-box">
        <div class="preview-head">
          <div>
            <strong>Preview Ekstraksi Tugas ({selectedCount}/{pendingPreview.length})</strong>
            <p>Periksa dan edit seperlunya sebelum disimpan ke daftar tugas Anda.</p>
          </div>
          <div class="preview-actions">
            <button class="pill-btn outline" onclick={onDismissPreview}>Batal</button>
            <button class="pill-btn" onclick={onSavePreview} disabled={selectedCount === 0}>
              <Icon name="check" /> Simpan ({selectedCount})
            </button>
          </div>
        </div>

        <div class="preview-list">
          {#each pendingPreview as item, i}
            <div class="preview-card" class:unchecked={item.selected === false}>
              <div class="preview-card-top">
                <input
                  type="checkbox"
                  checked={item.selected !== false}
                  onchange={(e) => (item.selected = (e.currentTarget as HTMLInputElement).checked)}
                />
                <input
                  class="preview-title-input"
                  type="text"
                  bind:value={item.title}
                  placeholder="Judul tugas"
                />
                <select class="preview-select" bind:value={item.priority}>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div class="preview-meta-grid">
                <input
                  type="text"
                  bind:value={item.project_or_client}
                  placeholder="Proyek / Klien (opsional)"
                />
                <input
                  type="text"
                  bind:value={item.requester}
                  placeholder="Dari / Pengirim (opsional)"
                />
                <input
                  type="datetime-local"
                  value={toTzDateTimeInput(item.due_date)}
                  onchange={(e) => {
                    const v = (e.currentTarget as HTMLInputElement).value;
                    item.due_date = fromTzDateTimeInput(v);
                  }}
                  title="Deadline (WIB)"
                />
              </div>
              {#if item.tags && item.tags.length > 0}
                <div class="preview-tags">
                  {#each item.tags as tag}
                    <span>#{tag}</span>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}

    {#if isLoading}
      <div class="msg-row assistant">
        <div class="msg-bubble typing">
          <span></span><span></span><span></span>
        </div>
      </div>
    {/if}
  </div>

  <footer class="composer-wrap">
    {#if showPasteSuggestion}
      <div class="paste-banner">
        <span>Terdeteksi teks panjang — ekstrak otomatis jadi daftar tugas?</span>
        <button class="banner-btn" onclick={() => onSend(undefined, 'extract_preview')}>
          Ekstrak Preview
        </button>
      </div>
    {/if}

    <div class="composer-box" class:paste-active={pasteMode}>
      <button
        class="composer-icon-btn"
        class:listening={isListening}
        class:transcribing={isTranscribing}
        onclick={onToggleVoice}
        data-tooltip={isTranscribing
          ? 'Mentranskrip suara...'
          : isListening
            ? 'Hentikan rekaman'
            : 'Input suara (id-ID)'}
        data-tooltip-pos="top-start"
        aria-label="Input suara"
        disabled={isLoading || isTranscribing}
      >
        <Icon name="mic" />
      </button>

      <textarea
        bind:this={textareaEl}
        bind:value={inputMessage}
        oninput={resizeComposer}
        onkeydown={handleKeydown}
        onpaste={handlePaste}
        placeholder={pasteMode
          ? 'Tempel pesan WA / email di sini untuk diekstrak menjadi tugas...'
          : 'Ketik tugas, tanya deadline, atau tekan Ctrl/Cmd+K...'}
        disabled={isLoading}
        rows={1}
      ></textarea>

      <button
        class="send-btn"
        onclick={() => onSend()}
        disabled={isLoading || !inputMessage.trim()}
        data-tooltip={pasteMode ? 'Ekstrak Tugas' : 'Kirim Pesan'}
        data-tooltip-pos="top-end"
        aria-label={pasteMode ? 'Ekstrak Tugas' : 'Kirim Pesan'}
      >
        <Icon name={pasteMode ? 'paste' : 'send'} />
        <span class="send-label">{pasteMode ? 'Ekstrak' : 'Kirim'}</span>
      </button>
    </div>
  </footer>
</section>

<style>
  .assistant-hub {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    height: calc(100vh - 122px);
    height: calc(100dvh - 122px);
    min-height: 520px;
    overflow: hidden;
  }

  .hub-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 18px;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .hub-identity {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
  }

  .avatar-pill {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .avatar-pill :global(svg) { width: 18px; height: 18px; }

  .hub-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .hub-title-row h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
  }

  .provider-badge {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.03em;
    padding: 2px 7px;
    border-radius: 6px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text-soft);
  }

  .hub-status {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--text-faint);
    margin-top: 2px;
  }

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dot.online { background: var(--success); }
  .dot.offline { background: var(--danger); }
  .dot.checking { background: var(--warning); }

  .hub-head-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .chip-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 11px;
    border-radius: 9px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .chip-btn:hover { background: var(--surface-hover); }
  .chip-btn.ghost { color: var(--text-faint); padding: 7px 8px; }
  .chip-btn.ghost:hover { color: var(--danger); }
  .chip-btn :global(svg) { width: 14px; height: 14px; }

  .quick-prompts {
    display: flex;
    gap: 8px;
    padding: 10px 18px;
    border-bottom: 1px solid var(--border);
    overflow-x: auto;
    scrollbar-width: none;
    flex-shrink: 0;
  }
  .quick-prompts::-webkit-scrollbar { display: none; }

  .prompt-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    flex-shrink: 0;
    padding: 5px 11px;
    border-radius: 999px;
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }

  .prompt-pill:hover { background: var(--surface-hover); color: var(--text); }
  .prompt-pill.active {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }
  .prompt-pill :global(svg) { width: 13px; height: 13px; }

  .chat-feed {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .welcome-empty {
    margin: auto;
    text-align: center;
    max-width: 420px;
    padding: 20px;
  }

  .welcome-title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    margin: 0 0 8px;
    color: var(--text);
  }

  .welcome-sub {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--text-soft);
  }

  .msg-row { display: flex; }
  .msg-row.user { justify-content: flex-end; }
  .msg-row.assistant { justify-content: flex-start; }

  .msg-bubble {
    max-width: 84%;
    padding: 10px 14px;
    border-radius: 14px;
    font-size: 13.5px;
    line-height: 1.5;
  }

  .msg-row.user .msg-bubble {
    background: var(--accent);
    color: var(--accent-contrast);
    border-bottom-right-radius: 4px;
  }

  .msg-row.user .msg-bubble :global(a) {
    color: var(--accent-contrast);
  }

  .msg-row.assistant .msg-bubble {
    background: var(--surface-subtle);
    border: 1px solid var(--border);
    color: var(--text);
    border-bottom-left-radius: 4px;
  }

  .msg-tag {
    display: inline-block;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.2);
    margin-bottom: 5px;
  }

  .msg-bubble.typing {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 12px 16px;
  }

  .msg-bubble.typing span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--text-faint);
    animation: bounceDot 1.1s infinite ease-in-out;
  }
  .msg-bubble.typing span:nth-child(2) { animation-delay: 0.15s; }
  .msg-bubble.typing span:nth-child(3) { animation-delay: 0.3s; }

  @keyframes bounceDot {
    0%, 80%, 100% { transform: translateY(0); opacity: 0.45; }
    40% { transform: translateY(-4px); opacity: 1; }
  }

  /* Smart Paste Extraction Preview */
  .preview-box {
    background: var(--surface-subtle);
    border: 1px solid var(--accent);
    border-radius: 14px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .preview-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .preview-head strong { font-size: 13.5px; color: var(--text); }
  .preview-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-soft); }
  .preview-actions { display: flex; gap: 8px; }

  .preview-list { display: flex; flex-direction: column; gap: 8px; }

  .preview-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .preview-card.unchecked { opacity: 0.55; }

  .preview-card-top {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .preview-title-input {
    flex: 1;
    padding: 6px 9px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
    font-weight: 600;
  }

  .preview-select {
    height: 32px;
    padding: 0 28px 0 9px;
    border: 1px solid var(--border-strong);
    border-radius: 7px;
    background-color: var(--surface);
    background-image: var(--select-arrow);
    background-repeat: no-repeat;
    background-position: right 8px center;
    background-size: 13px;
    color: var(--text);
    font-size: 12px;
    font-weight: 600;
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
  }

  .preview-meta-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }

  .preview-meta-grid input {
    padding: 5px 8px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: var(--surface-subtle);
    color: var(--text);
    font-size: 11.5px;
    min-width: 0;
  }

  .preview-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  .preview-tags span {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  /* Composer */
  .composer-wrap {
    padding: 12px 16px;
    border-top: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }

  .paste-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    margin-bottom: 8px;
    border-radius: 10px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 12.5px;
    font-weight: 500;
  }

  .banner-btn {
    background: var(--accent);
    color: var(--accent-contrast);
    border: none;
    border-radius: 7px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }

  .composer-box {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 6px;
    border: 1px solid var(--border-strong);
    border-radius: 13px;
    background: var(--surface-subtle);
  }

  .composer-box.paste-active {
    border-color: var(--accent);
    background: var(--surface);
  }

  .composer-box textarea {
    flex: 1;
    border: none;
    background: transparent;
    color: var(--text);
    font-family: var(--font-body);
    font-size: 13.5px;
    line-height: 20px;
    resize: none;
    padding: 8px 4px;
    min-height: 36px;
    max-height: 116px;
    overflow-y: hidden;
  }

  .composer-box textarea:focus { outline: none; }
  .composer-box textarea::placeholder { color: var(--text-faint); }

  .composer-icon-btn {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  .composer-icon-btn :global(svg) { width: 17px; height: 17px; }
  .composer-icon-btn:hover:not(:disabled) { color: var(--text); border-color: var(--border-strong); }
  .composer-icon-btn.listening {
    background: var(--danger-soft);
    color: var(--danger);
    border-color: var(--danger);
  }
  .composer-icon-btn.transcribing {
    background: var(--warning-soft);
    color: var(--warning);
    border-color: var(--warning);
  }

  .send-btn {
    height: 36px;
    padding: 0 14px;
    border-radius: 9px;
    border: none;
    background: var(--accent);
    color: var(--accent-contrast);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    flex-shrink: 0;
  }

  .send-btn :global(svg) { width: 14px; height: 14px; }
  .send-btn:disabled { opacity: 0.45; cursor: not-allowed; }

  .starter-prompts {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 16px;
    width: 100%;
    max-width: 440px;
  }

  .starter-btn {
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 10px;
    padding: 9px 12px;
    font-family: var(--font-body);
    font-size: 12.5px;
    font-weight: 500;
    color: var(--text);
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease;
  }

  .starter-btn:hover {
    border-color: var(--accent);
    background: var(--surface-subtle);
  }

  .starter-btn.accent {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
    text-align: center;
  }

  .task-confirm-strip {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .task-confirm-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding: 4px 9px;
    border-radius: 8px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font-family: var(--font-body);
    font-size: 11.5px;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }

  .task-confirm-chip:hover {
    border-color: var(--accent);
  }

  .chip-check {
    color: var(--success);
    font-weight: 800;
  }

  .chip-status {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--accent-soft);
    color: var(--accent);
    flex-shrink: 0;
  }

  .chip-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }

  .task-board-link {
    background: transparent;
    border: none;
    padding: 4px 6px;
    font-family: var(--font-body);
    font-size: 11.5px;
    font-weight: 700;
    color: var(--accent);
    cursor: pointer;
  }

  .task-board-link:hover {
    text-decoration: underline;
  }

  @media (max-width: 960px) {
    .assistant-hub {
      height: 70vh;
      height: 70dvh;
      min-height: 400px;
      max-height: 680px;
    }

    .preview-meta-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 640px) {
    .hub-head { padding: 12px 14px; }
    .chip-btn span { display: none; }
    .send-label { display: none; }
    .chat-feed { padding: 12px 14px; }
    .msg-bubble { max-width: 90%; }
    .composer-wrap {
      flex-shrink: 0;
      padding: 10px 12px;
    }
  }
</style>
