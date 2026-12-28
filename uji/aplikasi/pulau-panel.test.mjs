// Pulau yang berubah bentuk, panel yang bisa disembunyikan, dan kendali yang menepi. Memakai mouse dan keyboard tiruan dari browser.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { jalankan, tidur } from '../bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from '../bantu/contoh.mjs';

const lagu = laguPrototipe().map((l) => ({ ...l, durasi: 180 })); let d, lrc, data, melayang;
const palsu = (isi) => d.app.evaluate((_e, i) => globalThis.__uji.pembaca.perintah('uji', { isi: i }), isi);
const bentuk = (h = d.utama) => h.evaluate(() => __denyut.pulau.nama), jadi = (nama, h = d.utama, ms = 3000) => h.waitForFunction((n) => __denyut.pulau.nama === n, nama, { timeout: ms }).catch(async () => { throw new Error(`pulau seharusnya ${nama}, tetapi ${await bentuk(h)}`); });
const tampak = (s) => d.utama.locator(s).isVisible(), tengah = async (s, h = d.utama) => { const b = await h.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const ke = async (s, h = d.utama) => { const [x, y] = await tengah(s, h); await h.mouse.move(x - 3, y); await h.mouse.move(x, y); }, jauh = async (h = d.utama) => { await h.mouse.move(30, 250); await h.mouse.move(34, 251); };
before(async () => {
  lrc = await serverLirik(lagu); const p = siapkanPalsu(lagu, { i: 0, pos: 0.2 }, [lagu[6], lagu[5], lagu[4]]); data = p.data;
  d = await jalankan({ ...p, lrclib: lrc.asal, diam: true, layar: '1920x1080', setelan: { mode: 'cover', pintasan: 'CommandOrControl+Alt+Shift+F12' } }); await d.tunggu((k) => k.lagu?.sampul && k.lirik.keadaan === 'waktu'); melayang = await d.halaman('pulau');
});
after(async () => { const g = d?.galat ?? []; await d?.tutup(); lrc?.tutup(); assert.deepEqual(g, []); });

test('panel Suasana tersembunyi dari awal, dibuka dari dok, dan ditutup dari panelnya', async () => {
  await jauh(); await tidur(500); assert.equal(await tampak('#suasana'), false); assert.equal(await tampak('#dok'), true); assert.equal(await d.utama.evaluate(() => __denyut.panel.suasana.bentuk), null, 'kacanya juga tidak digambar');
  await d.utama.mouse.click(...(await tengah('#tombol-suasana'))); await d.tunggu((k) => k.setelan.panel.suasana); await tidur(900); assert.equal(await tampak('#suasana'), true); assert.equal(await tampak('#pilihan'), true);
  const pas = await d.utama.evaluate(() => { const a = __denyut.panel.suasana.bentuk, b = document.getElementById('suasana').getBoundingClientRect(); return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.width), Math.abs(a.h - b.height)); }); assert.ok(pas < 1, `kaca meleset ${pas} px dari isinya`);
  await d.utama.mouse.click(...(await tengah('[data-lipat=suasana]'))); await d.tunggu((k) => !k.setelan.panel.suasana); await tidur(900); assert.equal(await tampak('#suasana'), false); assert.equal(await d.utama.evaluate(() => __denyut.panel.suasana.bentuk), null);
});

test('tombol S dan D membuka panel, dan pilihannya tersimpan', async () => {
  await d.utama.keyboard.press('s'); await d.tunggu((k) => k.setelan.panel.suasana); await d.utama.keyboard.press('d'); await d.tunggu((k) => k.setelan.panel.daftar); await tidur(700); assert.equal(await tampak('#suasana'), true); assert.equal(await tampak('#riwayat'), true);
  const simpan = JSON.parse(fs.readFileSync(path.join(data, 'pengaturan.json'), 'utf8')); assert.deepEqual(simpan.panel, { daftar: true, suasana: true }); await d.utama.keyboard.press('s'); await d.utama.keyboard.press('d'); await d.tunggu((k) => !k.setelan.panel.suasana && !k.setelan.panel.daftar);
});

test('tanpa panel, deret cover melebar dan tetap di tengah layar', async () => {
  const deret = () => d.utama.evaluate(() => { const b = [...document.querySelectorAll('.kartu')].filter((e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity > 0.5).map((e) => e.getBoundingClientRect()), t = document.querySelector('.kartu[data-jarak="0"]').getBoundingClientRect(); return { n: b.length, lebar: Math.max(...b.map((x) => x.right)) - Math.min(...b.map((x) => x.left)), pusat: t.left + t.width / 2 - innerWidth / 2 }; });
  await tidur(900); const lega = await deret(); await d.perintah('setelan', { panel: { daftar: true } }); await tidur(1000); const sempit = await deret(); await d.perintah('setelan', { panel: { daftar: false } });
  assert.ok(lega.lebar > sempit.lebar * 1.05, JSON.stringify([lega, sempit])); assert.ok(Math.abs(lega.pusat) < 2 && Math.abs(sempit.pusat) < 2, 'panel tidak boleh menggeser cover');
});

test('pulau di desktop: lirik di mode Cover, judul di mode Lirik', async () => {
  await jauh(); await d.perintah('posisi', 9); await jadi('lirik'); await tidur(200); const baris = await d.utama.locator('.p-lirik p:not(.pergi)').textContent(); assert.ok(lagu[0].lirik.some((l) => l.teks === baris.trim()), baris);
  await d.perintah('mode', 'lirik'); await jadi('lagu'); assert.equal(await d.utama.locator('.p-lagu b').textContent(), 'Tanah Merah'); await d.perintah('mode', 'cover'); await jadi('lirik');
});

test('pulau membesar saat disentuh, semua tombolnya bekerja, lalu mengecil lagi', async () => {
  await ke('.pulau'); await jadi('penuh'); await tidur(700); for (const s of ['.p-putar', '[data-a=acak]', '[data-a=ulang]', '.seek', '.p-volume input']) assert.equal(await tampak(s), true, s);
  await d.utama.mouse.click(...(await tengah('.p-putar'))); await d.tunggu((k) => k.putar.status === 'paused'); await d.utama.mouse.click(...(await tengah('.p-putar'))); await d.tunggu((k) => k.putar.status === 'playing');
  const b = await d.utama.locator('.p-jalur').boundingBox(); await d.utama.mouse.click(b.x + b.width * 0.5, b.y + b.height / 2); const k = await d.tunggu((s) => Math.abs(s.posisi.position - 90) < 8, 2000, 'klik di garis waktu harus menggeser lagu'); assert.ok(k); assert.equal(await bentuk(), 'penuh');
  await jauh(); await tidur(500); assert.notEqual(await bentuk(), 'penuh');
});

test('badan pulau selalu tepat di belakang isinya, juga saat menutupi cover', async () => {
  await ke('.pulau'); await jadi('penuh'); await tidur(700); const r = await d.utama.evaluate(() => { const b = document.querySelector('.pulau').getBoundingClientRect(), c = document.getElementById('kaca-pulau'), w = c.getBoundingClientRect(), k = __denyut.pulau.bentuk[0], rak = document.getElementById('rak'); return { meleset: Math.max(Math.abs(w.left + k.x - b.left), Math.abs(w.top + k.y - b.top), Math.abs(k.w - b.width), Math.abs(k.h - b.height)), diAtasCover: !!(rak.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING), didalam: k.x >= 0 && k.x + k.w <= w.width }; });
  assert.ok(r.meleset < 1, `meleset ${r.meleset} px`); assert.equal(r.diAtasCover, true); assert.equal(r.didalam, true); await jauh(); await tidur(400);
});

test('mouse yang hanya lewat tidak membuka pulau', async () => {
  const [x, y] = await tengah('.pulau'); await d.utama.mouse.move(x, y + 120); await d.utama.mouse.move(x, y); await d.utama.mouse.move(x, y + 160); await tidur(300); assert.notEqual(await bentuk(), 'penuh');
  // Menyeberang pelan selama sekitar seperempat detik, tanpa berhenti.
  const b = await d.utama.locator('.pulau').boundingBox();
  // Hitung posisi dari waktu berjalan agar latensi Playwright tidak ikut menambah durasi.
  const awal = performance.now(), durasi = 250;
  let langkah = 0;
  for (;;) {
    const bagian = Math.min(1, (performance.now() - awal) / durasi);
    await d.utama.mouse.move(b.x + 6 + (b.width - 12) * bagian, y);
    langkah++;
    assert.notEqual(await bentuk(), 'penuh', 'menyeberang tidak membuka');
    if (bagian === 1) break;
    await tidur(8);
  }
  await d.utama.mouse.move(b.x + b.width + 60, y + 40);
  assert.ok(langkah >= 5, 'cukup banyak titik untuk menguji gerakan');
  await tidur(300);
  assert.notEqual(await bentuk(), 'penuh');
});

test('gulir di pulau mengatur volume, dan tetesannya muncul lalu menyatu lagi', async () => {
  await jauh(); await tidur(400); await d.perintah('volume', 0.5); await d.utama.waitForFunction(() => __denyut.pulau.bentuk.length === 2, null, { timeout: 2000 }); assert.equal(await d.utama.locator('.p-tetes b').textContent(), '50');
  await d.utama.waitForFunction(() => __denyut.pulau.bentuk.length === 1, null, { timeout: 4000 }); await ke('.pulau'); await d.utama.mouse.wheel(0, -100); await d.utama.mouse.wheel(0, -100); await d.tunggu((k) => Math.abs(k.volume.nilai - 0.58) < 0.011); await jauh();
});

test('lagu berganti: judul baru diumumkan sebentar', async () => { await tidur(400); await d.perintah('berikut'); await jadi('lagu'); assert.equal(await d.utama.locator('.p-lagu b').textContent(), 'Kabut Jam Lima'); await d.utama.waitForFunction(() => __denyut.pulau.nama !== 'lagu', null, { timeout: 6000 }); });

test('pesan muncul di pulau', async () => { await d.app.evaluate(() => globalThis.__uji.ubah({ pesan: { teks: 'Salin dulu tautannya di Spotify: buka playlist, klik titik tiga, Bagikan, lalu Salin tautan.', id: 9 } })); await jadi('pesan'); await tidur(600); const m = await d.utama.evaluate(() => { const a = document.querySelector('.p-pesan p').getBoundingClientRect(), b = document.querySelector('.pulau').getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom && a.left > b.left && a.right < b.right; }); assert.equal(m, true, 'teksnya harus muat'); });

test('pulau melayang menggantikan yang tertutup, menerima mouse hanya di badannya', async () => {
  await d.app.evaluate(() => { const w = globalThis.__uji.jendela.pulau, asli = w.setIgnoreMouseEvents.bind(w); globalThis.__tembus = []; w.setIgnoreMouseEvents = (t, o) => { globalThis.__tembus.push(t); asli(t, o); }; });
  await d.perintah('depan', false); await palsu({ tampak: false, ada: true }); await tidur(600); assert.equal(await d.app.evaluate(() => globalThis.__uji.jendela.pulau.isVisible()), true);
  assert.equal((await d.k()).tertutup, false, 'desktopnya masih kelihatan sebagian'); assert.equal(await bentuk(), 'hilang', 'pulau di desktop menyingkir, jadi tidak pernah ada dua'); assert.equal(await tampak('.pulau'), false);
  await ke('.pulau', melayang); await jadi('penuh', melayang); await tidur(500); await melayang.mouse.move(8, 200); await melayang.mouse.move(6, 201); await tidur(500); assert.notEqual(await bentuk(melayang), 'penuh'); assert.deepEqual(await d.app.evaluate(() => globalThis.__tembus), [false, true], 'klik sampai ke pulau hanya selama mouse di atasnya');
  const muat = await melayang.evaluate(() => { const b = document.querySelector('.pulau').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }); assert.equal(muat, true);
});

test('pulau melayang: liriknya bisa dinyalakan, dan letaknya bisa dipindah ke bawah', async () => {
  await d.perintah('posisi', 40); await melayang.waitForFunction(() => __denyut.pulau.nama === 'kecil', null, { timeout: 9000 }); await d.perintah('setelan', { pulau: { lirik: true } }); await jadi('lirik', melayang); await d.perintah('setelan', { pulau: { lirik: false } }); await jadi('kecil', melayang);
  const y = () => d.app.evaluate(() => { const { jendela: j } = globalThis.__uji, a = j.daftarLayar[0].workArea, b = j.pulau.getBounds(); return [b.y - a.y, a.y + a.height - b.y - b.height]; }); assert.equal((await y())[0], 0); await d.perintah('setelan', { pulau: { letak: 'bawah' } }); await tidur(500); assert.equal((await y())[1], 2, 'dua piksel terbawah dibiarkan untuk pemicu taskbar'); if (process.env.POTRET) await d.potret('pulau', path.join(process.env.POTRET, 'bawah-kecil.png'));
  await ke('.pulau', melayang); await jadi('penuh', melayang); await tidur(700); if (process.env.POTRET) await d.potret('pulau', path.join(process.env.POTRET, 'bawah-penuh.png')); assert.equal(await melayang.evaluate(() => { const b = document.querySelector('.pulau').getBoundingClientRect(), t = document.querySelector('.p-putar').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && t.top > b.top && t.bottom < b.bottom; }), true, 'membesar ke atas dan tetap utuh'); await melayang.mouse.move(8, 20); await melayang.mouse.move(6, 21); await jadi('kecil', melayang); await tidur(500);
  const r = await melayang.evaluate(() => { const b = document.querySelector('.pulau').getBoundingClientRect(), k = __denyut.pulau.bentuk[0]; return [innerHeight - b.bottom, Math.abs(k.y - b.y)]; }); assert.ok(r[0] > 5 && r[0] < 30 && r[1] < 1.5, JSON.stringify(r)); await d.perintah('setelan', { pulau: { letak: 'atas' } });
});

test('pulau melayang diseret ke samping, diingat, dan menempel lagi di tengah', async () => {
  const seret = (geser) => d.app.evaluate(({ screen }, g) => { const { jendela: j, PERINTAH: P } = globalThis.__uji; let x = 5000; const asli = screen.getCursorScreenPoint; screen.getCursorScreenPoint = () => ({ x, y: 10 }); try { P.seretPulau('mulai'); for (let i = 1; i <= 5; i++) { x = 5000 + (g * i) / 5; P.seretPulau('jalan'); } P.seretPulau('selesai'); } finally { screen.getCursorScreenPoint = asli; } const a = j.daftarLayar[0].workArea, b = j.pulau.getBounds(); return b.x + b.width / 2 - (a.x + a.width / 2); }, geser);
  const kiri = await seret(-400); assert.ok(Math.abs(kiri + 400) <= 2, String(kiri)); assert.ok(Math.abs((await d.k()).setelan.pulau.x - (0.5 - 400 / 1920)) < 0.002); const balik = await seret(390); assert.ok(Math.abs(balik) <= 1, 'menempel ke tengah: ' + balik); assert.equal((await d.k()).setelan.pulau.x, 0.5); const mentok = await seret(-5000); assert.ok(mentok > -960, 'tidak keluar layar'); await d.perintah('setelan', { pulau: { x: 0.5 } });
});

test('kendali tidak menepi kalau dimatikan di Pengaturan', async () => {
  await palsu({ tampak: true }); await d.utama.waitForFunction(() => __denyut.pulau.nama !== 'hilang', null, { timeout: 2000 }); assert.equal(await d.app.evaluate(() => globalThis.__uji.jendela.pulau.isVisible()), false, 'kembali ke pulau di desktop'); await d.perintah('depan', true); await jauh(); await d.utama.waitForFunction(() => document.getElementById('layar').classList.contains('sepi'), null, { timeout: 6000 }); await tidur(500); assert.equal(await tampak('#dok'), false);
  await d.perintah('setelan', { menepi: false }); await tidur(400); assert.equal(await tampak('#dok'), true, 'langsung kembali begitu dimatikan'); await tidur(4600); assert.equal(await tampak('#dok'), true);
});

test('baris lirik yang panjang bergeser mengikuti kata yang dinyanyikan', async () => {
  const teks = 'Baris yang sengaja dibuat panjang sekali supaya tidak muat di dalam pulau dan harus bergeser pelan mengikuti nyanyiannya sampai habis', kata = teks.split(' ').map((x, i, a) => ({ teks: x, mulai: 20 + i * 0.5, spasi: i < a.length - 1 }));
  await d.perintah('mode', 'cover'); await d.perintah('posisi', 20.2); await tidur(200); await d.app.evaluate((_e, b) => { const { k, ubah } = globalThis.__uji; ubah({ lirik: { kunci: k.lagu.kunci, keadaan: 'waktu', perKata: true, baris: [b] } }); }, { mulai: 20, akhir: 60, teks, kata }); await jadi('lirik');
  const lihat = () => d.utama.evaluate(() => { const p = document.querySelector('.p-lirik p:not(.pergi)').getBoundingClientRect(), s = [...document.querySelectorAll('.p-lirik p:not(.pergi) .sudah')].at(-1).getBoundingClientRect(), seni = document.querySelector('.p-seni').getBoundingClientRect(), g = document.querySelector('.p-gelombang').getBoundingClientRect(); return { kataDi: (s.left + s.right) / 2 > p.left && (s.left + s.right) / 2 < p.right, bersih: p.left >= seni.right - 1 && p.right <= g.left + 1, x: s.left, n: document.querySelectorAll('.p-lirik p:not(.pergi) .sudah').length }; });
  await tidur(700); const a = await lihat(); assert.ok(a.kataDi && a.bersih, JSON.stringify(a)); await d.perintah('posisi', 26); await tidur(900); const b = await lihat(); assert.ok(b.n > a.n && b.kataDi && b.bersih, JSON.stringify(b)); await d.perintah('posisi', 29.8); await tidur(900); const c = await lihat(); assert.ok(c.kataDi && c.bersih, JSON.stringify(c)); if (process.env.POTRET) await d.potret('utama', path.join(process.env.POTRET, 'lirik-panjang.png'));
});

test('petunjuk letak tombol yang baru hanya muncul sekali', async () => {
  await d.app.evaluate(() => { globalThis.__uji.k.setelan.kenalPulau = false; }); await d.utama.reload(); await d.halaman('utama'); await jadi('pesan', d.utama, 5000); assert.match(await d.utama.locator('.p-pesan p').textContent(), /dok di bawah/); await tidur(300); assert.equal((await d.k()).setelan.kenalPulau, true);
  await d.utama.reload(); await d.halaman('utama'); await tidur(1200); assert.notEqual(await bentuk(), 'pesan');
});

test('gerak minim di Windows: semuanya langsung di tempatnya tanpa animasi', async () => {
  await d.utama.emulateMedia({ reducedMotion: 'reduce' }); assert.equal(await d.utama.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true); await tidur(300);
  await d.perintah('setelan', { panel: { suasana: true } }); await tidur(60); assert.equal(await d.utama.evaluate(() => __denyut.panel.suasana.pegas.diam && Math.abs(__denyut.panel.suasana.bentuk.w - document.getElementById('suasana').getBoundingClientRect().width) < 1), true); assert.equal(await tampak('#suasana'), true);
  await d.perintah('mode', 'lirik'); await tidur(60); assert.equal(await d.utama.evaluate(() => __denyut.pulau.nama === 'lagu' && __denyut.pulau.pegas.diam), true); await d.perintah('setelan', { panel: { suasana: false } }); await tidur(60); assert.equal(await d.utama.evaluate(() => __denyut.panel.suasana.bentuk), null); await d.utama.emulateMedia({ reducedMotion: 'no-preference' });
});
