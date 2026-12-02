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
      onkeydown={(e) => { if (e.key === 'Escape') open = false; e.stopPropagation(); }}
      role="dialog"
      aria-modal="true"
      tabindex="-1"
    >
      <div class="modal-header">
        <h2>{isEditing ? 'Edit Tugas' : 'Tambah Tugas Baru'}</h2>
        <button class="close-btn" onclick={() => (open = false)}><Icon name="x" /></button>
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
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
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

        <label>
          Tags (pisahkan dengan koma)
          <input type="text" bind:value={formTask.tags} placeholder="kantor, rapat, penting" />
        </label>

        <div class="dynamic-links-container">
          <span class="field-label">Link Eksternal</span>
          {#each formTask.links as link, i}
            <div class="link-row">
              <input type="text" bind:value={link.title} placeholder="Nama (Misal: Zoom)" class="link-title-input" />
              <input type="url" bind:value={link.url} placeholder="https://..." class="link-url-input" />
              <button class="remove-link-btn" onclick={() => removeLinkField(i)} title="Hapus Link">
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

        <button class="pill-btn full" onclick={onSave}>Simpan Tugas</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .dynamic-links-container { display: flex; flex-direction: column; gap: 8px; margin-bottom: 4px; }
  .field-label { font-size: 12.5px; font-weight: 600; color: var(--text-soft); margin-bottom: 2px; }
  .link-row { display: flex; gap: 8px; align-items: center; }
  .link-title-input { flex: 1; min-width: 100px; }
  .link-url-input { flex: 2; }

  .remove-link-btn {
    background: rgba(201, 80, 63, 0.15);
    border: 1px solid rgba(201, 80, 63, 0.3);
    color: var(--coral);
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.2s;
  }
  .remove-link-btn:hover { background: rgba(201, 80, 63, 0.3); }
  .remove-link-btn :global(svg) { width: 14px; height: 14px; }

  .add-link-btn {
    background: transparent;
    border: 1px dashed rgba(255, 255, 255, 0.25);
    color: var(--text-soft);
    font-size: 12px;
    font-weight: 600;
    padding: 8px;
    border-radius: 10px;
    cursor: pointer;
    transition: all 0.2s;
    width: 100%;
    margin-top: 2px;
  }
  .add-link-btn:hover {
    background: rgba(255, 255, 255, 0.05);
    color: var(--text);
    border-color: var(--text-faint);
  }
</style>
