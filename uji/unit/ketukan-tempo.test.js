import test from 'node:test';
import assert from 'node:assert/strict';
import { LAGU, rangkai, Penganalisis } from '../bantu/suara.js';
import { PendeteksiKetukan } from '../../src/shared/ketukan.js';
import { PengolahPita, batasPita, JUMLAH_PITA } from '../../src/shared/pita.js';
import { PembacaTempo, PengukurBunyiBaru } from '../../src/shared/tempo.js';

function jalankan(lagu, detik, { sr = 44100, keras = 0.7, langkah = 0.008 } = {}) {
  const { suara, kick } = rangkai(lagu, detik, sr, keras);
  const an = new Penganalisis(), pita = new PengolahPita(sr), ket = new PendeteksiKetukan(sr), baru = new PengukurBunyiBaru(), tempo = new PembacaTempo();
  const kena = [];
  let pertama = 0, hitungLagi = 1;
  for (let t = langkah; t < detik; t += langkah) {
    const db = an.baca(suara, Math.floor(t * sr));
    pita.olah(db, langkah);
    if (ket.olah(db, t, langkah)) kena.push(t);
    tempo.tambah(t, baru.olah(pita.mentah, t));
    if (t >= hitungLagi) { hitungLagi += 1; if (tempo.hitung() && !pertama) pertama = t; }
  }
  return { kick, kena, bpm: tempo.bpm, yakin: tempo.yakin, pertama, pita };
}

for (const lagu of LAGU) {
  test(`tempo ${lagu.judul} terbaca ${lagu.bpm} BPM`, () => {
    const h = jalankan(lagu, 16);
    assert.ok(Math.abs(h.bpm - lagu.bpm) <= lagu.bpm * 0.02, `terbaca ${h.bpm.toFixed(1)}, seharusnya ${lagu.bpm}`);
    assert.ok(h.pertama <= 11, `baru terbaca di detik ${h.pertama.toFixed(1)}`);
  });
}

test('ketukan bas terdeteksi dan jedanya di bawah 0,1 detik', () => {
  for (const lagu of [LAGU[2], LAGU[3], LAGU[6], LAGU[1]]) {
    const h = jalankan(lagu, 12);
    const kick = h.kick.filter((k) => k > 1 && k < 11.7);
    const jeda = kick.map((k) => h.kena.map((x) => x - k).find((d) => d >= -0.005 && d < 0.15)).filter((d) => d !== undefined);
    // Pola yang rapat kadang berjarak di bawah 200 ms, dan itu memang sengaja dilewati.
    const layak = kick.filter((k, i) => i === 0 || k - kick[i - 1] >= 0.21).length;
    assert.ok(jeda.length >= layak * 0.93, `${lagu.judul}: ${jeda.length} dari ${layak} ketukan`);
    assert.ok(Math.max(...jeda) < 0.1, `${lagu.judul}: jeda terlama ${(Math.max(...jeda) * 1000).toFixed(0)} ms`);
  }
});

test('hening tidak menghasilkan ketukan atau tempo', () => {
  const an = new Penganalisis(), ket = new PendeteksiKetukan(44100), pita = new PengolahPita(44100), tempo = new PembacaTempo(), baru = new PengukurBunyiBaru();
  const sepi = new Float32Array(44100 * 9);
  let n = 0;
  for (let t = 0.05; t < 9; t += 0.008) { const db = an.baca(sepi, Math.floor(t * 44100)); pita.olah(db, 0.008); n += ket.olah(db, t, 0.008) ? 1 : 0; tempo.tambah(t, baru.olah(pita.mentah, t)); }
  assert.equal(n, 0); assert.equal(tempo.hitung(), 0); assert.equal(pita.hening, true);
  assert.ok(pita.nilai.every((v) => v >= 0 && v < 0.05));
});

test('volume Spotify kecil tetap menghasilkan gerakan dan tempo yang sama', () => {
  const keras = jalankan(LAGU[2], 14), pelan = jalankan(LAGU[2], 14, { keras: 0.05 });
  assert.ok(Math.abs(keras.bpm - pelan.bpm) < 1.5, `${keras.bpm} lawan ${pelan.bpm}`);
  assert.ok(Math.abs(keras.kena.length - pelan.kena.length) <= 2, `${keras.kena.length} lawan ${pelan.kena.length} ketukan`);
  const rata = (p) => p.nilai.reduce((a, b) => a + b, 0) / JUMLAH_PITA;
  assert.ok(rata(pelan.pita) > rata(keras.pita) * 0.7, `${rata(pelan.pita).toFixed(2)} lawan ${rata(keras.pita).toFixed(2)}`);
});

test('hasil sama di perangkat 48 kHz', () => {
  const h = jalankan(LAGU[3], 14, { sr: 48000 });
  assert.ok(Math.abs(h.bpm - 112) < 2.3, String(h.bpm));
});

test('ada 48 pita, berurutan, dan tidak ada yang kosong', () => {
  for (const sr of [44100, 48000, 96000]) {
    const b = batasPita(sr);
    assert.equal(b.length, 48);
    assert.ok(b.every(([x, y]) => y > x));
    assert.ok(b.every(([x], i) => i === 0 || x >= b[i - 1][0]));
  }
});
