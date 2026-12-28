import test from 'node:test';
import assert from 'node:assert/strict';
import { JamLagu } from '../../src/shared/jam-lagu.js';
import { fit } from '../../src/shared/ukuran.js';

const buat = () => { let t = 1_000_000; const jam = new JamLagu(() => t); return { jam, maju: (d) => { t += d * 1000; }, set: (v) => { t = v; }, get t() { return t; } }; };

test('skala layar sama dengan fungsi fit di prototipe', () => {
  assert.equal(fit(1440, 800), 1);
  assert.equal(fit(1366, 768), 0.95);
  assert.equal(fit(1920, 1080), 1.33);
  assert.equal(fit(2560, 1440), 1.78);
  assert.equal(fit(800, 600), 0.78);
  assert.equal(fit(7680, 4320), 2.4);
  assert.equal(fit(0, 0), 1);
});

test('posisi dihitung sendiri di antara dua laporan Windows', () => {
  const u = buat();
  u.jam.terima({ position: 30, duration: 200, updatedAt: u.t }); u.jam.ubahJalan(true);
  u.maju(2.5); assert.ok(Math.abs(u.jam.detik() - 32.5) < 0.001);
  u.maju(2); assert.ok(Math.abs(u.jam.detik() - 34.5) < 0.001);
});

test('selisih kecil dibetulkan pelan-pelan dan waktu tidak pernah mundur', () => {
  for (const meleset of [-0.6, -0.2, 0.2, 0.6]) {
    const u = buat();
    u.jam.ubahJalan(true); u.jam.terima({ position: 10, duration: 200, updatedAt: u.t }, true);
    u.maju(4.5);
    const lama = u.jam.detik();
    u.jam.terima({ position: 14.5 + meleset, duration: 200, updatedAt: u.t });
    assert.ok(Math.abs(u.jam.detik() - lama) < 0.001, 'tidak boleh melompat saat laporan datang');
    let sebelum = u.jam.detik();
    for (let i = 0; i < 600; i++) { u.maju(1 / 60); const s = u.jam.detik(); assert.ok(s >= sebelum - 1e-9, 'waktu mundur'); sebelum = s; }
    assert.ok(Math.abs(u.jam.detik() - (24.5 + meleset)) < 0.01, 'harus sudah menyatu setelah 10 detik');
  }
});

test('lagu digeser langsung diikuti', () => {
  const u = buat();
  u.jam.ubahJalan(true); u.jam.terima({ position: 10, duration: 200, updatedAt: u.t }, true);
  u.maju(1); u.jam.terima({ position: 120, duration: 200, updatedAt: u.t });
  assert.ok(Math.abs(u.jam.detik() - 120) < 0.001);
});

test('melanjutkan lagu setelah lama dijeda tidak membuat posisi melompat', () => {
  const u = buat();
  u.jam.terima({ position: 50, duration: 200, updatedAt: u.t });
  u.maju(4.4); u.jam.ubahJalan(true); // laporan terakhir dibuat 4,4 detik lalu, waktu masih dijeda
  assert.ok(Math.abs(u.jam.detik() - 50) < 0.001);
  u.maju(1); assert.ok(Math.abs(u.jam.detik() - 51) < 0.001);
  u.jam.terima({ position: 50.98, duration: 200, updatedAt: u.t }); u.maju(1);
  assert.ok(Math.abs(u.jam.detik() - 52) < 0.03);
});

test('dijeda berhenti di tempat, dan posisi tidak melewati durasi', () => {
  const u = buat();
  u.jam.ubahJalan(true); u.jam.terima({ position: 195, duration: 200, updatedAt: u.t }, true);
  u.maju(2); u.jam.ubahJalan(false); u.maju(60); assert.ok(Math.abs(u.jam.detik() - 197) < 0.001);
  u.jam.ubahJalan(true); u.maju(60); assert.equal(u.jam.detik(), 200);
});

test('jam laporan yang sedikit di depan jam kita tidak merusak posisi', () => {
  const u = buat();
  u.jam.ubahJalan(true); u.jam.terima({ position: 5, duration: 200, updatedAt: u.t + 40 }, true);
  assert.ok(Math.abs(u.jam.detik() - 5) < 0.001);
});

test('aplikasi dibuka di tengah lagu: posisi langsung benar walau laporan terakhir sudah 4 detik lalu', () => {
  const u = buat(); u.maju(100);
  u.jam.ubahJalan(true, 0); u.jam.terima({ position: 60, duration: 200, updatedAt: u.t - 4000 });
  assert.ok(Math.abs(u.jam.detik() - 64) < 0.001, String(u.jam.detik()));
});
