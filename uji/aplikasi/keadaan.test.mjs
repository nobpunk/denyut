// Keadaan khusus dari PRD: tanpa lirik, instrumental, lirik polos, dijeda, Spotify tertutup, internet mati, layar penuh, baterai.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { jalankan, tidur } from '../bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from '../bantu/contoh.mjs';

const lagu = laguPrototipe().map((l) => ({ ...l, durasi: 120 })); let d, lrc, matikan = false;
const kirim = (isi) => d.app.evaluate((_e, i) => globalThis.__uji.pembaca.perintah('uji', { isi: i }), isi);
const tampak = (s) => d.utama.locator(s).isVisible();
before(async () => {
  lrc = await serverLirik(lagu, (r, l) => (l.judul === 'Gerhana' ? null : l.judul === 'Bara' ? { ...r, instrumental: true, syncedLyrics: null, plainLyrics: null } : l.judul === 'Kabut Jam Lima' ? { ...r, syncedLyrics: null } : r));
  d = await jalankan({ ...siapkanPalsu(lagu, { i: 5, pos: 30 }), lrclib: lrc.asal, diam: true, layar: '1366x768', setelan: { mode: 'lirik', panel: { daftar: true, suasana: true } } });
  await d.app.evaluate(({ net }) => { const asli = net.fetch; net.fetch = (...a) => (globalThis.__putus ? Promise.reject(new TypeError('net::ERR_INTERNET_DISCONNECTED')) : asli.apply(net, a)); });
  await d.tunggu((k) => k.lagu?.sampul && k.lirik.keadaan !== 'memuat');
});
after(async () => { const g = d?.galat ?? []; await d?.tutup(); lrc?.tutup(); assert.deepEqual(g, []); });

test('tanpa lirik: judul dan artis besar, dan kendalinya menepi supaya suasana tampil penuh', async () => {
  const k = await d.k(); assert.equal(k.lirik.keadaan, 'kosong'); assert.equal((await d.utama.locator('#kini').textContent()).trim(), 'Gerhana'); assert.equal(await d.utama.locator('#lalu').textContent(), 'Lampu Teras');
  await d.utama.waitForFunction(() => document.getElementById('layar').classList.contains('sepi'), null, { timeout: 6000 }); await tidur(500); for (const s of ['#riwayat', '#suasana', '#dok']) assert.equal(await tampak(s), false, s); assert.equal(await tampak('.pulau'), true);
  await d.utama.mouse.move(400, 500); await d.utama.mouse.move(410, 505); await tidur(700); for (const s of ['#riwayat', '#suasana', '#dok']) assert.equal(await tampak(s), true, s + ' kembali saat mouse bergerak');
});

test('instrumental diberi keterangan', async () => { await kirim({ i: 2 }); await d.tunggu((k) => k.lagu.judul === 'Bara' && k.lirik.keadaan === 'instrumental'); await tidur(100); assert.equal(await d.utama.locator('#nanti').textContent(), 'Instrumental'); assert.equal((await d.utama.locator('#kini').textContent()).trim(), 'Bara'); });

test('lirik tanpa tanda waktu bergulir mengikuti panjang lagu', async () => {
  await kirim({ i: 1 }); await d.tunggu((k) => k.lagu.judul === 'Kabut Jam Lima' && k.lirik.keadaan === 'polos'); assert.equal(await d.utama.locator('#gulir p').count(), 8);
  const y = () => d.utama.locator('#gulir > div').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42); await d.perintah('posisi', 40); await tidur(300); const a = await y(); await d.perintah('posisi', 80); await tidur(300); const b = await y(); assert.ok(b < a - 40, `${a} ke ${b}`); assert.equal(await tampak('#kini'), false);
});

test('dijeda: melambat 2 detik lalu berhenti menggambar, dan hidup lagi saat dilanjutkan', async () => {
  const cahaya = await d.halaman('cahaya'), jumlah = async () => [await d.utama.evaluate(() => __denyut.putaran.ukur.gambar), await cahaya.evaluate(() => __denyut.putaran.ukur.gambar)];
  await d.utama.waitForFunction(() => __denyut.suara.laju > 0.98, null, { timeout: 4000 }); await d.perintah('putarJeda'); await d.tunggu((k) => k.putar.status === 'paused'); await tidur(900); const jalan = await d.utama.evaluate(() => __denyut.putaran.jalan); assert.equal(jalan, true, 'masih melambat');
  await tidur(1900); const a = await jumlah(); await tidur(700); assert.deepEqual(await jumlah(), a, 'tidak boleh ada gambar baru'); assert.equal(await d.utama.evaluate(() => __denyut.putaran.jalan), false);
  await d.perintah('mode', 'cover'); await tidur(300); assert.equal(await tampak('#rak'), true); await d.perintah('mode', 'lirik');
  await d.perintah('putarJeda'); await d.tunggu((k) => k.putar.status === 'playing'); await tidur(500); const b = await jumlah(); assert.ok(b[0] > a[0] + 10 && b[1] > a[1] + 10, `${a} ke ${b}`);
});

test('internet mati: lirik lama tetap ada, lagu baru diberi tahu', async () => {
  await kirim({ i: 0 }); await d.tunggu((k) => k.lagu.judul === 'Tanah Merah' && k.lirik.keadaan === 'waktu'); await d.app.evaluate(() => { globalThis.__putus = true; });
  await kirim({ i: 4 }); await d.tunggu((k) => k.lagu.judul === 'Rumah Panggung' && k.lirik.keadaan === 'luring', 6000); assert.match(await d.utama.locator('#nanti').textContent(), /Internet mati/);
  await kirim({ i: 0 }); await d.tunggu((k) => k.lagu.judul === 'Tanah Merah' && k.lirik.keadaan === 'waktu', 1500, 'lirik harus datang dari simpanan'); await d.app.evaluate(() => { globalThis.__putus = false; });
});

test('layar penuh: cahaya tepi dan pulau yang melayang menghilang, dan bisa dimatikan', async () => {
  const j = () => d.app.evaluate(() => { const { jendela } = globalThis.__uji; return [[...jendela.cahaya.values()][0].isVisible(), jendela.pulau.isVisible()]; }), kotak = await d.app.evaluate(({ screen }) => screen.dipToScreenRect(null, globalThis.__uji.jendela.daftarLayar[0].bounds));
  await d.perintah('mode', 'kerja'); await d.perintah('depan', false); await kirim({ tampak: false }); await tidur(150); assert.deepEqual(await j(), [true, true]); await kirim({ penuh: kotak }); await tidur(250); assert.deepEqual(await j(), [false, false]);
  await d.perintah('setelan', { sembunyiPenuh: false }); await tidur(150); assert.deepEqual(await j(), [true, true]); await d.perintah('setelan', { sembunyiPenuh: true }); await tidur(150); assert.deepEqual(await j(), [false, false]);
  await kirim({ penuh: { x: 0, y: 0, width: 400, height: 300 } }); await tidur(250); assert.deepEqual(await j(), [true, true], 'layar penuh di monitor lain tidak berpengaruh'); await kirim({ penuh: null, tampak: true }); await d.perintah('mode', 'lirik');
});

test('memakai baterai: dibatasi 30 fps', async () => {
  const fps = () => d.utama.evaluate(async () => { const p = __denyut.putaran; const a = p.ukur.gambar, t = performance.now(); await new Promise((r) => setTimeout(r, 1500)); return ((p.ukur.gambar - a) * 1000) / (performance.now() - t); });
  await d.app.evaluate(() => globalThis.__uji.ubah({ baterai: true })); await tidur(200); const irit = await fps(); await d.app.evaluate(() => globalThis.__uji.ubah({ baterai: false })); await tidur(200); const penuh = await fps(); assert.ok(irit > 24 && irit < 34, `irit ${irit.toFixed(1)}`); assert.ok(penuh > 50, `penuh ${penuh.toFixed(1)}`);
});

test('cahaya tepi 0 mematikan jendelanya, dan 100 menyalakannya lagi', async () => {
  const j = () => d.app.evaluate(() => [...globalThis.__uji.jendela.cahaya.values()].some((w) => w.isVisible())); await d.perintah('setelan', { cahaya: 0 }); await tidur(100); assert.equal(await j(), false); await d.perintah('setelan', { cahaya: 100 }); await tidur(100); assert.equal(await j(), true);
});

test('Spotify terbuka tapi belum memutar, lalu tertutup: riwayat tersimpan, jam dan tombol Buka Spotify', async () => {
  await kirim({ sesi: false }); await d.tunggu((k) => k.spotify === 'diam'); await tidur(100); assert.match(await d.utama.locator('#ket-tutup').textContent(), /Putar lagu/);
  await kirim({ jalan: false }); await d.tunggu((k) => k.spotify === 'tutup'); await tidur(1000); assert.equal(await d.utama.locator('#ket-tutup').textContent(), '');
  assert.equal(await tampak('#buka-spotify'), true); assert.equal(await tampak('#jam'), true); const punya = (await d.k()).riwayat.length > 0;
  for (const s of ['main', '#riwayat-diam', '#rak']) assert.equal(await tampak(s), punya, s);
  for (const s of ['#dok', '#riwayat', '#suasana', '.pulau']) assert.equal(await tampak(s), false, s); assert.equal(await d.app.evaluate(() => [...globalThis.__uji.jendela.cahaya.values()].some((w) => w.isVisible())), false, 'cahaya tepi ikut mati');
  await d.app.evaluate(({ shell }) => { globalThis.__buka = []; shell.openExternal = async (u) => { globalThis.__buka.push(u); }; }); await d.utama.locator('#buka-spotify').evaluate((e) => e.click()); await tidur(100); assert.deepEqual(await d.app.evaluate(() => globalThis.__buka), ['spotify:']);
  await kirim({ jalan: true, sesi: true }); await d.tunggu((k) => k.spotify === 'ada' && k.lagu); await d.utama.mouse.move(420, 480); await d.utama.mouse.move(425, 482); await tidur(500); for (const s of ['main', '#dok', '.pulau']) assert.equal(await tampak(s), true, s + ' langsung pulih saat Spotify dibuka lagi');
});

test('iklan tidak dianggap lagu', async () => { await kirim({ lagu: [...lagu, { judul: 'Advertisement', artis: '', durasi: 30 }], i: 7 }); await d.tunggu((k) => k.lagu.iklan); const k = await d.k(); assert.equal(k.lagu.judul, 'Iklan'); assert.equal(k.lirik.keadaan, 'kosong'); assert.ok(!k.riwayat.some((l) => /Advert|Iklan/.test(l.judul))); });
