<script lang="ts">
  import Icon from './Icon.svelte';
  import type { TaskFormState } from '$lib/types';

  let {
    open = $bindable(),
    isEditing,
    formTask = $bindable(),
    onSave
  }: {
    open: boolean;
    isEditing: boolean;
    formTask: TaskFormState;
    onSave: () => void;
  } = $props();

  let tagDraft = $state('');

  let tagList = $derived(
    formTask.tags
      ? formTask.tags
          .split(',')
          .map((t) => t.trim().replace(/^#/, ''))
          .filter(Boolean)
      : []
  );

  function setTagList(next: string[]) {
    const unique: string[] = [];
    for (const item of next) {
      const clean = item.trim().replace(/^#/, '');
      if (clean && !unique.includes(clean)) unique.push(clean);
    }
    formTask.tags = unique.join(', ');
  }

  function commitTagDraft() {
    if (!tagDraft.trim()) return;
    const parts = tagDraft
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    setTagList([...tagList, ...parts]);
    tagDraft = '';
  }

  function removeTag(tagToRemove: string) {
    setTagList(tagList.filter((t) => t !== tagToRemove));
  }

  function handleTagKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTagDraft();
    } else if (e.key === 'Backspace' && !tagDraft && tagList.length > 0) {
      setTagList(tagList.slice(0, -1));
    }
  }

  function handleSubmit() {
    commitTagDraft();
    onSave();
  }

  function addLinkField() {
    formTask.links = [...formTask.links, { title: '', url: '' }];
  }

  function removeLinkField(index: number) {
    formTask.links = formTask.links.filter((_, i) => i !== index);
  }
</script>

{#if open}
  <div class="modal-overlay" onclick={() => (open = false)} role="presentation">
    <div
      class="modal-content"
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
        <h2>{isEditing ? 'Edit Tugas' : 'Tambah Tugas Baru'}</h2>
        <button
          class="close-btn"
          onclick={() => (open = false)}
          data-tooltip="Tutup (Esc)"
          data-tooltip-pos="left"
          aria-label="Tutup"
        ><Icon name="x" /></button>
      </div>
      <div class="modal-body form-grid">
        <label>
          Judul
          <input type="text" bind:value={formTask.title} required />
        </label>

        <div class="form-row">
          <label>
            Status
            <select bind:value={formTask.status}>
              <option value="todo">To Do</option>
              <option value="doing">Doing</option>
              <option value="pending">Pending</option>
              <option value="done">Done</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label>
            Prioritas
            <select bind:value={formTask.priority}>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
        </div>

        <div class="form-row">
          <label>
            Proyek / Klien (Opsional)
            <input type="text" bind:value={formTask.project_or_client} placeholder="Misal: Klien A, Website" />
          </label>
          <label>
            Dari / Pengirim (Opsional)
            <input type="text" bind:value={formTask.requester} placeholder="Misal: Pak Budi, HRD" />
          </label>
        </div>

        <div class="form-row">
          <label>
            Mulai
            <input type="datetime-local" bind:value={formTask.start_date} />
          </label>
          <label>
            Deadline
            <input type="datetime-local" bind:value={formTask.due_date} />
          </label>
        </div>

        <div class="tags-field">
          <span class="field-label">Tags</span>
          <div class="tags-editor">
            {#each tagList as tag}
              <span class="tag-chip">
                #{tag}
                <button
                  type="button"
                  onclick={() => removeTag(tag)}
                  data-tooltip="Hapus tag"
                  data-tooltip-pos="top"
                  aria-label={`Hapus tag ${tag}`}
                >
                  <Icon name="x" />
                </button>
              </span>
            {/each}
            <input
              class="tag-inline-input"
              type="text"
              bind:value={tagDraft}
              onkeydown={handleTagKeydown}
              onblur={commitTagDraft}
              placeholder={tagList.length === 0 ? 'Ketik tag lalu Enter (mis: kantor, rapat)' : 'Tambah tag...'}
            />
          </div>
        </div>

        <div class="dynamic-links-container">
          <span class="field-label">Link Eksternal</span>
          {#each formTask.links as link, i}
            <div class="link-row">
              <input type="text" bind:value={link.title} placeholder="Nama (Misal: Zoom)" class="link-title-input" />
              <input type="url" bind:value={link.url} placeholder="https://..." class="link-url-input" />
              <button
                class="remove-link-btn"
                onclick={() => removeLinkField(i)}
                data-tooltip="Hapus link"
                data-tooltip-pos="left"
                aria-label="Hapus link"
              >
                <Icon name="x" />
              </button>
            </div>
          {/each}
          <button class="add-link-btn" onclick={addLinkField}>+ Tambah Link</button>
        </div>

        <label>
          Deskripsi (mendukung Markdown)
          <textarea bind:value={formTask.notes} rows="4"></textarea>
        </label>

        <button class="pill-btn full" onclick={handleSubmit}>Simpan Tugas</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .tags-field { display: flex; flex-direction: column; gap: 6px; }

  .tags-editor {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 5px 10px;
    border: 1px solid var(--border-strong);
    border-radius: 10px;
    background: var(--surface);
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .tags-editor:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .tag-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
  }

  .tag-chip button {
    border: none;
    background: transparent;
    color: var(--accent);
    padding: 0;
    width: 14px;
    height: 14px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    opacity: 0.75;
  }

  .tag-chip button:hover { opacity: 1; }
  .tag-chip button :global(svg) { width: 11px; height: 11px; }

  .form-grid .tag-inline-input {
    flex: 1;
    min-width: 140px;
    height: 28px !important;
    padding: 0 2px !important;
    border: none !important;
    border-radius: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
  }

  .dynamic-links-container { display: flex; flex-direction: column; gap: 8px; margin-bottom: 2px; }
  .field-label { font-size: 12px; font-weight: 600; color: var(--text-soft); }
  .link-row { display: grid; grid-template-columns: 1fr 1.6fr 40px; gap: 8px; align-items: center; }

  .remove-link-btn {
    background: var(--danger-soft);
    border: 1px solid var(--danger);
    color: var(--danger);
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .remove-link-btn :global(svg) { width: 14px; height: 14px; }

  .add-link-btn {
    background: transparent;
    border: 1px dashed var(--border-strong);
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 600;
    padding: 9px;
    border-radius: 10px;
    cursor: pointer;
    width: 100%;
  }
  .add-link-btn:hover { background: var(--surface-subtle); color: var(--text); }

  @media (max-width: 540px) {
    .link-row { grid-template-columns: 1fr 40px; }
    .link-title-input { grid-column: 1 / -1; }
  }
</style>
