// Generator kode voucher Hava Pro (zero-dependency, Node 20+)
// Jalankan: node backend/scripts/generate-voucher.mjs [jumlah=1] [max_uses=1] [catatan]
import { randomBytes } from 'node:crypto';

const count = Math.max(1, Math.min(50, Number(process.argv[2] || 1)));
const maxUses = Math.max(1, Number(process.argv[3] || 1));
const note = (process.argv[4] || 'Voucher Pro Selamanya').replace(/'/g, "''");

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(len) {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

const codes = Array.from({ length: count }, () => `HAVA-${randomSegment(4)}-${randomSegment(4)}`);

console.log('=== Kode Voucher Hava Pro ===\n');
for (const c of codes) {
  console.log(`- ${c}`);
}

console.log('\n=== SQL untuk Supabase SQL Editor ===\n');
console.log(
  `insert into public.vouchers (code, plan_tier, max_uses, note) values\n` +
    codes.map((c) => `  ('${c}', 'pro', ${maxUses}, '${note}')`).join(',\n') +
    '\non conflict (code) do nothing;'
);
