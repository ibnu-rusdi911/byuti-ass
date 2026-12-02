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
