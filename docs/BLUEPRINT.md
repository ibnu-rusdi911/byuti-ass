# Blueprint Aplikasi — `byuti-ass` (AI Personal Task Assistant)

> **Version:** 1.0.0  
> **Status:** Active Source of Truth  
> **Target Deployment:** Cloudflare Workers (`frontend/` & `backend/`) + Supabase

---

## 1. Visi & Target Pengguna

- **Produk**: Asisten pribadi cerdas untuk membantu mengelola tugas harian melalui **chat**, **voice**, dan **tempel pesan (paste WA/email/chat kantor)**, dengan tampilan manajemen tugas yang ringan.
- **Target Pengguna**: Pekerja personal dan *freelancer* yang umumnya sudah memiliki tool kolaborasi tim (seperti Trello, Jira, atau Asana), sehingga tidak membutuhkan Kanban kolaboratif yang berat.
- **Nilai Utama (Core Value)**:
  1. **Zero-Friction Capture**: Paste pesan WA/email yang berantakan -> AI mengekstrak daftar tugas, prioritas, deadline, dan pengirim/klien.
  2. **Proactive Assistant**: Menyapa, memberi briefing pagi/sore, menyoroti deadline mendesak & terlambat (*overdue*), dan mengingatkan sesuai jadwal pilihan user.
  3. **Instant Reporting**: Rekap harian/mingguan dan generator laporan cepat siap-copy (gaya WA atau Email) ketika tiba-tiba ditanya progres oleh atasan atau klien.
  4. **Personalization & BYOK**: Nama asisten, panggilan, gaya bahasa/personality prompt, serta dukungan *Bring Your Own Key (BYOK)* agar user awal bisa memakai platform secara gratis, dengan jalur terbuka menuju model *freemium / subscription* di masa depan.

---

## 2. Prinsip Desain & Arsitektur UX ("Assistant-First, Board-Second")

Alih-alih menjadikan Kanban 3 kolom atau efek glassmorphism berat sebagai pusat utama layar, antarmuka diarahkan ke struktur **ringan, cepat (*satset*), dan responsif lintas layar**:

1. **Command & Assistant Hub (Tampilan Utama)**:
   - **Today Focus / Urgency Radar**: Ringkasan cepat *Overdue*, *Due Soon (≤ 48 jam)*, dan *Fokus Hari Ini*.
   - **Unified Input (Chat / Smart Paste / Voice)**: Kolom input utama untuk ngobrol, menempel pesan WA/email panjang, atau input suara (di HP diletakkan di area jempol bawah).
   - **Preview & Konfirmasi Ekstraksi**: Ketika AI mendeteksi ekstraksi multi-task atau perubahan massal dari teks panjang, tampilkan kartu preview agar user bisa meninjau sebelum disimpan ke database.
   - **Quick Report Drawer/Modal**: Generator rekap harian, mingguan, dan laporan teks per klien/atasan/periode siap *Copy*.
2. **Task Views (Sekunder / Toggle)**:
   - Daftar prioritas (*Agenda / List View*) dan tampilan Kanban ringkas (`To Do`, `Doing`, `Done`) sebagai tab/view opsional, ditambah penyimpanan `Pending` & `Archived`.
3. **Prinsip Performa UI**:
   - **Tactile Minimalism (Solid Layered Surfaces)**: Menghindari `backdrop-filter: blur(...)` bertumpuk agar scroll dan transisi tetap 60fps di HP maupun laptop.
   - **Skeleton Loading**: Menggunakan *content-shaped skeleton* (bukan spinner layar penuh) agar waktu muat terasa instan tanpa *layout shift*.
   - **Warm Light + Deep Slate Dark Mode**: Mendukung kenyamanan kerja siang dan malam.

---

## 3. Arsitektur Teknis

| Layer | Teknologi | Peran |
|---|---|---|
| **Frontend & BFF** | SvelteKit 2 + Svelte 5 (Runes) + `@sveltejs/adapter-cloudflare` | UI modular, Google Auth session (`@supabase/ssr`), server API routes proxy |
| **AI Worker** | Hono di Cloudflare Workers (`backend/`) | Orkestrasi prompt AI, ekstraksi tugas terstruktur, generator laporan, health check |
| **Database & Auth** | Supabase (PostgreSQL + Google OAuth + RLS) | Penyimpanan user-scoped (`profiles`, `tasks`, `task_logs`, `chat_messages`, `briefings`) |
| **Runtime & Container** | Docker `node:26.13.1-slim` | Konsistensi environment lokal dan deploy Cloudflare |

---

## 4. Strategi Kustomisasi, Prompt Personality & BYOK

Pemisahan penyimpanan parameter dilakukan secara tegas antara **konfigurasi fungsional** dan **rahasia kredensial**:

- **Disimpan di Database (`profiles`)** agar sinkron lintas perangkat (laptop & HP) dan siap untuk cron/scheduler server:
  - `display_name`, `assistant_name`, `timezone`
  - `morning_briefing_time`, `evening_briefing_time`, `weekly_recap_day`
  - `custom_personality_prompt` (gaya bicara/persona asisten, terisolasi dari *system schema rules* inti)
  - `ai_provider` (`'gemini' | 'openai' | 'claude'`, default `'gemini'` untuk lokal & testing) / `preferred_model` / `plan_tier` (`'byok' | 'free' | 'pro'`)
- **BYOK (Bring Your Own API Key)**:
  - Disimpan di sisi klien (`localStorage` per provider) dan dikirim hanya per-request melalui header/HTTPS ke BFF/Worker saat mode `byok`, **tidak pernah dicatat di log server, database plaintext, maupun response error**.
  - Seluruh render Markdown UI wajib disanitasi (anti-XSS) untuk melindungi kredensial di sisi klien.
  - Sistem menyiapkan abstraksi *AI Provider Adapter* di backend (`gemini`, `openai`, `claude`) agar mudah mendukung BYOK multi-provider maupun tier berlangganan (*subscribe*) di masa depan.

---

## 5. Rancangan Struktur Data (Target Schema Baru)

1. **`profiles`**: Data personalisasi asisten, jadwal briefing, custom personality, dan tier user (`1:1` dengan `auth.users`).
2. **`tasks`**: Tugas milik user dengan konteks bisnis (`project_or_client`, `requester`, `source_type`, `raw_source_text`, `priority`, `status`, `tags`, `external_links`, `start_date`, `due_date`, `completed_at`, `last_reminded_at`).
3. **`task_logs`**: Jejak audit perubahan status (`old_status`, `new_status`, `changed_by`, `note`, `changed_at`).
4. **`chat_messages`**: Memori percakapan asisten per user (`role`, `input_mode`, `content`, `action_taken`, `affected_task_ids`).
5. **`briefings`**: Riwayat briefing pagi/sore, rekap mingguan, alert deadline, dan arsip laporan atasan.

*(Seluruh tabel dilindungi Row Level Security berbasis `auth.uid() = user_id`.)*

---

## 6. Referensi Engineering

Standar kualitas kode, pengujian, dan pengelolaan konfigurasi tetap mengacu pada pedoman di `docs/_reference-blueprint/` (khususnya modularitas, validasi input, zero hardcoded secrets, dan testing per modul), disesuaikan dengan stack SvelteKit + Hono + Cloudflare + Supabase.
