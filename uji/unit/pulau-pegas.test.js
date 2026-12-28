import test from 'node:test';
import assert from 'node:assert/strict';
import { Pegas, Pegaspegas } from '../../src/shared/pegas.js';
import { keadaanPulau, ukuranPulau, skalaPulau, kotakPulau, letakPulau, PENUH } from '../../src/shared/pulau.js';
import { fit } from '../../src/shared/ukuran.js';

const jalan = (p, detik, dt = 1 / 60) => { const x = []; for (let t = 0; t < detik; t += dt) { p.langkah(dt); x.push(p.x); } return x; };

test('pegas sampai tepat di tujuan lalu diam', () => {
  const p = new Pegas(100); p.tuju = 400; const x = jalan(p, 1.2); assert.equal(p.x, 400); assert.equal(p.diam, true); assert.equal(p.langkah(1 / 60), false);
  assert.ok(Math.max(...x) < 400 + 300 * 0.05, `memantul terlalu jauh: ${Math.max(...x)}`); assert.ok(x[11] > 250, `terlalu lambat: ${x[11]} setelah 0,2 detik`);
});

test('pegas tidak patah saat tujuannya berubah di tengah jalan', () => {
  const p = new Pegas(0); p.tuju = 300; jalan(p, 0.1); const sebelum = p.v; p.tuju = 0; p.langkah(1 / 240);
  assert.ok(sebelum > 0 && p.v > sebelum * 0.4, 'kecepatannya harus terbawa'); jalan(p, 1.5); assert.equal(p.x, 0);
});

test('pegas tetap stabil walau satu gambar terlambat lama', () => {
  for (const kaku of [120, 300, 900]) { const p = new Pegas(0, { kaku }); p.tuju = 100; for (const dt of [0.05, 0.5, 0.001, 0.25, 0.05]) { p.langkah(dt); assert.ok(Number.isFinite(p.x) && Math.abs(p.x) < 200, `${kaku}: ${p.x}`); } }
});

test('sekumpulan pegas bergerak bersama', () => {
  const s = new Pegaspegas({ w: 10, h: 10 }, { h: { redam: 1 } }); s.menuju({ w: 50, h: 20, tidakAda: 3 }); assert.equal(s.diam, false); for (let i = 0; i < 90; i++) s.langkah(1 / 60);
  assert.deepEqual(s.kini, { w: 50, h: 20 }); s.menuju({ w: 5 }); s.langsung(); assert.deepEqual(s.kini, { w: 5, h: 20 });
});

const s = (isi = {}) => ({ melayang: false, disentuh: false, adaLagu: true, pesan: '', baruGanti: false, main: true, lamaJeda: false, mode: 'cover', lirik: '', ...isi });

test('bentuk pulau mengikuti keadaan', () => {
  assert.equal(keadaanPulau(s({ adaLagu: false })), 'hilang'); assert.equal(keadaanPulau(s({ adaLagu: false, pesan: 'x' })), 'pesan');
  assert.equal(keadaanPulau(s({ disentuh: true, pesan: 'x', baruGanti: true })), 'penuh'); assert.equal(keadaanPulau(s({ pesan: 'x', baruGanti: true })), 'pesan'); assert.equal(keadaanPulau(s({ baruGanti: true, lirik: 'a' })), 'lagu');
});

test('di desktop pulau melengkapi isi tengah layar', () => {
  assert.equal(keadaanPulau(s({ lirik: 'la la' })), 'lirik'); assert.equal(keadaanPulau(s()), 'kecil', 'jeda musik tanpa lirik'); assert.equal(keadaanPulau(s({ lirik: 'la la', main: false })), 'kecil');
  assert.equal(keadaanPulau(s({ mode: 'lirik', lirik: 'la la' })), 'lagu', 'liriknya sudah besar di tengah'); assert.equal(keadaanPulau(s({ mode: 'kerja' })), 'lagu');
});

test('saat melayang pulau kecil, dan mengecil lagi kalau lama dijeda', () => {
  const m = (isi) => keadaanPulau(s({ melayang: true, ...isi })); assert.equal(m({ mode: 'kerja' }), 'kecil'); assert.equal(m({ lirik: 'la la' }), 'lirik');
  assert.equal(m({ main: false }), 'kecil'); assert.equal(m({ main: false, lamaJeda: true, lirik: 'la la' }), 'titik'); assert.equal(m({ main: false, lamaJeda: true, disentuh: true }), 'penuh');
});

test('isi pulau selalu muat di dalamnya', () => {
  for (const nama of ['penuh', 'pesan', 'lagu', 'lirik', 'kecil', 'titik', 'hilang']) for (const lebar of [0, 80, 300, 5000]) {
    const u = ukuranPulau(nama, { lebar, tinggi: 60 }); assert.ok(u.w <= 600 && u.h <= PENUH.h && u.r <= u.h / 2 + 0.01, nama); assert.ok(u.cx >= 0 && u.cy >= 0 && u.cx + u.cs <= u.w && u.cy + u.cs <= u.h, `cover keluar: ${nama}`); assert.ok(u.gy > 0 && u.gy < u.h, nama);
  }
  assert.ok(ukuranPulau('lirik', { lebar: 300 }).w > ukuranPulau('lirik', { lebar: 100 }).w, 'melebar mengikuti liriknya');
});

test('jendela pulau tetap di dalam layar di semua ukuran', () => {
  for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1440], [3840, 2160], [1280, 720]]) for (const letak of ['atas', 'bawah']) for (const x of [0, 0.2, 0.5, 1]) {
    const area = { x: -w, y: 40, width: w, height: h - 88 }, q = kotakPulau(area, skalaPulau(fit(w, h)), { letak, x }); assert.ok(q.x >= area.x && q.x + q.width <= area.x + w && q.y >= area.y && q.y + q.height <= area.y + area.height, JSON.stringify(q)); assert.equal(q.y === area.y, letak === 'atas');
  }
});

test('pulau yang digeser menempel ke tengah dan bolak-balik ke tempat yang sama', () => {
  const area = { x: 0, y: 0, width: 2560, height: 1440 }, lebar = kotakPulau(area, 1.42).width; assert.equal(letakPulau(area, lebar, 1290), 0.5); assert.equal(letakPulau(area, lebar, -500) * 2560 >= lebar / 2 - 1, true);
  const x = letakPulau(area, lebar, 800), q = kotakPulau(area, 1.42, { x }); assert.ok(Math.abs(q.x + q.width / 2 - 800) <= 1, String(q.x + q.width / 2));
});
