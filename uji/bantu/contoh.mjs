// Tujuh lagu contoh dari prototipe beserta lirik karangannya, dan server LRCLIB tiruan yang menyajikannya.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { AKAR } from './jalankan.mjs';
import { kunciLagu } from '../../src/shared/teks.js';

import { LAGU } from './suara.js';

export function laguPrototipe() {
  const artis = ['Rimba Kota', 'Selasar Utara', 'Dua Arang', 'Motor Tua', 'Kayu Karat', 'Lampu Teras', 'Sinyal Pantai'];
  const baris = ['Kota terjaga di balik kaca', 'Lampu merah berganti biru', 'Langkah kecil di jalan basah',
    'Kita menghitung cahaya', 'Pagi merapat ke jendela', 'Dua bayang mulai bergerak', 'Di ujung gang ada nada', 'Kota kembali bersuara'];
  return LAGU.map(({ judul, bpm }, i) => ({
    judul, artis: artis[i], album: '', durasi: 41, bpm,
    berkas: path.join(AKAR, 'src', 'ui', 'aset', 'suasana', 's' + i + '.jpg'),
    lirik: baris.map((teks, b) => ({ t: b * 8 * 60 / bpm, teks }))
  }));
}
const cap = (t) => `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`;

export async function serverLirik(lagu, ubah = (r) => r) {
  const minta = [];
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), judul = u.searchParams.get('track_name'), l = lagu.find((x) => x.judul === judul); minta.push({ jalur: u.pathname, judul, agen: q.headers['user-agent'] });
    const dasar = l?.lirik ? { trackName: l.judul, artistName: l.artis, duration: Math.round(l.durasi), instrumental: false, hasWordSync: false, syncedLyrics: l.lirik.map((b) => cap(b.t) + b.teks).join('\n'), plainLyrics: l.lirik.map((b) => b.teks).join('\n') } : null;
    const isi = l ? ubah(dasar, l) : null, ada = !!isi && !u.pathname.endsWith('search');
    r.writeHead(ada || u.pathname.endsWith('search') ? 200 : 404, { 'content-type': 'application/json' }); r.end(JSON.stringify(ada ? isi : u.pathname.endsWith('search') ? (isi ? [isi] : []) : { statusCode: 404 }));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { asal: `http://127.0.0.1:${s.address().port}`, minta, tutup: () => s.close() };
}

/** Menyiapkan folder data berisi riwayat, dan pembaca palsu yang memutar lagu ke-i. */
export function siapkanPalsu(lagu, awal = {}, riwayat = []) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'denyut-uji-')), berkas = path.join(data, 'palsu.json');
  fs.writeFileSync(berkas, JSON.stringify({ lagu, ...awal })); process.env.DENYUT_PALSU = berkas;
  const sampul = (l) => { if (!l.berkas) return null; const id = createHash('sha256').update(l.berkas).digest('hex').slice(0, 24); fs.mkdirSync(path.join(data, 'sampul'), { recursive: true }); fs.copyFileSync(l.berkas, path.join(data, 'sampul', id + '.png')); return id; };
  if (riwayat.length) fs.writeFileSync(path.join(data, 'riwayat.json'), JSON.stringify({ lagu: riwayat.map((l) => ({ kunci: kunciLagu({ title: l.judul, artist: l.artis, album: l.album }), judul: l.judul, artis: l.artis, album: l.album, durasi: l.durasi, sampul: sampul(l) })) }));
  return { data, pembaca: [process.execPath, path.join(AKAR, 'uji', 'bantu', 'pembaca-palsu.mjs')] };
}
