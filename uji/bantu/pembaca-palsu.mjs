// "Spotify tiruan" untuk uji: berbicara dengan bahasa yang sama seperti pembaca-lagu.exe, tanpa menyentuh Spotify yang asli.
// Isi lagunya tujuh lagu contoh dari prototipe. Keadaan bisa diubah dari uji lewat berkas DENYUT_PALSU (JSON).
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const folder = process.argv[process.argv.indexOf('--covers') + 1];
const s = { jalan: true, sesi: true, main: true, i: 5, pos: 0, acak: false, ulang: 'none', volume: 0.7, penuh: null, lagu: [], ...JSON.parse(fs.readFileSync(process.env.DENYUT_PALSU, 'utf8')) };
const kirim = (type, isi = {}) => process.stdout.write(JSON.stringify({ type, ...isi }) + '\n');
let sejak = Date.now(), laporan = 0;
const posisi = () => (s.main ? s.pos + (Date.now() - sejak) / 1000 : s.pos);
const tetapkan = (p) => { s.pos = p; sejak = Date.now(); };
const catatSampul = (l) => { if (!l.berkas) return null; const id = createHash('sha256').update(l.berkas).digest('hex').slice(0, 24), ke = path.join(folder, id + '.png'); fs.mkdirSync(folder, { recursive: true }); if (!fs.existsSync(ke)) fs.copyFileSync(l.berkas, ke); return { id, path: ke, width: 300, height: 300 }; };
const lagu = (sampul) => { const l = s.lagu[s.i]; kirim('track', { title: l.judul, artist: l.artis, album: l.album ?? '', albumArtist: l.artis, trackNumber: s.i + 1, cover: sampul ? catatSampul(l) : null }); };
const status = () => kirim('playback', { status: s.main ? 'playing' : 'paused', shuffle: s.acak, repeat: s.ulang, can: { play: true, pause: true, next: true, previous: true, seek: true, shuffle: true, repeat: true, ...(s.bisa || {}) } });
const waktu = () => { laporan = Date.now(); kirim('timeline', { position: posisi(), duration: s.lagu[s.i].durasi, updatedAt: Date.now() - 2, seenAt: Date.now() }); };
const volume = () => kirim('volume', { available: true, volume: s.volume, muted: false, onDefaultDevice: true });
const penuh = () => kirim('fullscreen', s.penuh ? { active: true, ...s.penuh } : { active: false });
// Urutannya sama dengan Spotify asli: posisi lagu baru datang sedikit sebelum judulnya, cover menyusul.
const ganti = (i) => { s.i = (i + s.lagu.length) % s.lagu.length; tetapkan(0); waktu(); setTimeout(() => { lagu(false); setTimeout(() => { lagu(true); waktu(); }, 40); }, 60); };
function mulai() { kirim('session', { active: s.sesi }); if (!s.sesi) return; lagu(false); setTimeout(() => lagu(true), 40); status(); waktu(); volume(); }

kirim('ready', { version: 'palsu', pid: process.pid }); kirim('app', { running: s.jalan }); penuh(); mulai();
setInterval(() => { if (!s.sesi) return; if (s.main && posisi() >= s.lagu[s.i].durasi) { ganti(s.ulang === 'track' ? s.i : s.i + 1); return; } if (Date.now() - laporan > 4500) waktu(); }, 100);

const PERINTAH = {
  play: () => { if (!s.main) { sejak = Date.now(); s.main = true; } status(); waktu(); }, pause: () => { tetapkan(posisi()); s.main = false; status(); waktu(); },
  next: () => ganti(s.i + 1), previous: () => (posisi() > 3 ? (tetapkan(0), waktu()) : ganti(s.i - 1)), seek: (c) => { tetapkan(c.position); waktu(); },
  shuffle: (c) => { s.acak = c.on; status(); }, repeat: (c) => { s.ulang = c.mode; status(); }, volume: (c) => { s.volume = c.value; volume(); }, bottom: () => {}, overDesktop: () => {}, watch: () => {}, refresh: () => mulai(),
  // khusus uji
  uji: (c) => { const lama = { ...s }; Object.assign(s, c.isi); if ('jalan' in c.isi) kirim('app', { running: s.jalan }); if ('sesi' in c.isi && s.sesi !== lama.sesi) mulai(); if ('penuh' in c.isi) penuh(); if ('i' in c.isi) ganti(s.i); if ('desktop' in c.isi) kirim('desktop', { shown: c.isi.desktop }); if ('tampak' in c.isi) kirim('exposed', { visible: c.isi.tampak, any: c.isi.ada ?? c.isi.tampak }); }
};
createInterface({ input: process.stdin }).on('line', (b) => { const c = JSON.parse(b); PERINTAH[c.cmd]?.(c); kirim('reply', { id: c.id, ok: c.cmd in PERINTAH }); }).on('close', () => process.exit(0));
