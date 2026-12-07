// Generate VAPID P-256 keypair untuk Web Push (tanpa dependency eksternal)
// Jalankan: docker exec asisten_backend node scripts/generate-vapid.mjs

function toBase64Url(bytes) {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

const keyPair = await crypto.subtle.generateKey(
  { name: 'ECDSA', namedCurve: 'P-256' },
  true,
  ['sign', 'verify']
);

const rawPublic = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
const jwkPrivate = await crypto.subtle.exportKey('jwk', keyPair.privateKey);

console.log('=== VAPID Keys untuk Web Push Hava ===\n');
console.log(`VAPID_PUBLIC_KEY=${toBase64Url(rawPublic)}`);
console.log(`VAPID_PRIVATE_KEY=${jwkPrivate.d}`);
console.log(`PUBLIC_VAPID_PUBLIC_KEY=${toBase64Url(rawPublic)}`);
console.log('\nSimpan VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY di hava-backend,');
console.log('dan simpan PUBLIC_VAPID_PUBLIC_KEY di hava-frontend.');
