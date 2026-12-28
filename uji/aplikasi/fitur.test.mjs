// Menguji fitur di aplikasi yang benar-benar berjalan, dengan Spotify tiruan dan di luar layar.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { jalankan, tidur } from '../bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from '../bantu/contoh.mjs';

const lagu = laguPrototipe(); let d, lrc, data;
const teks = (s) => d.utama.locator(s).textContent();
const dibuka = () => d.app.evaluate(() => globalThis.__buka);
const klik = (s) => d.utama.locator(s).first().evaluate((e) => e.click());
before(async () => {
  lrc = await serverLirik(lagu); const p = siapkanPalsu(lagu, { i: 0, pos: 2 }, [lagu[6], lagu[5], lagu[4]]); data = p.data;
  d = await jalankan({ ...p, lrclib: lrc.asal, diam: true, layar: '1920x1080', setelan: {} });
  await d.app.evaluate(({ shell }) => { globalThis.__buka = []; shell.openExternal = async (u) => { globalThis.__buka.push(u); }; });
  await d.tunggu((k) => k.lagu?.sampul && k.lirik.keadaan === 'waktu');
});
after(async () => { const g = d?.galat ?? []; await d?.tutup(); lrc?.tutup(); assert.deepEqual(g, [], 'tidak boleh ada galat di halaman'); });

test('F1 judul, artis, dan cover berganti dalam 1 detik', async () => {
  const lama = await d.utama.evaluate(() => { globalThis.__ganti = null; const t = document.getElementById('judul-cover'), s = document.querySelector('.p-seni'), awal = s.style.backgroundImage; const id = setInterval(() => { if (t.textContent === 'Kabut Jam Lima' && document.getElementById('artis-cover').textContent === 'Selasar Utara' && s.style.backgroundImage !== awal) { globalThis.__ganti = performance.now(); clearInterval(id); } }, 5); return performance.now(); });
  await d.perintah('berikut'); await d.utama.waitForFunction(() => globalThis.__ganti, null, { timeout: 3000 });
  const ms = (await d.utama.evaluate(() => globalThis.__ganti)) - lama; assert.ok(ms < 1000, `${ms.toFixed(0)} ms`);
});

test('F2 semua tombol pemutar benar-benar mengatur pemutar', async () => {
  await klik('[data-a=putarJeda]'); await d.tunggu((k) => k.putar.status === 'paused'); assert.equal(await d.utama.locator('.p-putar').getAttribute('aria-label'), 'Putar');
  await klik('[data-a=putarJeda]'); await d.tunggu((k) => k.putar.status === 'playing');
  await klik('[data-a=berikut]'); await d.tunggu((k) => k.lagu.judul === 'Bara'); await klik('[data-a=sebelum]'); await d.tunggu((k) => k.lagu.judul === 'Kabut Jam Lima');
  await d.utama.locator('.seek').evaluate((e) => { e.value = '25'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await d.tunggu((k) => k.posisi.position >= 24.9 && k.posisi.position < 27);
  await klik('[data-a=acak]'); await d.tunggu((k) => k.putar.acak === true); await klik('[data-a=acak]'); await d.tunggu((k) => k.putar.acak === false);
  for (const u of ['list', 'track', 'none']) { await klik('[data-a=ulang]'); await d.tunggu((k) => k.putar.ulang === u); }
  await d.utama.locator('.p-volume input').evaluate((e) => { e.value = '35'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await d.tunggu((k) => Math.abs(k.volume.nilai - 0.35) < 0.001);
});

test('F2 tombol yang tidak bisa mengatur Spotify disembunyikan', async () => {
  const kirim = (isi) => d.app.evaluate((_e, i) => globalThis.__uji.pembaca.perintah('uji', { isi: i }), isi);
  await kirim({ bisa: { shuffle: false, repeat: false, seek: false } }); await d.perintah('putarJeda'); await d.tunggu((k) => k.putar.bisa.shuffle === false);
  const sembunyi = () => d.utama.evaluate(() => ['acak', 'ulang'].map((a) => document.querySelector(`[data-a=${a}]`).hidden)); assert.deepEqual(await sembunyi(), [true, true]); assert.equal(await d.utama.locator('.seek').isDisabled(), true);
  await kirim({ bisa: {} }); await d.perintah('putarJeda'); await d.tunggu((k) => k.putar.bisa.shuffle === true && k.putar.status === 'playing'); assert.deepEqual(await sembunyi(), [false, false]);
});

test('F4 tiga mode berganti tanpa memutus lagu', async () => {
  await d.perintah('depan', false); await d.app.evaluate(() => globalThis.__uji.pembaca.perintah('uji', { isi: { tampak: true } })); await tidur(80);
  for (const [m, tampak] of [['lirik', '#lirik'], ['kerja', 'header'], ['cover', '#rak']]) {
    await klik(`[data-mode=${m}]`); const k = await d.tunggu((s) => s.mode === m); assert.equal(k.putar.status, 'playing'); assert.equal(await d.utama.locator(tampak).isVisible(), true);
    const j = await d.app.evaluate(() => { const { jendela } = globalThis.__uji; return { pulau: jendela.pulau.isVisible(), utama: jendela.utama.isVisible(), fokus: jendela.utama.isFocusable(), cahaya: [...jendela.cahaya.values()].map((w) => w.isVisible()) }; });
    assert.equal(j.pulau, false, 'pulau di desktop masih kelihatan, jadi tidak perlu yang melayang'); assert.equal(j.utama, true); assert.deepEqual(j.cahaya, [true]); assert.equal(j.fokus, false, 'saat menjadi desktop jendelanya tidak bisa difokus');
  }
});

test('hidup di desktop: maju kalau dipanggil, turun lagi, dan pulau melayang saat pulau di desktop tertutup', async () => {
  const j = () => d.app.evaluate(() => { const { jendela } = globalThis.__uji; return [jendela.tempat, jendela.utama.isFocusable(), jendela.pulau.isVisible()]; }), palsu = (isi) => d.app.evaluate((_e, i) => globalThis.__uji.pembaca.perintah('uji', { isi: i }), isi);
  const sampai = async (mau, ket) => { for (const t = Date.now(); Date.now() - t < 2000; await tidur(30)) if (JSON.stringify(await j()) === JSON.stringify(mau)) return; assert.deepEqual(await j(), mau, ket); };
  await d.perintah('mode', 'cover'); await d.perintah('depan', true); await sampai(['depan', true, false]); await klik('#tombol-depan'); await sampai(['belakang', false, false]);
  await palsu({ tampak: false }); await sampai(['belakang', false, true]); await palsu({ desktop: true }); await sampai(['desktop', false, false], 'Win+D memperlihatkan desktop musik'); await palsu({ desktop: false }); await sampai(['belakang', false, true]);
  await d.perintah('setelan', { barKecil: false }); assert.deepEqual(await j(), ['belakang', false, false]); await d.perintah('setelan', { barKecil: true }); await d.perintah('sembunyikan'); assert.equal((await d.k()).tampil, false); assert.equal(await d.app.evaluate(() => globalThis.__uji.jendela.semua.filter((w) => w.isVisible()).length), 0, 'semua jendela hilang'); await d.perintah('tampilkan'); assert.deepEqual(await j(), ['depan', true, false]); await palsu({ tampak: true });
});

test('F7 suasana bisa diganti, dikunci, dan dikembalikan ke otomatis', async () => {
  await d.app.evaluate((_e) => globalThis.__uji.pembaca.perintah('uji', { isi: { i: 0 } })); let k = await d.tunggu((s) => s.lagu.judul === 'Tanah Merah' && s.lagu.sampul);
  await klik('#pilihan button:nth-child(5)'); k = await d.tunggu((s) => s.suasana.nomor === 4 && s.suasana.sumber === 'pilihan'); assert.equal(await teks('#nama-suasana'), 'Air Pasang');
  await d.perintah('berikut'); k = await d.tunggu((s) => s.lagu.judul === 'Kabut Jam Lima' && s.suasana.sumber === 'otomatis'); // pilihan hanya untuk lagu itu
  await d.perintah('sebelum'); await d.tunggu((s) => s.lagu.judul === 'Tanah Merah' && s.suasana.nomor === 4 && s.suasana.sumber === 'pilihan'); // dan diingat
  await klik('#kunci'); await d.tunggu((s) => s.setelan.kunci.nyala); await d.perintah('berikut'); await d.tunggu((s) => s.lagu.judul === 'Kabut Jam Lima' && s.suasana.nomor === 4 && s.suasana.sumber === 'kunci');
  await klik('.otomatis'); await d.tunggu((s) => !s.setelan.kunci.nyala && s.suasana.sumber === 'otomatis'); assert.equal(await d.utama.locator('.otomatis').getAttribute('aria-pressed'), 'true');
});

test('F7 tempo yang terbaca mengganti suasana paling banyak sekali', async () => {
  await d.app.evaluate((_e) => globalThis.__uji.pembaca.perintah('uji', { isi: { i: 1 } })); let k = await d.tunggu((s) => s.lagu.judul === 'Kabut Jam Lima' && s.lagu.sampul && s.suasana.nomor === 1);
  const mesin = (bpm) => d.app.evaluate((_e, b) => globalThis.__uji.PERINTAH.mesin({ bpm: b, kunci: globalThis.__uji.k.lagu.kunci }), bpm);
  await d.app.evaluate(() => { globalThis.__uji.k.bpm = 0; }); await mesin(132); k = await d.k(); const setelah = k.suasana.nomor; await mesin(70); await mesin(171); k = await d.k(); assert.equal(k.suasana.nomor, setelah); assert.equal(Math.round(k.bpm), 171);
  await mesin(100); await tidur(120); assert.match(await teks('#bpm'), /100 BPM/);
});

test('F8 warna aksen berganti di setiap lagu dan dipakai di seluruh tampilan', async () => {
  const aksen = new Set();
  for (const i of [0, 1, 3, 6]) {
    await d.app.evaluate((_e, n) => globalThis.__uji.pembaca.perintah('uji', { isi: { i: n } }), i); await d.tunggu((s) => s.lagu.judul === lagu[i].judul && s.lagu.sampul); await tidur(120); const k = await d.k(); aksen.add(k.rupa.aksen);
    const w = await d.utama.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--aksen').trim()); assert.equal(w, k.rupa.aksen);
  }
  assert.equal(aksen.size, 4, [...aksen].join(' '));
});

test('F9 Enter di kolom cari membuka spotify:search: dengan teks yang di-encode', async () => {
  await d.utama.locator('#kolom-cari').evaluate((e) => { e.value = '  rock & roll 100% #1 夜?  '; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }); await tidur(150);
  assert.equal((await dibuka()).at(-1), 'spotify:search:' + encodeURIComponent('rock & roll 100% #1 夜?')); assert.equal(await d.utama.locator('#kolom-cari').inputValue(), ''); assert.equal(await teks('#status-cari'), 'Dibuka');
  const n = (await dibuka()).length; await d.utama.locator('#kolom-cari').evaluate((e) => { e.value = '   '; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }); await tidur(100); assert.equal((await dibuka()).length, n, 'kolom kosong tidak membuka apa pun');
});

test('panel Baru diputar: tujuh lagu, lagu sekarang di atas, klik membuka pencarian', async () => {
  const baris = await d.utama.locator('#daftar .baris').evaluateAll((e) => e.map((x) => [x.querySelector('b').textContent, x.getAttribute('aria-current')])); const k = await d.k();
  assert.equal(baris[0][0], k.lagu.judul); assert.equal(baris[0][1], 'true'); assert.ok(baris.length >= 3 && baris.length <= 7, String(baris.length)); assert.equal(new Set(baris.map((b) => b[0])).size, baris.length);
  await klik('#daftar .baris:nth-child(2)'); await tidur(100); assert.equal(decodeURIComponent((await dibuka()).at(-1)).startsWith('spotify:search:' + baris[1][0]), true);
});

test('lagu yang dilewati sebelum 5 detik tidak masuk riwayat', async () => {
  await d.app.evaluate((_e) => globalThis.__uji.pembaca.perintah('uji', { isi: { i: 3 } })); await d.tunggu((s) => s.lagu.judul === 'Lintas Selatan'); await tidur(1500);
  await d.app.evaluate((_e) => globalThis.__uji.pembaca.perintah('uji', { isi: { i: 6 } })); await d.tunggu((s) => s.lagu.judul === 'Ombak Statis'); await tidur(5600); await tidur(500);
  const r = JSON.parse(fs.readFileSync(path.join(data, 'riwayat.json'), 'utf8')).lagu.map((l) => l.judul); assert.equal(r[0], 'Ombak Statis'); assert.ok(!r.includes('Lintas Selatan'), r.join(', '));
});

test('F5 geseran lirik per 0,1 detik tersimpan per lagu', async () => {
  for (let i = 0; i < 3; i++) await klik('[data-geser="0.1"]'); let k = await d.tunggu((s) => s.geser === 0.3); assert.equal(await teks('#geser'), '+0,3 dtk'); const ini = k.lagu.judul;
  await d.perintah('berikut'); await d.tunggu((s) => s.lagu.judul !== ini && s.geser === 0); await klik('[data-geser="-0.1"]'); await d.tunggu((s) => s.geser === -0.1);
  await d.perintah('sebelum'); await d.tunggu((s) => s.lagu.judul === ini && s.geser === 0.3); await tidur(500); const isi = JSON.parse(fs.readFileSync(path.join(data, 'lagu.json'), 'utf8')).lagu; assert.deepEqual(Object.values(isi).map((x) => x.geser).filter(Boolean).sort(), [-0.1, 0.3]);
});

test('keadaan di tiap jendela sama dengan proses utama', async () => {
  await tidur(200); const k = await d.k(); for (const n of ['utama', 'cahaya', 'pulau']) { const h = await (await d.halaman(n)).evaluate(() => { const { lagu, putar, posisi, rupa, suasana, mode, depan, setelan, geser, bpm } = __denyut.keadaan(); return JSON.parse(JSON.stringify({ lagu, putar, posisi, rupa, suasana, mode, depan, setelan, geser, bpm })); }); for (const x of Object.keys(h)) assert.deepEqual(h[x], k[x], n + '.' + x); }
});

test('LRCLIB dimintai dengan nama aplikasi dan versinya', () => { assert.ok(lrc.minta.length > 0); assert.ok(lrc.minta.every((m) => /^Denyut\/\d+\.\d+\.\d+/.test(m.agen)), JSON.stringify(lrc.minta[0])); });
