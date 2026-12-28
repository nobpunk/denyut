// Interaksi dengan bilah desktop dan geometri panggung baru. Pemutaran pengguna tidak disentuh.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { jalankan, tidur } from '../bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from '../bantu/contoh.mjs';
import { rapikanSetelan } from '../../src/shared/setelan.js';
import { KOTA } from '../../src/shared/suasana.js';

const lagu = laguPrototipe().map(l => ({ ...l, durasi: 180 }));
let d, lrc, u, p;
before(async () => {
  lrc = await serverLirik(lagu);
  p = siapkanPalsu(lagu, { i: 0, pos: 12 }, lagu.slice(1));
  d = await jalankan({ ...p, lrclib: lrc.asal, diam: true, layar: process.env.UJI_UKURAN || '1366x768',
    setelan: { ...rapikanSetelan(null), sudahKenal: true, kenalPulau: true, pintasan: 'CommandOrControl+Alt+Shift+F10' } });
  u = d.utama;
  u.setDefaultTimeout(3000);
  await d.app.evaluate(({shell}) => { globalThis.__buka = []; shell.openExternal = async (s) => { globalThis.__buka.push(s); }; });
  await d.tunggu(k => k.lagu?.sampul && k.lirik.keadaan === 'waktu');
  await tidur(1250);
});
after(async () => {
  await d?.tutup(); lrc?.tutup();
  if (p) fs.rmSync(p.data,{recursive:true,force:true});
  assert.deepEqual(d?.galat, []);
});
const klik = s => u.locator(s).click();
const aksi = a => klik('[data-aksi="' + a + '"]');
test('Kota Malam, jam, lima sampul dan pemutar terpusat tanpa tumpang tindih', async () => {
  assert.equal((await d.k()).suasana.nomor, KOTA);
  assert.equal(await u.locator('#kota').evaluate(el => el.naturalWidth > 1000),true);
  assert.equal(await u.locator('.pulau').isVisible(),false);
  const r = await u.evaluate(() => {
    const b = s => document.querySelector(s).getBoundingClientRect();
    const jam = b('#jam'), tengah = b('.kartu[data-jarak="0"]'), dok = b('#dok'), kiri = b('#riwayat');
    const kartu = [...document.querySelectorAll('.kartu:not([inert])')].map(el => el.getBoundingClientRect());
    return { jumlah:kartu.length, pusat:[jam,tengah,dok].every(a => Math.abs(a.x+a.width/2-innerWidth/2)<2),
      urut:jam.bottom < tengah.top && tengah.bottom < b('#alat').top && b('#alat').bottom < dok.top && dok.bottom < innerHeight,
      sela:Math.min(...kartu.map(a=>a.left))-kiri.right, kiri:kiri.left, bawah:innerHeight-kiri.bottom };
  });
  assert.equal(r.jumlah,5); assert.ok(r.pusat && r.urut && r.kiri>0 && r.bawah>0 && r.sela>0,JSON.stringify(r));
});
test('bilah desktop mengatur lagu, acak, ulang, dan posisi dengan klik', async () => {
  await aksi('putarJeda'); await d.tunggu(k=> k.putar.status==='paused');
  await aksi('acak'); await d.tunggu(k=>k.putar.acak);
  await aksi('ulang'); await d.tunggu(k=>k.putar.ulang==='list');
  await klik('#posisi-dok'); await d.tunggu(k=>Math.abs(k.posisi.position-90)<3);
  await aksi('berikut'); await d.tunggu(k=>k.lagu.judul===lagu[1].judul);
  await aksi('sebelum'); await d.tunggu(k=>k.lagu.judul===lagu[0].judul);
  await aksi('putarJeda'); await d.tunggu(k=>k.putar.status==='playing');
});
test('panel volume dapat dipakai dan ditutup, tanpa mengubah volume Windows', async () => {
  await klik('#tombol-volume'); await klik('#volume-dok');
  await d.tunggu(k=>Math.abs(k.volume.nilai-.5)<.03);
  await u.keyboard.press('Escape'); assert.equal(await u.locator('#kontrol-volume').isVisible(),false);
});
test('titik menelusuri sampul dan pencarian memuat teks yang diketik', async () => {
  const judul = (await d.k()).lagu.judul;
  await klik('#titik button:first-child'); await tidur(720);
  assert.notEqual(await u.locator('.kartu[data-jarak="0"] b').textContent(),judul);
  assert.equal((await d.k()).lagu.judul, judul);
  await klik('#info-dok');
  assert.equal(await u.locator('.kartu[data-jarak="0"] b').textContent(), judul);
  await klik('#tombol-cari'); await u.locator('#kolom-cari').fill('Laut & Senja');
  await u.keyboard.press('Enter'); await tidur(200);
  assert.deepEqual(await d.app.evaluate(()=>globalThis.__buka),['spotify:search:Laut%20%26%20Senja']);
});
test('mode lirik bersebelahan dengan sampul dan panel kanan tetap bisa ditutup', async () => {
  await klik('#tombol-lirik'); await d.tunggu(k=>k.mode==='lirik');
  await klik('#tombol-suasana'); await tidur(950);
  const geometri = await u.evaluate(() => {
    const b = s => document.querySelector(s).getBoundingClientRect();
    const tersusun = [b('#riwayat'), b('.kartu[data-jarak="0"]'), b('#lirik'), b('#suasana')];
    return tersusun.map((el,i)=> (tersusun[i+1]?.left ?? innerWidth) - el.right);
  });
  assert.ok(geometri.every(n=>n>0),JSON.stringify(geometri));
  assert.equal(await u.locator('.kartu[data-jarak="0"] b').textContent(), (await d.k()).lagu.judul);
  await klik('[data-lipat=suasana]'); await d.tunggu(k=>!k.setelan.panel.suasana);
  await klik('#tombol-lirik'); await d.tunggu(k=>k.mode==='cover');
});
test('tidak ada pemutar ganda saat diam, layar kerja masih memiliki pulau', async () => {
  await tidur(4200);
  assert.equal(await u.locator('#dok').isVisible(),true);
  assert.equal(await u.locator('.pulau').isVisible(),false);
  await klik('#tombol-kerja'); await d.tunggu(k=>k.mode==='kerja'); await tidur(600);
  assert.equal(await u.locator('.pulau').isVisible(), true);
  await klik('#info-dok'); await d.tunggu(k=>k.mode==='cover');
});

test('warna desktop dan pulau bisa dipilih, disimpan, dan dipulihkan terpisah', async () => {
  await d.perintah('pengaturan');
  const panel = await d.halaman('pengaturan');
  panel.setDefaultTimeout(3500);
  const jam = panel.locator('#hex-jam');
  await jam.waitFor();
  assert.equal(await panel.locator('#palet').evaluate(el => getComputedStyle(el).display), 'grid');
  await jam.fill('3bf');
  await jam.press('Enter');
  await d.tunggu(k => k.setelan.warna.jam === '#33bbff');
  const manual = { tanggal: '#ff8833', teks: '#fe98dc', lirik: '#aaffcc', aksen: '#cc88ff', tepi: '#ff3377' };
  for (const [id, nilai] of Object.entries(manual)) {
    await panel.locator('#warna-' + id).evaluate((el, warna) => {
      el.value = warna;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, nilai);
  }
  await d.tunggu(k => k.setelan.warna.tepi === manual.tepi);
  await d.perintah('berikut');
  await tidur(1200);
  const baca = (s, sifat) => u.locator(s).first().evaluate((el, k) => getComputedStyle(el)[k], sifat);
  assert.equal(await baca('#jam path', 'stroke'), 'rgb(51, 187, 255)');
  assert.equal(await baca('#tgl', 'color'), 'rgb(255, 136, 51)');
  assert.equal(await baca('#judul-cover', 'color'), 'rgb(254, 152, 220)');
  assert.equal(await baca('#lirik', 'color'), 'rgb(170, 255, 204)');
  const pulau = await d.halaman('pulau');
  assert.equal(await pulau.evaluate(() => document.documentElement.style.getPropertyValue('--aksen')), manual.aksen);
  const cahaya = await d.halaman('cahaya');
  assert.equal(await cahaya.evaluate(() => __denyut.tepi.sidik), manual.tepi);
  const simpan = JSON.parse(fs.readFileSync(p.data + '/pengaturan.json', 'utf8'));
  assert.deepEqual(simpan.warna, { jam: '#33bbff', ...manual });
  if (process.env.POTRET_WARNA) await d.potret('pengaturan', process.env.POTRET_WARNA);
  await panel.locator('#auto-jam').click();
  const satu = await d.tunggu(k => !k.setelan.warna.jam);
  assert.equal(satu.setelan.warna.teks, manual.teks);
  await panel.locator('#reset-warna').click();
  await d.tunggu(k => Object.values(k.setelan.warna).every(v => v === null));
  await u.waitForFunction(() => document.documentElement.style.getPropertyValue('--warna-teks') === '');
});
