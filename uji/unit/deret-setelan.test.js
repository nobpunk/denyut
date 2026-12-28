import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Deret } from '../../src/shared/deret.js';
import { rapikanSetelan, PINTASAN_BAWAAN } from '../../src/shared/setelan.js';
import { uraiTautan } from '../../src/shared/tautan.js';
import { Riwayat, IngatanLagu } from '../../src/main/riwayat.js';
import { Simpanan } from '../../src/main/simpanan.js';

const L = (k) => ({ kunci: k, judul: k }); const peta = (d) => Object.fromEntries(d.tampil().map((x) => [x.jarak, x.kunci]));

test('deret cover: yang baru diputar di kiri, yang lama mengisi kanan', () => {
  const d = new Deret(['f', 'e', 'd', 'c', 'b', 'a'].map(L)); d.masuk(L('g'));
  assert.deepEqual(peta(d), { 0: 'g', '-1': 'f', '-2': 'e', '-3': 'd', 1: 'a', 2: 'b', 3: 'c' });
});

test('berikut bergeser ke kiri, sebelum bergeser ke kanan', () => {
  const d = new Deret(['c', 'b', 'a'].map(L)); d.masuk(L('d')); d.masuk(L('e'));
  assert.equal(peta(d)[0], 'e'); assert.equal(peta(d)[-1], 'd');
  d.masuk(L('d')); assert.equal(peta(d)[0], 'd'); assert.equal(peta(d)[1], 'e'); assert.equal(peta(d)[-1], 'c');
  d.masuk(L('e')); assert.equal(peta(d)[0], 'e'); assert.equal(peta(d)[-1], 'd');
});

test('deret sedikit lagu tidak pernah menampilkan lagu dobel', () => {
  for (let n = 1; n <= 9; n++) { const d = new Deret(); for (let i = 0; i < n; i++) d.masuk(L('l' + i)); const t = d.tampil(); assert.equal(new Set(t.map((x) => x.kunci)).size, t.length); assert.equal(new Set(t.map((x) => x.jarak)).size, t.length); assert.equal(t.length, Math.min(7, n)); }
  assert.deepEqual(new Deret().tampil(), []);
  const d = new Deret(); for (let i = 0; i < 400; i++) d.masuk(L('x' + (i * 7) % 31)); assert.ok(d.isi.length <= 13); assert.equal(new Set(d.isi.map((x) => x.kunci)).size, d.isi.length);
});

test('pengaturan rusak atau di luar batas dibetulkan', () => {
  const b = rapikanSetelan(null); assert.equal(b.mode, 'cover'); assert.equal(b.cahaya, 75); assert.equal(b.gelap, 0.5); assert.equal(b.pintasan, PINTASAN_BAWAAN); assert.equal(b.sembunyiPenuh, true);
  const r = rapikanSetelan({ mode: 'x', beat: 9, lirik: -1, gelap: 'a', cahaya: NaN, kunci: { nyala: true, suasana: 12 }, layar: { utama: '../x', cahaya: 'semua', bar: '123' }, kontak: 'a\nb(c)' });
  assert.deepEqual([r.mode, r.beat, r.lirik, r.gelap, r.cahaya], ['cover', 2, 0.7, 0.5, 75]); assert.deepEqual(r.kunci, { nyala: false, suasana: null });
  assert.deepEqual(r.layar, { utama: 'utama', cahaya: 'semua', bar: '123' }); assert.equal(r.kontak, 'abc'); assert.deepEqual(rapikanSetelan(r), r);
});

test('riwayat dan ingatan per lagu tersimpan dan terbaca lagi', () => {
  const f = fs.mkdtempSync(path.join(os.tmpdir(), 'denyut-simpan-'));
  const r = new Riwayat(f); for (let i = 0; i < 40; i++) r.tambah({ kunci: 'k' + i, judul: 'J' + i, artis: 'A', album: '', durasi: 1, sampul: null }); r.tambah({ kunci: 'k20', judul: 'J20', artis: 'A', album: '', durasi: 1, sampul: null }); r.simpanan.tuntaskan();
  const r2 = new Riwayat(f); assert.equal(r2.daftar.length, 30); assert.equal(r2.daftar[0].kunci, 'k20'); assert.equal(r2.daftar[1].kunci, 'k39');
  const g = new IngatanLagu(f); g.ubah('a', { geser: 0.3, suasana: 2 }); g.ubah('a', { bpm: 120 }); g.ubah('__proto__', { geser: 1 }); g.simpanan.tuntaskan();
  const g2 = new IngatanLagu(f); assert.deepEqual(g2.ambil('a'), { geser: 0.3, suasana: 2, video: null, bpm: 120 }); assert.deepEqual(g2.ambil('tidak ada'), { geser: 0, suasana: null, video: null, bpm: 0 });
  g2.ubah('a', { geser: 0, suasana: null, bpm: null }); assert.equal(Object.hasOwn(g2.simpanan.data.lagu, 'a'), false);
});

test('berkas pengaturan rusak tidak membuat aplikasi gagal', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'denyut-rusak-')), 's.json'); fs.writeFileSync(f, '{"mode": "li');
  const s = new Simpanan(f, rapikanSetelan); assert.equal(s.data.mode, 'cover'); assert.ok(fs.existsSync(f + '.rusak')); s.data.mode = 'kerja'; s.tandai(); s.tuntaskan(); assert.equal(new Simpanan(f, rapikanSetelan).data.mode, 'kerja');
});

test('tautan Spotify yang disalin dikenali, yang lain ditolak', () => {
  const id = 'DenyutUji0000000000001';
  for (const t of [`https://open.spotify.com/playlist/${id}?si=abc`, `https://open.spotify.com/intl-id/playlist/${id}`, `spotify:playlist:${id}`, `  https://open.spotify.com/playlist/${id}  `]) assert.deepEqual(uraiTautan(t), { jenis: 'playlist', id }, t);
  for (const t of ['', null, 'halo', `https://jahat.com/playlist/${id}`, 'https://open.spotify.com/playlist/../../x', `https://open.spotify.com.jahat.com/playlist/${id}`, `spotify:playlist:${id}" & calc`, `javascript:${id}`]) assert.equal(uraiTautan(t), null, String(t));
  const r = rapikanSetelan({ tautan: [{ jenis: 'playlist', id, nama: 'Pagi' }, { jenis: 'x', id }, { jenis: 'album', id: '../..' }, null] }); assert.deepEqual(r.tautan, [{ jenis: 'playlist', id, nama: 'Pagi' }]);
});

test('setelan pulau, panel, dan menepi dirapikan, dan setelan versi lama tetap terbaca', () => {
  const lama = rapikanSetelan({ mode: 'lirik', barKecil: true, layar: { utama: 'utama', cahaya: 'ikut', bar: 'ikut' }, sudahKenal: true });
  assert.deepEqual([lama.panel, lama.menepi, lama.pulau, lama.mode], [{ daftar: false, suasana: false }, true, { letak: 'atas', x: 0.5, lirik: false }, 'lirik'], 'mulai dari tampilan yang bersih');
  const r = rapikanSetelan({ panel: { daftar: true, suasana: 'ya' }, menepi: false, pulau: { letak: 'samping', x: 7, lirik: 1 } }); assert.deepEqual([r.panel, r.menepi, r.pulau], [{ daftar: true, suasana: false }, false, { letak: 'atas', x: 0.5, lirik: false }]);
  const s = rapikanSetelan({ pulau: { letak: 'bawah', x: 0.25, lirik: true } }); assert.deepEqual(s.pulau, { letak: 'bawah', x: 0.25, lirik: true }); assert.deepEqual(rapikanSetelan(s), s);
});
