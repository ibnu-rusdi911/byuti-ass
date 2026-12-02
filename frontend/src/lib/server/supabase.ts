import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';

// Tambahkan validasi agar kita tahu jika env belum terbaca
if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error("Gagal memuat env: SUPABASE_URL atau SUPABASE_KEY kosong.");
}

export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);