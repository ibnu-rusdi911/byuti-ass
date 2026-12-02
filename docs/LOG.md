# Project Log — `byuti-ass` (AI Personal Assistant / Kanban)

Log ini mencatat kondisi awal proyek, daftar temuan teknis, rencana perapihan, serta riwayat setiap perubahan yang dilakukan.

---

## 1. Gambaran Umum Proyek
Aplikasi manajemen tugas Kanban pribadi dengan asisten AI (Gemini) dan penyimpanan Supabase:
- **Frontend (`frontend/`, port `5173`)**: SvelteKit 2 + Svelte 5 (Runes Mode, Vite 8) + `marked` + `@supabase/supabase-js`. Menyediakan board Kanban (`todo`, `doing`, `done`), panel `pending` & `archived`, modal detail + `task_logs`, form manual, export CSV, notifikasi briefing pagi/sore, voice input (`SpeechRecognition`), dan chat dock AI.
- **Backend (`backend/`, port `8787`)**: Hono di Cloudflare Workers (`wrangler`) + `@supabase/supabase-js`. Menyediakan `POST /api/chat` (integrasi Gemini REST API + CRUD `tasks`) dan `GET /api/ping`.
- **Orchestration**: `docker-compose.yml` menjalankan service `asisten_frontend` dan `asisten_backend`.

---

## 2. Kondisi Awal Saat Analisa (2026-12-02)
Proyek ditemukan dalam kondisi mangkrak di tengah transisi menuju sistem multi-route + autentikasi:
1. **Route setengah jadi & file duplikat**:
   - `frontend/src/routes/(auth)/login/+page.svelte` masih kosong (0 byte).
   - `frontend/src/routes/(app)/dashboard/+page.svelte` berisi salinan versi lama dari `frontend/src/routes/+page.svelte`.
   - File eksperimen lama menumpuk di `frontend/src/routes/`: `+page.svelte.default`, `+page.svelte.glass-style`, `+page.svelte.studio-ops`.
   - Tidak ada repository Git di root proyek.
2. **Konfigurasi Environment & Docker**:
   - `frontend/src/lib/server/supabase.ts` mewajibkan `SUPABASE_URL` dan `SUPABASE_KEY` (`$env/dynamic/private`), namun `frontend/.env` hanya memiliki `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, dan `HONO_API_URL`.
   - `frontend/src/routes/api/chat/+server.ts` dan `ping/+server.ts` menggunakan `$env/static/private` untuk `HONO_API_URL`.
   - `docker-compose.yml` menaruh URL & key Supabase secara langsung dan mem-bind-mount `node_modules` Linux container ke host macOS (menyebabkan binary native seperti `@rolldown/binding-darwin-arm64` hilang saat dijalankan di host).
3. **Backend (`backend/src/index.ts`)**:
   - Belum ada `typescript` & `@cloudflare/workers-types` di `backend/package.json`; pengecekan `tsc --noEmit` menghasilkan 6 error (`fetch`, `console`, index signature `updatePayload`, dan `error: unknown`).
   - Query update/delete hanya mencocokkan `.ilike('title', '%...%')` tanpa `id` task.
   - Schema JSON di `systemInstruction` belum mencantumkan `"delete"` meskipun handler mendukung `action === 'delete'`, serta terdapat inkonsistensi format waktu (`+07:00` vs `YYYY-MM-DDTHH:mm:ssZ`).
   - Masih terdapat sisa template Wrangler (`backend/public/index.html` dan konfigurasi `assets` di `backend/wrangler.jsonc`).
4. **Frontend (`frontend/src/routes/+page.svelte`)**:
   - File monolitik ~1.936 baris yang sulit dirawat.
   - Terdapat 3 blok `onMount` terpisah yang masing-masing memanggil `fetchTasks()` (3x request saat load awal).
   - Ketidaksesuaian nama field `start_date` (saat simpan/CSV/backend) vs `start_time` (saat render kartu tugas & modal detail).
   - `task_context` ke AI belum menyertakan `id` task.
   - Referensi `/favicon.png` di `<svelte:head>` tidak ada di `frontend/static/` (hanya ada `favicon.svg`).

---

## 3. Rencana Perapihan (5 Tahap)
- **Tahap 1**: Dokumentasi awal (`docs/LOG.md`), root `.gitignore`, dan inisialisasi Git (`git init`).
- **Tahap 2**: Pembersihan file duplikat, route mangkrak `(app)/dashboard` & `(auth)/login`, dan boilerplate Wrangler.
- **Tahap 3**: Penyelarasan `.env` / `.env.example`, `$env/dynamic/private`, pembersihan `docker-compose.yml`, serta pengecekan koneksi Gemini & Supabase.
- **Tahap 4**: Perbaikan TypeScript & bug di `backend/` (`tsconfig`, types, prompt schema, update/delete berbasis `id`).
- **Tahap 5**: Pemecahan `+page.svelte` menjadi komponen modular di `frontend/src/lib/components/`, perbaikan bug frontend (`onMount`, `start_date`, `favicon`), dan verifikasi type-check/build.

---

## 4. Changelog Eksekusi

### [Tahap 1] — 2026-12-02 — Dokumentasi Awal & Baseline Git
- Membuat folder `docs/` dan file `docs/LOG.md`.
- Membuat `.gitignore` di root proyek agar file sensitif (`.env`, `.dev.vars`) dan direktori build/cache (`.wrangler`, `.svelte-kit`, `node_modules`) tidak ikut terlacak Git.
- Menjalankan `git init` di root proyek sebagai baseline sebelum pembersihan file.
