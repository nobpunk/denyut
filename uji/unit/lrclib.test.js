import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PencariLirik, pilihHasil, Luring, Dibatalkan } from '../../src/main/lrclib.js';

const LAGU = { kunci: 'ayu|lagu pagi|album', judul: 'Lagu Pagi (feat. Budi)', artis: 'Ayu, Budi', album: 'Album', durasi: 200.4 };
const WAKTU = { trackName: 'Lagu Pagi', artistName: 'Ayu', duration: 200, instrumental: false, hasWordSync: false, syncedLyrics: '[00:01.00]Baris karangan satu\n[00:05.00]Baris karangan dua', plainLyrics: 'x' };
const jawab = (status, isi, kepala = {}) => ({ status, ok: status >= 200 && status < 300, headers: new Headers(kepala), json: async () => isi });

function siapkan(urutan) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'denyut-lirik-')); const minta = [], tunggu = []; let t = 1_000_000_000_000;
  const p = new PencariLirik({
    folder, agen: () => 'Denyut/1.0.0 (uji)', sekarang: () => t, tunggu: async (ms, batal) => { if (batal?.aborted) throw new Dibatalkan(); tunggu.push(ms); t += ms; },
    ambil: async (url, o) => { minta.push({ url: new URL(url), agen: o.headers['User-Agent'] }); const j = urutan.length > 1 ? urutan.shift() : urutan[0]; if (j instanceof Error) throw j; return typeof j === 'function' ? j() : j; }
  });
  return { p, minta, tunggu, maju: (ms) => { t += ms; } };
}

test('ketemu lewat /api/get dengan parameter yang benar, lalu tersimpan', async () => {
  const { p, minta } = siapkan([jawab(200, WAKTU)]);
  const h = await p.cari(LAGU);
  assert.equal(h.jenis, 'waktu'); assert.equal(minta.length, 1); assert.equal(minta[0].agen, 'Denyut/1.0.0 (uji)');
  assert.equal(minta[0].url.pathname, '/api/get');
  assert.deepEqual(Object.fromEntries(minta[0].url.searchParams), { track_name: 'Lagu Pagi (feat. Budi)', artist_name: 'Ayu, Budi', album_name: 'Album', duration: '200' });
  assert.deepEqual(await p.cari(LAGU), h); assert.equal(minta.length, 1, 'yang kedua harus dari simpanan');
});

test('404 dilanjutkan ke /api/search dengan judul yang dirapikan', async () => {
  const { p, minta, tunggu } = siapkan([jawab(404, {}), jawab(200, [{ ...WAKTU, duration: 260 }, WAKTU])]);
  assert.equal((await p.cari(LAGU)).jenis, 'waktu');
  assert.equal(minta[1].url.pathname, '/api/search'); assert.deepEqual(Object.fromEntries(minta[1].url.searchParams), { track_name: 'Lagu Pagi', artist_name: 'Ayu' });
  assert.ok(tunggu[0] >= 200, 'ada jeda antar permintaan');
});

test('hasil pencarian: judul, artis, dan selisih durasi paling banyak 2 detik', () => {
  assert.equal(pilihHasil([{ ...WAKTU, duration: 203 }], LAGU), null); assert.ok(pilihHasil([{ ...WAKTU, duration: 202 }], LAGU));
  assert.equal(pilihHasil([{ ...WAKTU, trackName: 'Malam Hari' }], LAGU), null); assert.equal(pilihHasil([{ ...WAKTU, artistName: 'Orang Lain' }], LAGU), null);
  const kata = { ...WAKTU, hasWordSync: true }; assert.equal(pilihHasil([{ ...WAKTU, syncedLyrics: null }, WAKTU, kata], LAGU), kata);
});

test('tidak ada lirik disimpan 7 hari, lalu dicoba lagi', async () => {
  const { p, minta, maju } = siapkan([jawab(404, {}), jawab(200, []), jawab(200, []), jawab(200, WAKTU)]);
  assert.equal((await p.cari(LAGU)).jenis, 'kosong'); assert.equal(minta.length, 3);
  maju(6.9 * 86400e3); assert.equal((await p.cari(LAGU)).jenis, 'kosong'); assert.equal(minta.length, 3);
  maju(0.2 * 86400e3); assert.equal((await p.cari(LAGU)).jenis, 'waktu'); assert.equal(minta.length, 4);
});

test('429 menunggu sesuai Retry-After', async () => {
  const { p, minta, tunggu } = siapkan([jawab(429, {}, { 'retry-after': '20' }), jawab(200, WAKTU)]);
  assert.equal((await p.cari(LAGU)).jenis, 'waktu'); assert.equal(minta.length, 2);
  assert.ok(tunggu.some((x) => x >= 20000 && x <= 26001), String(tunggu));
});

test('internet mati: lirik lama dari simpanan, lagu baru dilaporkan luring dan tidak disimpan sebagai kosong', async () => {
  const putus = new TypeError('fetch failed');
  const { p } = siapkan([jawab(200, WAKTU), putus]);
  await p.cari(LAGU); assert.equal((await p.cari(LAGU)).jenis, 'waktu');
  const lain = { ...LAGU, kunci: 'lain' };
  await assert.rejects(p.cari(lain), Luring); assert.equal(p.dariSimpanan(lain), null);
});

test('instrumental, polos yang punya versi bertanda waktu, dan server rusak', async () => {
  assert.equal((await siapkan([jawab(200, { instrumental: true, duration: 200 })]).p.cari(LAGU)).jenis, 'instrumental');
  assert.equal((await siapkan([jawab(200, { plainLyrics: 'baris karangan', duration: 200 }), jawab(200, [WAKTU])]).p.cari(LAGU)).jenis, 'waktu');
  assert.equal((await siapkan([jawab(200, { plainLyrics: 'baris karangan', duration: 200 }), jawab(200, [])]).p.cari(LAGU)).jenis, 'polos');
  await assert.rejects(siapkan([jawab(500, {})]).p.cari(LAGU), Luring);
});

test('pencarian lama dibatalkan saat lagu berganti', async () => {
  const batal = new AbortController(); const { p } = siapkan([() => { batal.abort(); return jawab(404, {}); }]);
  await assert.rejects(p.cari(LAGU, batal.signal), Dibatalkan); assert.equal(p.dariSimpanan(LAGU), null);
});
