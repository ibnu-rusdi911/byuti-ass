import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';

const supabaseUrl = env.SUPABASE_URL || env.PUBLIC_SUPABASE_URL;
const supabaseKey = env.SUPABASE_KEY || env.SUPABASE_ANON_KEY || env.PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error("Gagal memuat env: SUPABASE_URL atau SUPABASE_KEY kosong.");
}

export const supabaseAdmin = createClient(supabaseUrl, supabaseKey);