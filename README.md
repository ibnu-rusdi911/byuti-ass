# Hava — Personal AI Task Assistant

Asisten tugas pribadi (*Personal AI Chief of Staff*) untuk pekerja mandiri dan freelancer. Ubah chat WhatsApp, email, maupun rekaman suara menjadi daftar tugas terstruktur akurat zona waktu **WIB (`Asia/Jakarta`)**, pantau radar deadline, dan hasilkan laporan progres siap kirim ke atasan atau klien.

## Fitur Utama

- **Smart Paste WA & Email** — tempel pesan panjang untuk mengekstrak judul, prioritas, checklist, dan deadline WIB ke kartu *Preview* sebelum disimpan.
- **Radar Prioritas** — memisahkan tugas lewat tenggat (*Overdue*) dan jatuh tempo ≤ 48 jam dengan aksi cepat (*Done* + Undo, *Doing*, *Undur ke besok*).
- **Input Suara Cross-Browser** — mendukung `SpeechRecognition` bawaan maupun fallback rekaman `MediaRecorder` (`/api/transcribe`).
- **Briefing & Laporan Instan** — briefing pagi, evaluasi sore, rekap mingguan, dan generator laporan atasan format WhatsApp & Email.
- **Multi-Provider AI & BYOK** — dukung Gemini bawaan serta API Key pribadi (*Bring Your Own Key*) untuk Google Gemini, OpenAI GPT, dan Anthropic Claude (disimpan lokal di browser `localStorage`).
- **Kanban Board & Penyimpanan** — tampilan papan *To Do / Doing / Done*, drag-and-drop, filter `#tag` & klien, drawer *Pending & Arsip*, serta export CSV.

## Arsitektur Singkat

- **Frontend (`frontend/`)**: SvelteKit + Svelte 5 + `@sveltejs/ssr` & `@supabase/ssr` (adapter Cloudflare).
- **Backend (`backend/`)**: Cloudflare Workers + Hono + AI adapter multi-provider.
- **Database & Auth (`supabase/`)**: Supabase PostgreSQL dengan Row Level Security (`RLS`) dan Google OAuth.

## Menjalankan Lokal (Docker)

1. Salin file contoh environment:
   ```bash
   cp frontend/.env.example frontend/.env
   cp backend/.dev.vars.example backend/.dev.vars
   ```
2. Isi konfigurasi Supabase URL/Anon Key serta API Key Gemini pada file env terkait.
3. Jalankan container development:
   ```bash
   docker compose up -d
   ```
   - Frontend: `http://localhost:5174`
   - Backend Worker: `http://localhost:8787`

## Pengujian & Pemeriksaan

```bash
docker exec asisten_frontend npm run check
docker exec asisten_frontend npm test
docker exec asisten_frontend npm run build
docker exec asisten_backend npm test
```

## Lisensi

Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
