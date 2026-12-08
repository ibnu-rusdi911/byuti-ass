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

### [Tahap 2] — 2026-12-02 — Pembersihan File Duplikat & Boilerplate
- Menghapus file eksperimen usang di `frontend/src/routes/`: `+page.svelte.default`, `+page.svelte.glass-style`, dan `+page.svelte.studio-ops`.
- Menghapus route setengah jadi `frontend/src/routes/(app)/dashboard/+page.svelte` (duplikat versi lama) dan `frontend/src/routes/(auth)/login/+page.svelte` (kosong).
- Menghapus template bawaan Cloudflare `backend/public/index.html` serta konfigurasi `assets` pada `backend/wrangler.jsonc`.

### [Tahap 3] — 2026-12-02 — Perapihan Environment, Docker & Uji Koneksi Layanan
- **Hasil Ping Layanan Eksternal**:
  - **Gemini AI (`gemini-3.5-flash-lite`)**: **ONLINE** (`HTTP 200`, merespons `'OK'`). API key masih aktif.
  - **Supabase (`tasks` REST endpoint)**: **UNREACHABLE** (`URLError: nodename nor servname provided, or not known`). Hostname project Supabase sudah tidak aktif/terhapus; pengujian DB live dilewati agar user dapat memperbarui URL & key secara manual di `.env` dan `.dev.vars`.
- Menambahkan fallback `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` di `frontend/src/lib/server/supabase.ts` dan menambahkan `SUPABASE_URL` / `SUPABASE_KEY` ke `frontend/.env`.
- Mengubah `frontend/src/routes/api/chat/+server.ts` dan `frontend/src/routes/api/ping/+server.ts` dari `$env/static/private` ke `$env/dynamic/private` agar `HONO_API_URL` dapat dioverride saat runtime Docker.
- Memperbarui `docker-compose.yml`: menghapus hardcoded Supabase credentials, menggunakan `env_file: ./frontend/.env`, serta menambahkan named volumes `frontend_node_modules` & `backend_node_modules` agar binary native container Linux tidak bentrok dengan host macOS.
- Menambahkan template `frontend/.env.example` dan `backend/.dev.vars.example`.

### [Tahap 4] — 2026-12-02 — Perbaikan TypeScript & Bug Backend
- Memperbarui `backend/tsconfig.json`: menambahkan `"DOM"` ke `lib` dan `"include": ["src/**/*.ts"]` agar API runtime Workers (`fetch`, `console`) dikenali TypeScript.
- Memperbaiki `backend/src/index.ts`:
  - Menambahkan interface `ChatRequestBody`, `AiTaskInput`, `AiDecision`, dan `GeminiResponse` serta helper `getErrorMessage(error: unknown)`.
  - Menghilangkan seluruh 6 error TypeScript (`tsc --noEmit -p backend/tsconfig.json` lulus dengan exit code `0`).
  - Memperbaiki query update/delete agar memprioritaskan `id` task (dengan fallback `.ilike('title', ...)` jika `id` kosong) dan mengabaikan `id` saat `create`.
  - Menyelaraskan prompt Gemini: menambahkan `"delete"` ke pilihan `action`, meminta `id` dari konteks untuk update/delete, dan menyeragamkan format ISO 8601 `+07:00`.

### [Tahap 5] — 2026-12-02 — Refactor Komponen Frontend, Bugfix & Verifikasi
- Memecah file monolitik `frontend/src/routes/+page.svelte` (~1.936 baris) menjadi struktur modular:
  - `frontend/src/lib/types.ts`: Definisi interface (`Task`, `TaskFormState`, `TaskLog`, `ChatMessage`, `NotificationItem`, `UserSettings`, `ToastMsg`, `ConfirmState`, `ServerStatus`).
  - `frontend/src/lib/utils/markdown.ts`: Helper `renderMarkdown()` sinkron menggunakan `marked.parse(..., { async: false })`.
  - `frontend/src/app.css`: Global CSS variables, gradient latar, shared modal/drawer/button/form styles (diimport via `frontend/src/routes/+layout.svelte`).
  - `frontend/src/lib/components/`: `Icon.svelte`, `TaskCard.svelte`, `ChatDock.svelte`, `TaskDetailModal.svelte`, `TaskFormModal.svelte`, `StorageDrawer.svelte`, `NotificationsDrawer.svelte`, `SettingsModal.svelte`, `ConfirmToast.svelte`.
- Perbaikan bug di `frontend/src/routes/+page.svelte`:
  - Menyatukan 3 blok `onMount` menjadi 1 agar `GET /api/tasks` tidak dipanggil 3 kali saat awal buka.
  - Menyertakan `id` task dalam `buildTaskContext()` untuk AI chat dan auto-briefing.
  - Menyeragamkan pembacaan tanggal mulai (`task.start_date || task.start_time`) di `TaskCard.svelte`, `TaskDetailModal.svelte`, form edit, dan export CSV.
  - Menghapus referensi `/favicon.png` yang tidak ada dan menyisakan `/favicon.svg`.
- **Hasil Verifikasi**:
  - `svelte/compiler` (strict `runes: true`) pada seluruh 11 file `.svelte`: **0 error, 0 warning**.
  - `tsc --noEmit -p frontend/tsconfig.json`: **lulus (exit code 0)**.
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code 0)**.
  - Catatan: `npm run check` (`svelte-kit sync`) di host macOS masih terhalang karena `frontend/node_modules` saat ini berisi binary native Linux container (`@rolldown/binding-linux-arm64-gnu`), dan Docker daemon belum aktif saat verifikasi. Saat Docker dijalankan (`docker compose up`), named volume baru akan otomatis memisahkan `node_modules` container dari host.

### [Update Runtime & Target Deploy] — 2026-12-02 — Node.js `v26.13.1` LTS & Target Cloudflare
- **Upgrade Node.js Docker (`docker-compose.yml`)**:
  - Mengubah base image `frontend` dan `backend` dari `node:22-slim` ke **`node:26.13.1-slim`** (Node.js 26 Active LTS *"Lithium"* yang memuat security patch advisory November 11, 2026: `CVE-2026-123863`, `CVE-2026-123864`, `CVE-2026-126051`, serta patch Oktober 2026 untuk Brotli/DNS/TLS).
  - Menambahkan `.nvmrc` (`26.13.1`) di root dan `"engines": { "node": ">=26.13.1" }` pada `frontend/package.json` serta `backend/package.json`.
- **Target Deploy Cloudflare (`frontend/`)**:
  - Mengganti `@sveltejs/adapter-auto` dengan `@sveltejs/adapter-cloudflare` (`^7.2.10`, versi v7 terbaru yang kompatibel dengan `@sveltejs/kit ^2.63.0`) di `frontend/package.json` dan `frontend/vite.config.ts`.
  - Menambahkan `wrangler` (`^4.124.0`), script `preview:cf`, dan script `deploy` di `frontend/package.json`.
  - Membuat `frontend/wrangler.jsonc` (`main: ".svelte-kit/cloudflare/_worker.js"`, `assets.directory: ".svelte-kit/cloudflare"`, `compatibility_flags: ["nodejs_compat"]`).

### [Perbaikan Docker & Uji Jalan] — 2026-12-02 — Fix `ca-certificates` Miniflare Frontend & Test Live
- **Penyebab Error `No CA certificates were loaded from the system`**:
  - Setelah `frontend/` beralih ke `@sveltejs/adapter-cloudflare`, `vite dev` menjalankan runtime Cloudflare `workerd`/Miniflare di dalam container `asisten_frontend`. Base image `node:26.13.1-slim` belum menyertakan `ca-certificates` (baru terpasang di service `backend`).
- **Perbaikan di `docker-compose.yml`**:
  - Menambahkan `apt-get update && apt-get install -y --no-install-recommends ca-certificates` pada `command` service `frontend` (serta mempertahankan perubahan port host `"5174:5173"`).
- **Hasil Uji Live di Container (`asisten_frontend` & `asisten_backend`)**:
  - `GET http://localhost:5174/`: **HTTP 200** (Miniflare/`workerd` berjalan bersih tanpa error TLS).
  - `GET http://localhost:5174/api/ping`: **HTTP 200** — `{"status":"online","message":"Hono dan Gemini AI berhasil terhubung dengan sempurna!","ai_test_response":"OK"}`.
  - `docker exec asisten_frontend npm run check` (`svelte-kit sync && svelte-check`): **0 errors, 0 warnings**.

### [Analisa Dokumen Acuan & Business Process Review] — 2026-12-02
- **Pemeriksaan `docs/00-project-rules.md` s/d `docs/20-implementation-roadmap.md`**:
  - **Temuan Kritis**: Seluruh 21 file blueprint baru (`00`–`20`, bertanggal `Jul 6`) mendefinisikan sistem **"AI Engineering Team"** (framework Python multi-agent SDLC berisi `Orchestrator` + 9 agent: Planner, Architect, Backend, Frontend, QA, Debug, Security, DevOps, Reporter dengan struktur `src/orchestrator/`, `requirements.txt`, dll.).
  - Dokumen tersebut **tidak cocok langsung** dengan produk `byuti-ass` (SvelteKit + Hono/Cloudflare Workers + Supabase untuk **Personal Daily Task Assistant**). Jika `00-project-rules.md` diterapkan literal, pengembangan akan menyimpang dari tujuan bisnis aplikasi.
  - Bagian yang relevan untuk dipertahankan hanya prinsip umum rekayasa (standar modularitas di `17-coding-standard.md`, standar pengujian di `18-testing-standard.md`, manajemen secret/env di `19-configuration-standard.md`). Disarankan memindahkan `00`–`20` ke folder arsip/template atau menggantinya dengan blueprint khusus `byuti-ass`.
- **Gap Proses Bisnis Terhadap Target Produk (`byuti-ass`)**:
  1. **Hirarki UX terbalik**: Kanban mendominasi layar, sementara asisten chat/briefing/laporan (core value produk) berada di dock bawah dan drawer samping.
  2. **Alur "Paste WA/Email -> Terjemahkan Tugas" belum matang**: Belum ada ekstraksi multi-task + sumber (`requester`, `project_or_client`, `raw_source_text`), dan belum ada tahap preview/konfirmasi sebelum AI langsung menulis ke database.
  3. **Reminder & Briefing masih client-only (`localStorage` + `setInterval`)**: Tidak berjalan saat tab tertutup dan tidak sinkron lintas perangkat. Perlu dipindah ke database + scheduler backend (Cloudflare Cron Triggers).
  4. **Memori chat bersifat sementara**: `chatHistory` hilang saat refresh; perlu tabel `chat_messages` per user.
  5. **Laporan & Rekap belum terstruktur**: Pengiriman seluruh `tasks` mentah ke prompt rawan membengkak; butuh filter periode/deadline mendesak/overdue di backend serta generator laporan siap copy (gaya WA/Email untuk atasan/klien).
  6. **Kompatibilitas Voice Input**: Web `SpeechRecognition` terbatas di browser tertentu (iOS Safari/Firefox); perlu fallback rekaman audio ke Gemini multimodal.
- **Usulan Skema Database Supabase Baru (Siap Google Auth + RLS)**:
  - `profiles` (pengaturan user, panggilan, nama asisten, jadwal briefing, timezone).
  - `tasks` (ditambah `user_id`, `project_or_client`, `requester`, `source_type`, `raw_source_text`, `completed_at`, `last_reminded_at`).
  - `task_logs` (ditambah `user_id`, `changed_by`, `note`).
  - `chat_messages` (riwayat percakapan & jejak task yang terpengaruh).
  - `briefings` / `notifications` (rekap harian, mingguan, alert deadline, arsip laporan).

### [Penataan Blueprint] — 2026-12-02 — Arsipkan Blueprint AI Engineering Team & Buat `docs/BLUEPRINT.md`
- Memindahkan 21 dokumen blueprint lama (`00-project-rules.md` s/d `20-implementation-roadmap.md`) ke `docs/_reference-blueprint/` agar tidak bentrok dengan arah proyek `byuti-ass`.
- Membuat `docs/BLUEPRINT.md` sebagai acuan resmi proyek `byuti-ass` (visi Personal Chief of Staff, UX Assistant-First, arsitektur Cloudflare + SvelteKit + Hono + Supabase, strategi BYOK & custom personality, serta rancangan skema database baru).

### [Kesepakatan Arsitektur UX & AI Provider] — 2026-12-02
- Disepakati pemisahan penyimpanan: preferensi asisten, jadwal briefing, dan `custom_personality_prompt` disimpan di Supabase (`profiles`), sedangkan API key BYOK disimpan di browser (`localStorage`) disertai wajib sanitasi XSS pada Markdown.
- Disepakati dukungan opsi `ai_provider` populer (`gemini`, `openai`, `claude`) di skema & arsitektur backend, dengan fokus implementasi/testing awal pada `gemini`.
- Disepakati perombakan UI menuju konsep **Assistant-First** meninggalkan glassmorphism berat demi performa cepat (*skeleton loading*, ringan di mobile & desktop).

### [Poin 2 — Skema Database Supabase] — 2026-12-02
- Membuat `supabase/schema.sql` untuk inisialisasi database Supabase baru dari nol (siap dijalankan di SQL Editor):
  - Tabel `profiles` (`1:1` dengan `auth.users`), mencakup pengaturan nama asisten, panggilan user, timezone, jadwal briefing pagi/sore/mingguan, `custom_personality_prompt`, `ai_provider` (`gemini` | `openai` | `claude`), `preferred_model`, `plan_tier`, dan `ui_theme`.
  - Tabel `tasks` dengan `user_id`, konteks klien/atasan (`project_or_client`, `requester`), `source_type`, `raw_source_text`, `completed_at`, `last_reminded_at`, dan index performa.
  - Tabel `task_logs`, `chat_messages`, dan `briefings`.
  - Trigger otomatis: `handle_new_user()` (auto-create profile saat Google OAuth), `set_updated_at()`, `handle_task_lifecycle()` (auto-isi `start_date`/`completed_at`), dan `handle_task_status_log()` (auto-rekam `task_logs`).
  - Kebijakan **Row Level Security (RLS)** di seluruh 5 tabel berbasis `auth.uid()`.

### [Poin 3 — Google Auth, Multi-Provider AI & UI Assistant-First] — 2026-12-02
- **Schema Update (`supabase/schema.sql`)**:
  - Menambahkan `GRANT` eksplisit untuk role `authenticated` pada seluruh 5 tabel (`profiles`, `tasks`, `task_logs`, `chat_messages`, `briefings`) sebagai pengaman tambahan di atas RLS.
- **Autentikasi Google & Session SSR (`frontend/`)**:
  - Menambahkan `@supabase/ssr` (`^0.12.7`) dan `dompurify` (`^3.5.1` + `@types/dompurify`).
  - Mengimplementasikan `src/hooks.server.ts` (`createServerClient`, `safeGetSession()`, proteksi route & API), `src/routes/login/` (halaman login Google OAuth), `src/routes/auth/callback/+server.ts`, `src/routes/auth/logout/+server.ts`, `src/routes/+layout.server.ts`, dan `src/routes/+page.server.ts`.
  - Memperbarui seluruh BFF API routes (`/api/tasks`, `/api/logs`, `/api/profile`, `/api/messages`, `/api/briefings`, `/api/chat`) agar memakai `locals.supabase` berbasiskan sesi user (RLS aktif end-to-end) serta meneruskan token & header opsional `x-byok-api-key` ke Worker.
- **Upgrade Backend Worker (`backend/`)**:
  - Memecah `backend/src/` menjadi `types.ts`, `ai.ts`, `prompts.ts`, dan `index.ts`.
  - Menambahkan adapter multi-provider BYOK (`gemini` aktif default/hosted fallback, plus `openai` dan `claude`), pengiriman key Gemini lewat header `x-goog-api-key`, isolasi `custom_personality_prompt`, serta 4 mode kerja: `chat`, `extract_preview` (Smart Paste WA/Email tanpa langsung menulis ke DB), `briefing` (pagi/sore/mingguan tersimpan di `briefings`), dan `report` (laporan atasan/klien format WhatsApp & Email).
- **Perombakan UI "Tactile Crisp Productivity" (`Assistant-First, Board-Second`)**:
  - Mengganti efek blur berat dengan solid layered surfaces bertema **Warm Paper Light** (default) & **Deep Slate Dark** toggle di `src/app.css`.
  - Memperkuat sanitasi Markdown anti-XSS di `src/lib/utils/markdown.ts` (`marked` HTML escape + `DOMPurify`).
  - Menambahkan `SkeletonWorkspace.svelte`, `AssistantHub.svelte` (riwayat chat persisten, Smart Paste auto-detect + kartu preview yang bisa diedit sebelum simpan, voice, shortcut `Cmd/Ctrl+K`), `UrgencyRadar.svelte` (Overdue, Due Soon ≤ 48 jam, Fokus Hari Ini + 1-klik selesai dengan **Toast Undo**), `ReportGeneratorModal.svelte` (WA/Email copy-ready), `BoardView.svelte`, serta memperbarui `SettingsModal.svelte` (Custom Personality Prompt + BYOK key per provider di `localStorage`).
- **Hasil Verifikasi Akhir**:
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (✔ done)**.
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - Smoke test HTTP (`http://localhost:5174`): `GET /` unauthenticated → `303` ke `/login`, `GET /login` → `200`, `GET /api/tasks` unauthenticated → `401`, `GET /api/ping` → `200` (`status: online`, `ai_test_response: OK`).

### [Fix Timezone WIB / GMT+7] — 2026-12-02
- **Penyebab Tanggal Bergeser 7 Jam**:
  - Container Docker sebelumnya berjalan di `UTC` (`12:36 UTC` alih-alih `19:36 WIB`).
  - Prompt AI di `backend/src/prompts.ts` sebelumnya hanya mengirim string tanggal lokal tanpa ISO anchor `+07:00` serta kalender eksplisit hari ini/besok/lusa.
  - Tanggal tanpa offset yang dihasilkan AI diperlakukan sebagai UTC, sementara UI (`AssistantHub.svelte` dan `+page.svelte`) memotong string ISO pakai `.slice(0, 16)` tanpa konversi ke zona waktu WIB.
- **Perbaikan**:
  - Menambahkan `TZ=Asia/Jakarta` pada `frontend` dan `backend` di `docker-compose.yml`.
  - Memperbarui `backend/src/prompts.ts` untuk menyuntikkan referensi ISO `Asia/Jakarta` (`+07:00`), tanggal eksplisit hari ini/besok/lusa, aturan larangan akhiran `Z`/UTC, serta fungsi `normalizeDateToTz()` yang dipanggil di `backend/src/index.ts`.
  - Menambahkan `frontend/src/lib/utils/datetime.ts` (`toTzDateTimeInput`, `fromTzDateTimeInput`, `formatDateTimeTz`) dan menerapkannya pada `AssistantHub.svelte` (input `datetime-local` pada Preview Card), `UrgencyRadar.svelte`, `TaskCard.svelte`, `TaskDetailModal.svelte`, dan `+page.svelte`.
- **Hasil Verifikasi**:
  - Kedua container berjalan di zona waktu `WIB` (`Wed Dec 2 19:46:10 WIB 2026`).
  - `svelte-check`: **0 errors, 0 warnings**; `tsc --noEmit -p backend/tsconfig.json`: **lulus**.

### [UI Polish — Simetri Form Modal, Select & Chat Composer WA-Style] — 2026-12-02
- **Simetri Pop-up Form & Custom `<select>` (`frontend/src/app.css`, `TaskFormModal.svelte`, `SettingsModal.svelte`, `ReportGeneratorModal.svelte`)**:
  - Mengubah `.form-row` dari Flexbox ke CSS Grid (`repeat(2, minmax(0, 1fr))` dan `.cols-3` `repeat(3, minmax(0, 1fr))`) serta menyamakan tinggi seluruh `input` dan `select` ke `40px` agar setiap baris form simetris dan tidak overflow.
  - Menambahkan custom styling `<select>` (`appearance: none`, SVG chevron mengikuti tema light/dark via `--select-arrow`, dan `color-scheme` per tema).
  - Menyelaraskan layout grid `.link-row` (`1fr 1.6fr 40px`) pada `TaskFormModal.svelte`.
- **Chat Composer Auto-Expand ala WhatsApp (`AssistantHub.svelte`)**:
  - Menambahkan auto-resize pada `textarea` di composer: otomatis membesar dari 1 baris (`36px`) hingga maksimal ~5 baris (`116px`), lalu menampilkan scroll internal apabila teks lebih panjang, dan kembali mengecil ke 1 baris setelah pesan dikirim.
- **Verifikasi**: `docker exec asisten_frontend npm run check` lulus dengan **0 errors, 0 warnings**.

### [UI Polish — Perapihan Section Tag] — 2026-12-02
- **Board Tag Filter (`BoardView.svelte`)**: Menjadikan toolbar Board 1 bar terstruktur dengan daftar `#tag` scrollable horizontal (fade mask di tepi kanan), filter `Klien/Proyek` `<select>` dengan custom chevron, dan tombol `Tambah Tugas` setinggi `36px`.
- **Interactive Tag Chips Editor (`TaskFormModal.svelte`)**: Mengganti input teks koma biasa menjadi editor pill tag interaktif (ketik lalu `Enter`/`,` untuk menambah `#chip`, klik `×` atau `Backspace` untuk hapus, dan otomatis tersimpan saat submit).
- **Detail & Preview Tags (`TaskDetailModal.svelte`, `AssistantHub.svelte`)**: Menampilkan pill `#tag` secara konsisten di modal detail tugas dan kartu preview Smart Paste.
- **Verifikasi**: `docker exec asisten_frontend npm run check` lulus (**0 errors, 0 warnings**).

### [UI Polish — Tooltip Tombol Ikon] — 2026-12-02
- Menambahkan sistem tooltip instan berbasis CSS (`[data-tooltip]` & `[data-tooltip-pos]`) di `frontend/src/app.css` yang otomatis menyesuaikan tema Light/Dark serta menonaktifkan hover tooltip di perangkat sentuh (`@media (hover: none)`).
- Menerapkan `data-tooltip` dan `aria-label` pada seluruh tombol ikon di `+page.svelte`, `AssistantHub.svelte`, `UrgencyRadar.svelte`, `TaskCard.svelte`, `TaskFormModal.svelte`, `TaskDetailModal.svelte`, `SettingsModal.svelte`, `ReportGeneratorModal.svelte`, `StorageDrawer.svelte`, dan `NotificationsDrawer.svelte`.
- **Verifikasi**: `docker exec asisten_frontend npm run check` lulus (**0 errors, 0 warnings**).

### [Fase A — Hardening, Test BYOK, Fallback Voice, Triase Radar & Unit Tests] — 2026-12-02
- **Test Koneksi API Key (`/api/test-ai` + `SettingsModal.svelte`)**:
  - Menambahkan endpoint `POST /api/test-ai` di `backend/src/index.ts` dan BFF proxy `frontend/src/routes/api/test-ai/+server.ts` (menggunakan helper bersama `frontend/src/lib/server/workerProxy.ts`).
  - Menambahkan tombol **Test Koneksi** di `SettingsModal.svelte` untuk menguji koneksi Gemini / OpenAI / Claude (BYOK maupun hosted fallback) secara langsung.
- **Fallback Voice Input untuk Semua Browser (`/api/transcribe` + `MediaRecorder`)**:
  - Menambahkan `transcribeAudioWithGemini()` di `backend/src/ai.ts` dan endpoint `POST /api/transcribe` di `backend/src/index.ts` serta BFF proxy `frontend/src/routes/api/transcribe/+server.ts`.
  - Di `frontend/src/routes/+page.svelte` & `AssistantHub.svelte`, apabila `SpeechRecognition` bawaan browser tidak tersedia (misal iOS Safari/Firefox), tombol mic otomatis merekam audio lewat `MediaRecorder` dan mengirimkannya ke `/api/transcribe`.
- **Aksi Cepat Triase Radar (`UrgencyRadar.svelte`)**:
  - Menambahkan tombol aksi cepat **`Doing`** (`onSetDoing`) dan **`Undur ke besok`** (`onPostponeTomorrow` di WIB dengan **Toast Undo**) di `UrgencyRadar.svelte`.
- **Automated Tests (`vitest`)**:
  - Memasang `vitest` (`^5.1.2`) di `frontend/` dan `backend/`, menambahkan `frontend/vitest.config.ts`, serta menulis 4 test suite (`backend/src/ai.test.ts`, `backend/src/prompts.test.ts`, `frontend/src/lib/utils/datetime.test.ts`, `frontend/src/lib/utils/markdown.test.ts`).
- **Hasil Verifikasi Akhir**:
  - `docker exec asisten_backend npm test`: **2 files, 10 tests passed**.
  - `docker exec asisten_frontend npm test`: **2 files, 5 tests passed**.
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - Smoke test HTTP (`http://localhost:5174`): `POST /api/test-ai` unauthenticated → `401`, `POST /api/transcribe` unauthenticated → `401`, `GET /api/ping` → `200`.

### [Public Website Essentials — Brand, Landing Page, Legal & SEO] — 2026-12-02
- **Branding & Favicon**:
  - Memperbarui `frontend/static/favicon.svg` & `frontend/src/lib/assets/favicon.svg` dengan ikon squircle Indigo (`#4F46E5`→`#312E81`) monogram `"B"` dan emblem sparkle Amber (`#FDE68A`→`#F59E0B`).
  - Menambahkan `frontend/src/lib/components/BrandLogo.svelte`, `PublicHeader.svelte`, dan `PublicFooter.svelte`.
  - Menambahkan ilustrasi editorial vektor asisten pribadi di `frontend/static/images/assistant-hero.svg` (menggunakan ilustrasi SVG khusus karena endpoint generator gambar AI sempat mengalami kapasitas server penuh / HTTP 503).
- **Landing Page & Routing Publik**:
  - Memisahkan workspace terautentikasi ke `frontend/src/lib/components/WorkspaceApp.svelte` dan membuat `frontend/src/lib/components/LandingPage.svelte` (copy promotable Bahasa Indonesia untuk pekerja mandiri & freelancer, perbandingan Kanban biasa vs Byuti, simulasi interaktif Smart Paste WA & Laporan Instan, 6 fitur unggulan, 3 langkah cara kerja, dan CTA Google OAuth).
  - Memperbarui `frontend/src/hooks.server.ts`, `frontend/src/routes/+page.server.ts`, dan `frontend/src/routes/+page.svelte` agar `/` menyajikan Landing Page saat belum login dan langsung memuat Workspace saat sudah login (endpoint `/api/*` selain `/api/ping` tetap terproteksi `401`).
  - Memperbarui `frontend/src/routes/login/+page.svelte` dengan `BrandLogo` serta tautan ke Beranda, `/terms`, dan `/privacy`.
- **Halaman Legal, FAQ & SEO**:
  - Membuat `frontend/src/routes/faq/+page.svelte` (lengkap dengan schema JSON-LD `FAQPage`), `frontend/src/routes/privacy/+page.svelte`, dan `frontend/src/routes/terms/+page.svelte`.
  - Menambahkan metadata Open Graph, Twitter Card, canonical URL, schema `SoftwareApplication` di `LandingPage.svelte`, memperbarui `frontend/static/robots.txt`, serta membuat `frontend/src/routes/sitemap.xml/+server.ts`.
- **Verifikasi**:
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **2 files, 5 tests passed**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.
  - Smoke test HTTP (`http://localhost:5174`): `/`, `/faq`, `/privacy`, `/terms`, `/sitemap.xml`, `/robots.txt`, `/images/assistant-hero.svg` → `200`; `/api/tasks` unauthenticated → `401`.

### [Landing Page UX Polish & Copy Tightening] — 2026-12-02
- **Perampingan Copy & Pengurangan Distraksi Visual (`frontend/src/lib/components/LandingPage.svelte`)**:
  - Memangkas copy pada hero, kartu perbandingan, kartu 6 fitur, 3 langkah cara kerja, dan CTA agar ringkas, mudah dipindai dalam 1–2 kalimat per kartu, serta menghilangkan pill badge/tag berulang pada tiap section/kartu dan kartu kutipan yang menumpuk di area ilustrasi hero.
- **Peningkatan Layout & Aksesibilitas Web Modern**:
  - Menerapkan aksesibilitas tab (`role="tablist"`, `role="tab"`, navigasi keyboard `ArrowLeft`/`ArrowRight`/`Home`/`End`, indikator `aria-selected="true"` dengan garis bawah tanpa pergeseran dimensi, serta `hidden="until-found"` dengan `onbeforematch` pada panel simulasi).
  - Mengubah grid kartu fitur dan langkah ke `auto-fit` dengan track baris seragam, properti logis CSS (`inline-size`, `padding-block`, `min-block-size: 100dvb`), dan `@container showcase` agar panel simulasi adaptif.
- **Verifikasi**:
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **2 files, 5 tests passed**.
  - `docker exec asisten_frontend npm run build`: **lulus (`✔ done`)**.

### [Login, Dashboard & Kanban Polish] — 2026-12-02
- **Login (`frontend/src/routes/login/+page.svelte`)**: Merampingkan heading, subjudul, dan highlight menjadi 3 poin singkat agar fokus pada CTA masuk Google.
- **Dashboard (`WorkspaceApp.svelte`, `AssistantHub.svelte`, `UrgencyRadar.svelte`)**: Menambahkan emblem `BrandLogo` di topbar workspace, menyederhanakan teks status dan empty state agar lebih ringkas, serta menyamakan tooltip `data-tooltip` pada tombol tambah tugas di Radar Prioritas.
- **Kanban (`BoardView.svelte`)**: Menghapus sub-teks ganda di header tiap kolom, menambahkan feedback visual `drag-over` saat menyeret kartu antar kolom, serta menerapkan `overscroll-behavior: contain` dan `scrollbar-gutter: stable` pada area gulir daftar tugas.
- **Verifikasi**: `npm run check` (**0 errors, 0 warnings**), `npm test` (**5 passed**), dan `npm run build` (`@sveltejs/adapter-cloudflare`, **lulus `✔ done`**).

### [Rebrand ke Hava & Polish Seluruh Halaman/Modal] — 2026-12-02
- **Identitas & Logo Baru (`Hava`)**:
  - Memperbarui monogram logo & favicon di `BrandLogo.svelte`, `frontend/static/favicon.svg`, dan `frontend/src/lib/assets/favicon.svg` menjadi monogram geometris huruf **"H"** dengan garis lintang bergelombang udara + sparkle Amber di dalam squircle Indigo.
  - Memperbarui penyebutan merek di `LandingPage.svelte`, `PublicHeader.svelte`, `PublicFooter.svelte`, `routes/login/+page.svelte`, `routes/faq/+page.svelte`, `routes/privacy/+page.svelte`, `routes/terms/+page.svelte`, `WorkspaceApp.svelte` (dengan migrasi pembacaan `hava_byok_keys ?? byuti_byok_keys` di `localStorage`), `SettingsModal.svelte`, `static/images/assistant-hero.svg`, dan `backend/src/prompts.test.ts`.
- **Konsistensi UI/UX Seluruh Halaman, Modal & Drawer**:
  - Menyelaraskan halaman publik `/faq`, `/privacy`, dan `/terms` (menghapus pill `.eyebrow` berulang, merapikan copy, dan menjaga tautan `/faq` tetap tampil di navbar mobile `PublicHeader.svelte`).
  - Memperbarui `ReportGeneratorModal.svelte` (tab aksesibel `role="tablist"`/`aria-selected` + status tombol `Tersalin`), `TaskDetailModal.svelte` (format log WIB via `formatDateTimeTz`), `SettingsModal.svelte` (label & hint lebih ringkas), serta `app.css` (`overscroll-behavior: contain` dan `scrollbar-gutter: stable` pada modal dan drawer penyimpanan/notifikasi).
- **Hasil Verifikasi Akhir**:
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **2 files, 5 tests passed**.
  - `docker exec asisten_backend npm test`: **2 files, 10 tests passed**.
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.
  - Smoke test HTTP (`http://localhost:5174`): `/`, `/login`, `/faq`, `/privacy`, `/terms`, `/favicon.svg` → `200`; `/api/tasks` → `401`.

### [Footer Global & Support Link] — 2026-12-02
- **Footer Persisten Sebelum & Sesudah Login (`+layout.svelte`, `PublicFooter.svelte`)**:
  - Memindahkan `<PublicFooter />` ke `frontend/src/routes/+layout.svelte` (ditampilkan di seluruh halaman sebelum & sesudah login, kecuali rute `/login`), dan menghapus duplikasi `<PublicFooter />` di `LandingPage.svelte`, `faq/+page.svelte`, `privacy/+page.svelte`, dan `terms/+page.svelte`.
  - Menambahkan tautan dukungan ke `https://sociabuzz.com/cangrowthdev/tribe` di `PublicFooter.svelte` beserta penyesuaian layout flex (`WorkspaceApp.svelte`) agar footer selalu menempel rapi di bawah.
  - Menambahkan mode `compact` pada `PublicFooter.svelte` (`compact={Boolean(data?.user)}` di `+layout.svelte`) sehingga setelah login hanya baris bawah (`© 2026 Hava Assistant...` + tombol dukungan SociaBuzz) yang ditampilkan, sedangkan sebelum login tetap menampilkan 3 kolom penuh.
- **Verifikasi**: `npm run check` (**0 errors, 0 warnings**), `npm test` (**5 passed**), `npm run build` (**lulus `✔ done`**).

### [Fase B Prep — Cloudflare Deploy Readiness & Hardening] — 2026-12-03
- **Konfigurasi Wrangler & Panduan Deploy**:
  - Memperbarui nama Worker di `backend/wrangler.jsonc` (`hava-backend`) dan `frontend/wrangler.jsonc` (`hava-frontend`) serta menambahkan contoh `ALLOWED_ORIGINS` di `backend/.dev.vars.example`.
  - Menyusun panduan deploy langkah-demi-langkah di `docs/DEPLOY.md` (login Wrangler, secret binding `hava-backend` & `hava-frontend`, konfigurasi `ALLOWED_ORIGINS`, Redirect URL Google OAuth Supabase, dan smoke test produksi).
- **Hardening Keamanan**:
  - `docker-compose.yml`: Membatasi port lokal ke `127.0.0.1:5174:5173` dan `127.0.0.1:8787:8787`.
  - `backend/src/index.ts` & `backend/src/types.ts`: Menambahkan dukungan `ALLOWED_ORIGINS` dinamis pada CORS serta batas ukuran payload `/api/transcribe` (`MAX_AUDIO_BASE64_LEN` 10 MB).
  - `frontend/src/hooks.server.ts`: Menambahkan security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`).
- **Hasil Verifikasi**:
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - `docker exec asisten_backend npm test`: **2 files, 10 tests passed**.
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **2 files, 5 tests passed**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.
  - `wrangler deploy --dry-run`: `hava-backend` (**816.12 KiB / gzip 165.18 KiB**) & `hava-frontend` (**38 assets, 1517.25 KiB / gzip 307.70 KiB**) keduanya sukses (`exit code 0`).
  - `curl -sI http://localhost:5174/`: mengonfirmasi seluruh security headers aktif (`200 OK`).

### [Fix Worker-to-Worker Error 1042 dengan Cloudflare Service Binding] — 2026-12-04
- **Penyebab**: Panggilan `fetch()` dari Worker `hava-frontend` ke URL `*.workers.dev` milik `hava-backend` di akun Cloudflare yang sama ditolak oleh edge Cloudflare (`error code: 1042`).
- **Perbaikan**:
  - Menambahkan `services: [{ "binding": "BACKEND", "service": "hava-backend" }]` di `frontend/wrangler.jsonc` serta tipe `App.Platform` di `frontend/src/app.d.ts`.
  - Memperbarui `frontend/src/lib/server/workerProxy.ts` (`callBackendWorker()`) dan `frontend/src/routes/api/ping/+server.ts` agar memprioritaskan `event.platform?.env?.BACKEND.fetch(...)` dengan fallback aman ke `HONO_API_URL` (untuk dev lokal) serta parsing error non-JSON.
  - Menambahkan guard eksplisit jika `GEMINI_API_KEY` kosong di `/api/ping` (`backend/src/index.ts`).
- **Verifikasi**: `tsc` backend (`exit code 0`), `npm test` backend (**10 passed**), `npm run check` (**0 errors, 0 warnings**), `npm test` frontend (**5 passed**), `npm run build` (**lulus `✔ done`**), dan `wrangler deploy --dry-run` menunjukkan binding `env.BACKEND (hava-backend)` aktif.

### [CI/CD Auto-Deploy GitHub Actions] — 2026-12-04
- Menambahkan `.github/workflows/deploy.yml` agar setiap `git push` ke branch `main` (maupun *manual run* via `workflow_dispatch`) otomatis:
  1. Menjalankan `npm ci` + `npm test` di `backend/`, lalu men-deploy `hava-backend`.
  2. Menjalankan `npm ci` + `npm run check` + `npm test` + `npm run build` di `frontend/`, lalu men-deploy `hava-frontend`.
- Menambahkan panduan setup secret `CLOUDFLARE_API_TOKEN` di GitHub pada `docs/DEPLOY.md`.

### [Fix Mobile Chat Height & Scroll UX] — 2026-12-04
- Memperbaiki `.assistant-hub` di `frontend/src/lib/components/AssistantHub.svelte` pada layar ponsel/tablet (`@media (max-width: 960px)`): mengganti `height: auto` yang membuat kotak chat memanjang tanpa scroll menjadi `height: 70dvh` (`min-height: 400px; max-height: 680px;`) agar riwayat chat bisa digulir ke atas/bawah di dalam kotak chat sementara header dan input composer tetap terkunci di posisi nyaman.
- Menambahkan `min-height: 0`, `overscroll-behavior: contain`, dan `scrollbar-gutter: stable` pada `.chat-feed` serta `calc(100dvh - 122px)` untuk desktop.
- **Verifikasi**: `npm run check` (**0 errors, 0 warnings**), `npm test` (**5 passed**), dan `npm run build` (`@sveltejs/adapter-cloudflare`, **lulus `✔ done`**).

### [Direct Google OAuth via SvelteKit + Supabase signInWithIdToken] — 2026-12-04
- **Alur Autentikasi Domain Sendiri (`hava-ai.my.id`)**:
  - Menambahkan `frontend/src/lib/utils/oauthCrypto.ts` (`randomBase64Url`, `sha256Base64Url`, `sha256Hex`, `sanitizeNextPath`) beserta unit test `oauthCrypto.test.ts` serta helper server `frontend/src/lib/server/googleOAuth.ts`.
  - Menambahkan endpoint `GET /auth/google` (PKCE `S256` + `state` CSRF cookie `httpOnly` + `nonce` SHA-256 hex) dan `GET /auth/google/callback` (tukar kode ke Google OAuth token endpoint lalu login ke Supabase lewat `signInWithIdToken()`).
  - Memperbarui `hooks.server.ts` (`PUBLIC_PATHS` menyertakan `/auth/google`), `routes/login/+page.server.ts`, `routes/login/+page.svelte` (otomatis memakai Direct Google OAuth jika `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` terkonfigurasi, dengan fallback aman ke OAuth Supabase standar bila belum diisi), `app.d.ts`, `frontend/.env.example`, dan `docs/DEPLOY.md`.
- **Hasil Verifikasi**:
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **3 files, 8 tests passed**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.

### [Gemini Auto-Fallback & PWA Installable Support] — 2026-12-04
- **Auto-Fallback & Reliability AI (`backend/src/ai.ts`, `backend/src/index.ts`, `backend/src/ai.test.ts`)**:
  - Menambahkan `GEMINI_FALLBACK_MODELS` (`gemini-2.5-flash`, `gemini-3.5-flash-lite`), `buildGeminiModelCandidates()`, `isTransientGeminiError()`, `callGeminiWithFallback()`, dan `pingGeminiWithFallback()`.
  - Jika model utama Gemini mengembalikan error sementara (`503` / *high demand*, `429`, `500`, `502`, `504`), request chat, ekstraksi, transkripsi audio, dan `/api/ping` otomatis melakukan fallback ke model cadangan (tanpa fallback pada error permanen seperti `400 API_KEY_INVALID`), lengkap dengan parsing JSON aman dan 4 unit test tambahan (`14 tests passed`).
- **PWA Installable (`frontend/`)**:
  - Menghasilkan ikon PNG aplikasi dari `favicon.svg` ke `frontend/static/icons/` (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png` 180×180).
  - Menambahkan `frontend/static/manifest.webmanifest` (`name`, `short_name: "Hava"`, `display: "standalone"`, `theme_color: "#4338CA"`, `background_color: "#F7F6F2"`, `shortcuts`).
  - Menambahkan `frontend/src/service-worker.ts` (cache-first hanya untuk aset build/statis SvelteKit tanpa meng-cache `/api/*`, `/auth/*`, atau halaman SSR dinamis), memperbarui meta PWA & `apple-touch-icon` di `frontend/src/routes/+layout.svelte`, serta membuka rute statis PWA di `frontend/src/hooks.server.ts`.
- **Hasil Verifikasi Akhir**:
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - `docker exec asisten_backend npm test`: **2 files, 14 tests passed**.
  - `docker exec asisten_frontend npm test`: **3 files, 8 tests passed**.
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**, menghasilkan `service-worker.js`.
  - Smoke test HTTP (`http://localhost:5174`): `/manifest.webmanifest`, `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/apple-touch-icon.png` → **`200`**.

### [Notifikasi Proaktif via Cloudflare Cron + Telegram Bot + Web Push] — 2026-12-07
- **Skema Database & Migrasi (`supabase/migrations/20261207_proactive_notifications.sql`, `supabase/schema.sql`)**:
  - Menambahkan kolom `telegram_chat_id`, `telegram_enabled`, `web_push_enabled`, `last_morning_briefing_date`, dan `last_evening_briefing_date` pada `public.profiles`.
  - Membuat tabel `public.push_subscriptions` (`unique (user_id, endpoint)`) dengan index, `GRANT`, dan 4 RLS policy scoped ke `auth.uid()`.
- **Backend Cloudflare Cron & Pengirim Notifikasi (`backend/`)**:
  - Menambahkan `triggers.crons: ["*/15 * * * *"]` di `backend/wrangler.jsonc` serta ekspor `{ fetch, scheduled }` di `backend/src/index.ts`.
  - Menambahkan `backend/src/notifications.ts` (implementasi murni Web Crypto API tanpa dependensi eksternal untuk RFC 8292 VAPID ES256 JWT & RFC 8291 `aes128gcm` Web Push, pengirim HTML Telegram Bot API, dan deteksi subscription kedaluwarsa `404`/`410`).
  - Menambahkan `backend/src/scheduler.ts` (`runScheduledBriefings` dengan jendela 60 menit sesuai jam & zona waktu user serta deduplikasi harian via `last_*_briefing_date`, menyimpan hasil briefing ke `public.briefings`, mengirim ke Telegram & seluruh perangkat Web Push user, dan membersihkan endpoint `404`/`410`).
  - Menambahkan endpoint `GET /api/notifications/config`, `POST /api/notifications/test`, `POST /api/telegram/webhook` (balas Chat ID otomatis saat `/start`), generator kunci VAPID zero-dependency `backend/scripts/generate-vapid.mjs`, serta unit test `notifications.test.ts` & `scheduler.test.ts`.
- **Frontend PWA Web Push & Pengaturan UI (`frontend/`)**:
  - Menambahkan handler `push` & `notificationclick` pada `frontend/src/service-worker.ts`.
  - Menambahkan BFF API `/api/notifications/config`, `/api/notifications/push` (`GET`/`POST`/`DELETE`), `/api/notifications/test`, serta memperbarui `/api/profile` & `app.d.ts`.
  - Memperbarui `SettingsModal.svelte` & `WorkspaceApp.svelte` dengan seksi **Notifikasi Proaktif (Telegram & Web Push)** berisi toggle Telegram, input Chat ID, tombol **Test Telegram**, tombol **Aktifkan Push** / **Nonaktifkan** per perangkat, dan **Test Push**.
  - Memperbarui panduan produksi & aktivasi Cron/Telegram/VAPID di `docs/DEPLOY.md` dan `backend/.dev.vars.example`.
- **Hasil Verifikasi**:
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - `docker exec asisten_backend npm test`: **4 files, 22 tests passed**.
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **3 files, 8 tests passed**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.
  - `docker exec asisten_backend npx wrangler deploy --dry-run`: **lulus (exit code `0`)**.
  - `docker exec asisten_backend node scripts/generate-vapid.mjs`: **lulus (exit code `0`)**.

### [Fix Deprekasi Model `gemini-2.5-flash`] — 2026-12-07
- Mengganti daftar fallback `GEMINI_FALLBACK_MODELS` di `backend/src/ai.ts` dari `['gemini-2.5-flash', 'gemini-3.5-flash-lite']` menjadi `['gemini-3.5-flash-lite', 'gemini-3.6-flash']`.
- Menambahkan `normalizeGeminiModel()` agar model lama (`gemini-1.*` / `gemini-2.*`) yang masih tersimpan di `profiles.preferred_model` otomatis diarahkan ke `gemini-3.5-flash-lite`, serta menandai error `404` / *"no longer available"* sebagai fallbackable di `isTransientGeminiError()`.
- Memperbarui preset model Gemini di `frontend/src/lib/components/SettingsModal.svelte` dan unit test di `backend/src/ai.test.ts` (**23 tests passed**).

### [Fix Layout Pengaturan & Auth Session `Unauthorized` pada Test Notifikasi] — 2026-12-07
- **Perbaikan Layout `SettingsModal.svelte`**:
  - Menambahkan `flex-direction: row` pada `.switch-row` agar checkbox *"Kirim Briefing ke Telegram"* sejajar horizontal dengan labelnya (tidak lagi tertumpuk vertikal oleh `.form-grid label`).
  - Memindahkan tombol **Simpan Pengaturan** ke `.modal-footer` terpisah yang menempel rapi di bawah modal agar tidak terpotong area scroll.
- **Perbaikan Auth Session & Diagnostik Error Notifikasi**:
  - Memperbarui `safeGetSession()` di `frontend/src/hooks.server.ts` agar memanggil `getSession()` sebelum `getUser()` (supaya token kedaluwarsa otomatis di-refresh) dan di-memoize sekali per request.
  - Menambahkan detail penyebab error pada `authenticateRequest()` (`backend/src/index.ts`), `forwardPostToWorker()` (`frontend/src/lib/server/workerProxy.ts`), dan prefix `Telegram:` di `backend/src/notifications.ts`.
- **Verifikasi**: `tsc` backend (**0 errors**), `npm test` backend (**23 passed**), `npm run check` (**0 errors, 0 warnings**), dan `npm run build` (**✔ done**).

### [Monetisasi 2 Tier: Free vs Pro Selamanya Rp29.000 (SociaBuzz + Voucher)] — 2026-12-08
- **Skema Database (`supabase/migrations/20261208_monetization_tiers.sql`, `supabase/schema.sql`)**:
  - Menetapkan default `profiles.plan_tier = 'free'` + kolom `plan_upgraded_at` & `plan_source`.
  - Membuat tabel `ai_usage_daily`, `vouchers`, `voucher_redemptions`, dan `billing_transactions` dengan RLS read-only untuk user (penulisan hanya via `service_role` backend).
- **Backend Kuota, Redeem Voucher & SociaBuzz Webhook (`backend/`)**:
  - Menambahkan `backend/src/billing.ts` + `backend/src/billing.test.ts`: kuota **Free** 21 chat/hari (WIB) + 1x briefing pagi, 1x sore, 1x mingguan; **Pro Selamanya** 100 chat/hari fair-use server key + **BYOK Unlimited** + Notifikasi Proaktif Cron.
  - Memasang guard kuota & Pro-only pada `/api/chat`, `/api/transcribe`, `/api/test-ai`, `/api/notifications/test`, serta `scheduler.ts` (Cron hanya untuk `plan_tier = 'pro'`).
  - Menambahkan `GET /api/usage`, `POST /api/billing/redeem`, `POST /api/billing/sociabuzz`, dan generator voucher CLI `backend/scripts/generate-voucher.mjs`.
- **Frontend UI & BFF (`frontend/`)**:
  - Menambahkan `/api/usage`, `/api/billing/redeem`, serta Pro guard di `/api/notifications/push` & `/api/profile`.
  - Menambahkan `UpgradeModal.svelte` (perbandingan Free vs Pro Rp29.000, bayar via SociaBuzz, cek status Pro, & tukar kode voucher), badge kuota/tier di Topbar `WorkspaceApp.svelte`, serta kunci Pro (`🔒 Khusus Pro`) pada seksi BYOK & Notifikasi Proaktif di `SettingsModal.svelte`.
- **Hasil Verifikasi**:
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (0 errors)**.
  - `docker exec asisten_backend npm test`: **5 files, 28 tests passed**.
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **3 files, 8 tests passed**.
  - `docker exec asisten_frontend npm run build`: **✔ done**.
  - `docker exec asisten_backend npx wrangler deploy --dry-run`: **lulus (exit code `0`)**.

### [Flyer Paket Home, Touch-up Landing & Login, dan Halaman Panduan API Key BYOK] — 2026-12-08
- **Halaman Panduan API Key (`/panduan-api-key`)**:
  - Membuat [frontend/src/routes/panduan-api-key/+page.svelte](file:///Users/pelni/Documents/ANAM/PROJECT/BOT/byuti-ass/frontend/src/routes/panduan-api-key/+page.svelte) & `+page.server.ts` berisi tab panduan langkah demi langkah cara membuat API key di **Google AI Studio (Gemini)**, **OpenAI Platform (GPT)**, dan **Anthropic Console (Claude)** lengkap dengan tautan resmi, model rekomendasi, catatan biaya, dan penjelasan penyimpanan lokal BYOK.
  - Membuka rute `/panduan-api-key` di `hooks.server.ts` (`PUBLIC_PATHS`) dan `sitemap.xml`, serta menautkannya langsung di seksi BYOK pada `SettingsModal.svelte` dan `PublicHeader.svelte`.
- **Flyer Paket & Touch-up Landing + Login**:
  - Memperbarui `LandingPage.svelte` dengan bagian **Paket & Harga (`#harga`)** yang membandingkan **Free (Rp0)** vs **Pro Selamanya (Rp29.000)** lengkap dengan daftar benefit, metode bayar SociaBuzz/voucher, serta copy bahasa Indonesia natural tanpa em-dash / buzzword AI.
  - Merapikan `login/+page.svelte` menjadi layout split 2 kolom (form Google login + ringkasan fitur & paket) yang responsif di mobile.
- **Verifikasi**: `npm run check` (**0 errors, 0 warnings**), `npm test` (**8 passed**), dan `npm run build` (**✔ done**).

### [Fix Local Docker Worker Proxy & Instant Usage Sync] — 2026-12-08
- **Fix Koneksi Local Docker (`frontend/src/lib/server/workerProxy.ts`)**:
  - Melewati Service Binding stub Miniflare saat `dev === true` (`!dev ? event.platform?.env?.BACKEND : undefined`) agar dev lokal Docker selalu memakai `HONO_API_URL=http://asisten_backend:8787`, sementara produksi Cloudflare Workers tetap memakai Service Binding `BACKEND` (`hava-backend`).
  - Terverifikasi live: `GET http://localhost:5174/api/ping` → `{"status":"online","model":"gemini-3.5-flash-lite","ai_test_response":"OK"}`.
- **Perbaikan Pencatatan & Sinkronisasi Kuota Harian (`backend/src/billing.ts`, `backend/src/index.ts`, `WorkspaceApp.svelte`)**:
  - Menambahkan pengecekan & logging error eksplisit pada `incrementUsageCounter()` agar kegagalan query/upsert `ai_usage_daily` tidak ditelan diam-diam.
  - Mengembalikan objek `usage` terbaru langsung di respons `POST /api/chat` (chat, extract_preview, report, briefing) sehingga indikator `Free · X/21` di Topbar langsung terbarui instan.

### [FTUX Upgrade: Daftar Tugas Masuk di Radar, Chip Konfirmasi Chat, & Spotlight Tour 4 Langkah] — 2026-12-08
- **`UrgencyRadar.svelte`**:
  - Menambahkan bagian ke-4 **Daftar Tugas Masuk (`Todo`)** agar setiap tugas baru dari chat (termasuk `todo` prioritas `medium`/`low` tanpa deadline 48 jam) langsung tampil di sebelah chat tanpa harus pindah tab.
  - Menambahkan tombol footer **Lihat semua di Board (Kanban) →**.
- **`AssistantHub.svelte`**:
  - Menambahkan 3 tombol contoh prompt 1-klik saat riwayat chat masih kosong untuk pengguna baru.
  - Menambahkan strip konfirmasi tugas (`✓ [STATUS] Judul Tugas` yang bisa diklik + pintasan `Lihat di Board →`) di bawah balasan AI setiap kali tugas dibuat/diperbarui.
- **`OnboardingTour.svelte` & `WorkspaceApp.svelte`**:
  - Membuat tur interaktif 4 langkah dengan latar gelap & sorotan elemen (*Chat/Smart Paste*, *Radar Prioritas*, *Tab Board*, *Laporan Atasan*), otomatis muncul 1x untuk user baru (disimpan di `localStorage` per akun), dapat di-skip kapan saja, dan dapat diputar ulang lewat tombol `?` di Topbar.
- **Verifikasi**: `npm run check` (**0 errors, 0 warnings**), `npm test` (**8 passed**), dan `npm run build` (**✔ done**).

### [Fase C: Proactive Notifications — Cloudflare Cron, Telegram Bot & Web Push VAPID] — 2026-12-07
- **Database & Migrasi (`supabase/schema.sql`, `supabase/migrations/20261207_proactive_notifications.sql`)**:
  - Menambahkan kolom `telegram_chat_id`, `telegram_enabled`, `web_push_enabled`, `last_morning_briefing_date`, `last_evening_briefing_date`, serta `last_weekly_recap_date` pada tabel `profiles`.
  - Menambahkan tabel `push_subscriptions` (`endpoint`, `p256dh`, `auth`, `user_agent`) lengkap dengan constraint `UNIQUE(user_id, endpoint)` dan policy RLS pemilik data.
- **Backend Scheduler, Pengirim Telegram & Web Push (`backend/`)**:
  - `backend/wrangler.jsonc`: Mengaktifkan `triggers.crons: ["*/15 * * * *"]` untuk pengecekan jadwal briefing proaktif setiap 15 menit.
  - `backend/src/notifications.ts`: Implementasi pengiriman Telegram Bot HTML (`sendTelegramMessage`) dan Web Push terenkripsi RFC 8291 (`aes128gcm` + ECDH P-256 + VAPID ES256 via Web Crypto API tanpa dependency eksternal), lengkap dengan pembersihan otomatis subscription `404`/`410` yang kedaluwarsa.
  - `backend/src/scheduler.ts`: Pemrosesan `scheduled()` Cron Worker per zona waktu user (`Asia/Jakarta` default), dedup tanggal briefing (`last_*_date`), pembuatan ringkasan AI/fallback, penyimpanan ke tabel `briefings`, serta pengiriman paralel ke Telegram & Web Push.
  - `backend/src/index.ts`: Menambahkan handler `scheduled()`, endpoint `GET /api/notifications/config`, `POST /api/notifications/test`, dan `POST /api/telegram/webhook` (membalas `/start` dengan Chat ID Telegram user), serta script `backend/scripts/generate-vapid.mjs` untuk generate pasangan kunci VAPID P-256.
- **Frontend BFF, Service Worker & UI (`frontend/`)**:
  - Menambahkan endpoint SvelteKit `/api/notifications/config`, `/api/notifications/push` (`GET`/`POST`/`DELETE`), `/api/notifications/test`, memperluas `allowedFields` pada `/api/profile`, serta memperbarui `frontend/src/lib/types.ts` dan `frontend/src/app.d.ts`.
  - `frontend/src/service-worker.ts`: Menambahkan event listener `push` dan `notificationclick` untuk menampilkan notifikasi sistem dan memfokuskan/membuka jendela Hava saat diklik.
  - `frontend/src/lib/components/SettingsModal.svelte` & `WorkspaceApp.svelte`: Menambahkan panel **Notifikasi Proaktif (Telegram & Web Push)** beserta toggle Telegram, input Chat ID, tombol **Test Telegram**, registrasi **Aktifkan Push** / **Nonaktifkan** / **Test Push**, serta penyesuaian pengecekan waktu briefing sesuai `profile.timezone`.
  - `docs/DEPLOY.md`: Menambahkan panduan secrets backend (`SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `VAPID_*`, `APP_PUBLIC_URL`), migrasi SQL Supabase, dan perintah `setWebhook` Telegram.
- **Hasil Verifikasi**:
  - `tsc --noEmit -p backend/tsconfig.json`: **lulus (exit code `0`)**.
  - `docker exec asisten_backend npm test`: **4 files, 22 tests passed**.
  - `docker exec asisten_frontend npm run check`: **0 errors, 0 warnings**.
  - `docker exec asisten_frontend npm test`: **3 files, 8 tests passed**.
  - `docker exec asisten_frontend npm run build` (`@sveltejs/adapter-cloudflare`): **lulus (`✔ done`)**.
  - `wrangler deploy --dry-run`: `hava-backend` (**837.51 KiB / gzip 170.58 KiB**) & `hava-frontend` (**44 assets, 1534.86 KiB / gzip 311.22 KiB**) sukses (`exit code 0`).
