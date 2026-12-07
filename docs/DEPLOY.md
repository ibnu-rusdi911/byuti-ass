# Panduan Deploy Produksi (Fase B — Cloudflare Workers + Supabase)

Panduan ini menyiapkan deploy **Hava** (`hava-backend` & `hava-frontend`) ke Cloudflare Workers beserta konfigurasi OAuth Supabase.

---

## Prasyarat

1. Akun **Cloudflare** aktif (Workers Free/Paid plan).
2. Proyek **Supabase** sudah menjalankan `supabase/schema.sql` dan mengaktifkan provider **Google OAuth**.
3. `wrangler` CLI login di terminal (atau dijalankan melalui `docker exec`):
   ```bash
   docker exec -it asisten_backend npx wrangler login
   ```
   *(Atau jalankan `npx wrangler login` langsung di folder `backend/` / `frontend/` pada mesin lokal jika Node >= 20 tersedia, lalu cek status dengan `npx wrangler whoami`.)*

---

## Langkah 1 — Deploy Backend AI Worker (`hava-backend`)

Masuk ke folder `backend/` (atau jalankan lewat container `asisten_backend`):

1. **Daftarkan Secrets Produksi**:
   ```bash
   docker exec -it asisten_backend npx wrangler secret put GEMINI_API_KEY
   docker exec -it asisten_backend npx wrangler secret put SUPABASE_URL
   docker exec -it asisten_backend npx wrangler secret put SUPABASE_ANON_KEY
   # Wajib untuk Cloudflare Cron Trigger briefing pagi & evaluasi sore proaktif:
   docker exec -it asisten_backend npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   docker exec -it asisten_backend npx wrangler secret put TELEGRAM_BOT_TOKEN
   docker exec -it asisten_backend npx wrangler secret put VAPID_PUBLIC_KEY
   docker exec -it asisten_backend npx wrangler secret put VAPID_PRIVATE_KEY
   docker exec -it asisten_backend npx wrangler secret put VAPID_SUBJECT
   docker exec -it asisten_backend npx wrangler secret put APP_PUBLIC_URL
   ```
   *(Catatan: Untuk membuat pasangan kunci VAPID P-256 tanpa instalasi tambahan, jalankan `node backend/scripts/generate-vapid.mjs`. Isi `VAPID_SUBJECT` dengan mis. `mailto:admin@hava-ai.my.id` dan `APP_PUBLIC_URL` dengan `https://hava-ai.my.id`.)*
2. **Deploy Worker**:
   ```bash
   docker exec asisten_backend npm run deploy
   ```
3. **Catat URL Worker Backend** yang muncul di output deploy, misalnya:
   `https://hava-backend.<subdomain>.workers.dev`

---

## Langkah 2 — Deploy Frontend SvelteKit (`hava-frontend`)

1. **Build Aplikasi Produksi**:
   ```bash
   docker exec asisten_frontend npm run build
   ```
2. **Daftarkan Secrets / Env Produksi Frontend**:
   *(Isi dengan nilai yang sama dengan `.env` produksimu. `hava-frontend` sudah memakai Cloudflare Service Binding `BACKEND` → `hava-backend`, jadi `HONO_API_URL` bersifat opsional/cadangan saja di produksi)*
   ```bash
   docker exec -it asisten_frontend npx wrangler secret put PUBLIC_SUPABASE_URL
   docker exec -it asisten_frontend npx wrangler secret put PUBLIC_SUPABASE_ANON_KEY
   docker exec -it asisten_frontend npx wrangler secret put SUPABASE_URL
   docker exec -it asisten_frontend npx wrangler secret put SUPABASE_KEY
   # Wajib agar Direct Google OAuth memakai domain sendiri (bukan *.supabase.co)
   docker exec -it asisten_frontend npx wrangler secret put GOOGLE_CLIENT_ID
   docker exec -it asisten_frontend npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
3. **Deploy Frontend ke Cloudflare**:
   ```bash
   docker exec asisten_frontend npx wrangler deploy
   ```
4. **Catat URL Frontend** yang muncul, misalnya:
   `https://hava-frontend.<subdomain>.workers.dev` *(atau custom domain milikmu)*.

---

## Langkah 3 — Kunci CORS & Konfigurasi Supabase OAuth

1. **Kunci CORS di `hava-backend`** agar hanya menerima request dari domain frontend resmi:
   ```bash
   docker exec -it asisten_backend npx wrangler secret put ALLOWED_ORIGINS
   ```
   Masukkan URL frontend produksi (contoh: `https://hava-frontend.<subdomain>.workers.dev`). Jika ada lebih dari satu domain (mis. custom domain + `workers.dev`), pisahkan dengan koma.

2. **Update Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL**: `https://hava-frontend.<subdomain>.workers.dev`
   - **Redirect URLs**: tambahkan
     - `https://hava-frontend.<subdomain>.workers.dev/auth/callback`
     - `http://localhost:5174/auth/callback` *(agar dev lokal tetap bisa login)*

3. **Cek Google Cloud Console → OAuth 2.0 Client**:
   - **Authorized JavaScript origins**: tambahkan `https://hava-ai.my.id` dan `http://localhost:5174`.
   - **Authorized redirect URIs**: tambahkan
     - `https://hava-ai.my.id/auth/google/callback`
     - `http://localhost:5174/auth/google/callback`
     - *(callback Supabase `https://<project-ref>.supabase.co/auth/v1/callback` boleh tetap dipertahankan sebagai cadangan).*

---

## Auto-Deploy via GitHub Actions (CI/CD)

Workflow `.github/workflows/deploy.yml` otomatis menjalankan test/typecheck dan men-deploy `hava-backend` lalu `hava-frontend` setiap ada `git push` ke branch `main`.

1. Buka repository GitHub → **Settings → Secrets and variables → Actions**.
2. Klik **New repository secret**:
   - **Name**: `CLOUDFLARE_API_TOKEN`
   - **Secret**: paste API Token Cloudflare (*Edit Cloudflare Workers*) yang sudah dibuat.
3. Simpan secret, lalu jalankan `git push` ke `main`. Pantau progres deploy di tab **Actions** GitHub.

*(Catatan: Secret produksi yang sudah didaftarkan via `wrangler secret put` di Cloudflare tetap aman dan tidak terhapus saat deploy ulang oleh GitHub Actions.)*

---

## Langkah 4 — Smoke Test Produksi

1. Buka URL frontend produksi → pastikan halaman landing page, `/faq`, `/privacy`, `/terms`, `/sitemap.xml`, dan `/robots.txt` memuat dengan status `200`.
2. Klik **Masuk Gratis dengan Google** → pastikan login sukses dan kembali ke dashboard tanpa error.
3. Buka menu **Pengaturan & BYOK** → klik **Test Koneksi** → pastikan respons `OK`.
4. Coba **Smart Paste WA**, **Voice**, **Radar**, dan **Generator Laporan Atasan** untuk memastikan koneksi `hava-frontend` → `hava-backend` → Supabase berjalan penuh.

---

## Langkah 5 — Aktivasi Notifikasi Proaktif (Cron, Telegram & Web Push)

1. **Jalankan Migrasi Database Supabase**:
   Buka **Supabase Dashboard → SQL Editor**, lalu jalankan isi file `supabase/migrations/20261207_proactive_notifications.sql` agar kolom notifikasi di `profiles` serta tabel `push_subscriptions` + RLS policy dibuat.
2. **Daftarkan Webhook Bot Telegram** *(opsional, agar bot otomatis membalas Chat ID ketika user mengetik `/start`)*:
   ```bash
   curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
     -d "url=https://hava-backend.<subdomain>.workers.dev/api/telegram/webhook"
   ```
3. **Verifikasi di UI Pengaturan**:
   - Buka **Pengaturan → Notifikasi Proaktif (Telegram & Web Push)** di `https://hava-ai.my.id`.
   - Masukkan **Telegram Chat ID** lalu klik **Test Telegram**.
   - Klik **Aktifkan Push**, izinkan notifikasi di browser, lalu klik **Test Push**.
   - Simpan pengaturan agar Cron Trigger `*/15 * * * *` pada `hava-backend` otomatis mengirim **Briefing Pagi** & **Evaluasi Sore** sesuai jam & zona waktu user.

---

## Langkah 6 — Aktivasi Monetisasi 2 Tier (Free vs Pro Selamanya Rp29.000)

1. **Jalankan Migrasi Database Supabase**:
   Buka **Supabase Dashboard → SQL Editor**, lalu jalankan isi file `supabase/migrations/20261208_monetization_tiers.sql` (membuat tabel `ai_usage_daily`, `vouchers`, `voucher_redemptions`, `billing_transactions`, serta migrasi default `plan_tier` menjadi `'free'`).
2. **Aktifkan Akun Owner Menjadi Pro** *(opsional, untuk akunmu sendiri)*:
   ```sql
   update public.profiles
   set plan_tier = 'pro', plan_upgraded_at = now(), plan_source = 'manual'
   where lower(email) = 'email-kamu@gmail.com';
   ```
3. **Konfigurasi Webhook SociaBuzz Tribe**:
   - Daftarkan token rahasia di `hava-backend`:
     ```bash
     docker exec -it asisten_backend npx wrangler secret put SOCIABUZZ_WEBHOOK_TOKEN
     ```
   - Di **SociaBuzz Tribe → Webhook**, masukkan URL:
     `https://hava-backend.<subdomain>.workers.dev/api/billing/sociabuzz?token=<SOCIABUZZ_WEBHOOK_TOKEN>`
   - Setiap transaksi dengan nominal `>= Rp29.000` yang email pembelinya cocok dengan email Google di `profiles` akan otomatis mengaktifkan **Hava Pro Selamanya**.
4. **Membuat Kode Voucher Pro**:
   ```bash
   docker exec asisten_backend node scripts/generate-voucher.mjs 5 1 "Promo Early Bird"
   ```
   Salin query `INSERT INTO public.vouchers ...` yang tampil lalu jalankan di Supabase SQL Editor. User tinggal memasukkan kode tersebut di modal **Upgrade Pro** pada `https://hava-ai.my.id`.
