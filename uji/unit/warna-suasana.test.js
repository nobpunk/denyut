import test from 'node:test';
import assert from 'node:assert/strict';
import { lingkaranWarna, bacaWarna, kontras, terang, hexKeRgb, rgbKeOklch, oklchKeHex, terangkan, gelapLatar, timpa, TEKS, LATAR, TINTA, KRIM } from '../../src/shared/warna.js';
import { pilihSuasana, PemilihSuasana, SUASANA, GERHANA, KABUT, BARA, TANAH_MERAH, AIR_PASANG, JALAN_MALAM, OMBAK, COVER_HIDUP } from '../../src/shared/suasana.js';

/** Cover tiruan: daftar [warna, porsi]. */
const cover = (...isi) => { const px = []; for (const [hex, porsi] of isi) { const [r, g, b] = hexKeRgb(hex); for (let i = 0; i < porsi * 40; i++) px.push(r, g, b, 255); } return Uint8Array.from(px); };

test('kontras sesuai rumus WCAG', () => {
  assert.equal(kontras('#ffffff', '#000000').toFixed(0), '21');
  assert.equal(kontras('#777777', '#ffffff').toFixed(2), '4.48');
});

test('bolak-balik OKLCH tidak mengubah warna', () => {
  for (const h of ['#c0281c', '#7fc4b8', '#123456', '#f1dcc0', '#00ff88']) assert.equal(oklchKeHex(rgbKeOklch(...hexKeRgb(h))), h);
});

test('urutan byte BGR dari nativeImage dibaca benar', () => {
  const rgb = bacaWarna(cover(['#c0281c', 100])), bgr = bacaWarna(cover(['#1c28c0', 100]), { bgr: true });
  assert.equal(rgb.jenis, 'merah'); assert.equal(bgr.jenis, 'merah'); assert.equal(rgb.aksen, bgr.aksen);
});

test('jenis warna cover dikenali', () => {
  const kasus = [
    ['gelap', cover(['#050505', 95], ['#c0281c', 5])], ['hitam-putih', cover(['#ffffff', 50], ['#111111', 50])],
    ['hitam-putih', cover(['#e0e0e0', 40], ['#8a8a8a', 30], ['#1a1a1a', 30])], ['pucat', cover(['#efefef', 80], ['#bdbdbd', 20])], ['pucat', cover(['#cfd8d4', 60], ['#a9bab4', 40])],
    ['merah', cover(['#b3261e', 60], ['#1a0c0a', 40])], ['oranye', cover(['#ff8412', 70], ['#ffffff', 30])],
    ['cokelat', cover(['#6d4424', 70], ['#2d1c10', 30])], ['kuning', cover(['#e2b22c', 60], ['#1b160a', 40])],
    ['biru-gelap', cover(['#122a5e', 70], ['#0a1430', 30])], ['laut', cover(['#1f8a5b', 100])], ['lain', cover(['#7b3fb0', 100])]
  ];
  for (const [jenis, px] of kasus) assert.equal(bacaWarna(px).jenis, jenis);
});

test('aksen selalu terang, tidak neon, dan terbaca', () => {
  for (const h of ['#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#00ffff', '#ffff00', '#123456', '#5a1a1a', '#0b3d2e', '#888888', '#000000', '#ffffff']) {
    const a = bacaWarna(cover([h, 60], ['#101010', 40])).aksen, w = rgbKeOklch(...hexKeRgb(a));
    assert.ok(kontras(a, LATAR) >= 4.5, `${h} -> ${a}`);
    assert.ok(kontras(TINTA, a) >= 4.5, `ikon di atas ${a}`);
    assert.ok(w.C <= 0.14, `${a} terlalu jenuh`);
  }
  assert.equal(bacaWarna(cover(['#ffffff', 50], ['#000000', 50])).aksen, KRIM);
});

test('aksen diterangkan kalau latarnya membuat kontras kurang dari 4,5', () => {
  for (const latar of ['#4a4a4a', '#5b2a20', '#2b4a46', '#505a20']) {
    const a = terangkan('#c07050', latar);
    assert.ok(kontras(a, latar) >= 4.5, `${latar} -> ${a} ${kontras(a, latar).toFixed(2)}`);
  }
  assert.equal(terangkan('#ffcb6e', LATAR), '#ffcb6e');
});

test('latar dari cover putih digelapkan sampai teks terbaca', () => {
  const g = gelapLatar('#ffffff', 0.5);
  assert.ok(g > 0.5); assert.ok(kontras(TEKS, timpa('#ffffff', LATAR, g)) >= 4.5);
  assert.equal(gelapLatar('#301010', 0.5), 0.5);
  assert.ok(terang(timpa('#ffffff', '#000000', 0.5)) < 0.25);
});

test('aturan suasana otomatis', () => {
  assert.equal(pilihSuasana('gelap', 128), GERHANA); assert.equal(pilihSuasana('hitam-putih', 70), GERHANA);
  assert.equal(pilihSuasana('pucat', 80), KABUT); assert.equal(pilihSuasana('pucat', 90), COVER_HIDUP);
  assert.equal(pilihSuasana('merah', 120), BARA); assert.equal(pilihSuasana('oranye', 140), BARA);
  assert.equal(pilihSuasana('merah', 119), TANAH_MERAH); assert.equal(pilihSuasana('cokelat', 140), TANAH_MERAH); assert.equal(pilihSuasana('oranye', 90), COVER_HIDUP);
  assert.equal(pilihSuasana('kuning', 100), AIR_PASANG);
  assert.equal(pilihSuasana('biru-gelap', 100), JALAN_MALAM); assert.equal(pilihSuasana('biru-gelap', 99), OMBAK);
  assert.equal(pilihSuasana('laut', 100), OMBAK); assert.equal(pilihSuasana('lain', 100), COVER_HIDUP);
  assert.deepEqual(SUASANA.map((s) => s.nama), ['Tanah Merah', 'Kabut', 'Bara', 'Jalan Malam', 'Air Pasang', 'Gerhana', 'Ombak', 'Cover Hidup', 'Video', 'Kota Malam']);
});

test('sebelum tempo terbaca suasana dipilih dari warna saja', () => {
  assert.equal(pilihSuasana('pucat'), KABUT); assert.equal(pilihSuasana('merah'), BARA); assert.equal(pilihSuasana('biru-gelap'), JALAN_MALAM);
});

test('suasana berganti paling banyak sekali per lagu', () => {
  const p = new PemilihSuasana();
  assert.equal(p.mulai('merah'), BARA); assert.equal(p.tempoTerbaca(96), TANAH_MERAH);
  assert.equal(p.tempoTerbaca(140), TANAH_MERAH); assert.equal(p.warnaBaru('kuning'), TANAH_MERAH);
  assert.equal(p.mulai('merah', 96), TANAH_MERAH, 'tempo yang sudah pernah dibaca langsung dipakai'); assert.equal(p.tempoTerbaca(150), TANAH_MERAH);
  p.mulai('gelap'); assert.equal(p.warnaBaru('kuning'), AIR_PASANG);
  p.mulai(null, 96); assert.equal(p.warnaBaru('merah'), TANAH_MERAH, 'cover datang belakangan, tempo sudah diketahui'); assert.equal(p.warnaBaru('kuning'), TANAH_MERAH);
  p.mulai(null); p.tempoTerbaca(130); assert.equal(p.warnaBaru('merah'), BARA);
});

test('palet cahaya: tiga warna terang yang berbeda, dan lingkarannya mulus', () => {
  for (const c of [cover(['#b3261e', 40], ['#1f5fa8', 40], ['#e2b22c', 20]), cover(['#0b3d2e', 100]), cover(['#ffffff', 50], ['#101010', 50])]) {
    const { palet } = bacaWarna(c); assert.equal(palet.length, 3); assert.equal(new Set(palet).size, 3, palet.join(' ')); assert.ok(palet.every((h) => rgbKeOklch(...hexKeRgb(h)).L >= 0.68), palet.join(' '));
    const l = lingkaranWarna(palet, 36).map((h) => hexKeRgb(h)); assert.equal(l.length, 36); l.forEach((a, i) => { const b = l[(i + 1) % 36]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 75, 'loncatan warna di ' + i); });
  }
});
