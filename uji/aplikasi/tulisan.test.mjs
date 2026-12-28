// Huruf Jepang, Korea, dan Arab, waktu kata, baris panjang, dan judul panjang. Semua barisnya karangan sendiri.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { jalankan, tidur } from '../bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from '../bantu/contoh.mjs';

const dasar = laguPrototipe(), berkas = (i) => dasar[i].berkas, HASIL = process.env.POTRET;
const lagu = [
  { judul: '夜明けの海', artis: '試験の声', berkas: berkas(6), durasi: 60, lirik: ['静かな波が窓を叩く', '君の声、まだ聞こえる', '朝になれば歩き出そう'].map((teks, i) => ({ t: 2 + i * 6, teks })) },
  { judul: '새벽 바다', artis: '시험의 목소리', berkas: berkas(3), durasi: 60, lirik: ['조용한 파도가 창을 두드려', '너의 목소리 아직 들려'].map((teks, i) => ({ t: 2 + i * 6, teks })) },
  { judul: 'بحر الفجر', artis: 'صوت التجربة', berkas: berkas(4), durasi: 60, lirik: ['موج هادئ يطرق النافذة', 'ما زلت أسمع صوتك'].map((teks, i) => ({ t: 2 + i * 6, teks })) },
  { judul: 'Sebuah Judul yang Sangat Panjang Sekali Sampai Tidak Muat Dalam Satu Baris Pun (Versi Akustik dari Panggung Kecil) [feat. Seseorang]', artis: 'Artis Pertama, Artis Kedua, Artis Ketiga, Artis Keempat, Artis Kelima, Artis Keenam, Artis Ketujuh', berkas: berkas(0), durasi: 60, lirik: [{ t: 2, teks: 'Baris yang sengaja dibuat panjang sekali supaya kelihatan apakah hurufnya mengecil dengan benar dan tetap terbaca di tengah layar tanpa menabrak panel kiri dan kanan' }, { t: 12, teks: 'Pendek' }] }
];
let d, lrc; const pilih = (isi) => d.app.evaluate((_e, i) => globalThis.__uji.pembaca.perintah('uji', { isi: i }), isi);
before(async () => { lrc = await serverLirik(lagu); d = await jalankan({ ...siapkanPalsu(lagu, { i: 0, pos: 0, main: false }), lrclib: lrc.asal, diam: true, layar: '1440x800', setelan: { mode: 'lirik', menepi: false, panel: { daftar: true, suasana: true } } }); await d.tunggu((k) => k.lirik.keadaan === 'waktu'); });
after(async () => { const g = d?.galat ?? []; await d?.tutup(); lrc?.tutup(); assert.deepEqual(g, []); });
const kata = () => d.utama.locator('#kini .kata').evaluateAll((e) => e.map((x) => ({ t: x.textContent, masuk: x.classList.contains('w' + __denyut.keadaan().suasana.nomor), x: Math.round(x.getBoundingClientRect().left), y: x.offsetTop + x.offsetHeight * 0.8, h: x.offsetHeight })));
const banyakBaris = (k) => { const y = k.map((x) => x.y).sort((a, b) => a - b), rapat = Math.min(...k.map((x) => x.h)) * 0.45; return 1 + y.filter((v, i) => i && v - y[i - 1] > rapat).length; };
async function buka(i, pos) { if ((await d.k()).lagu.judul !== lagu[i].judul) await pilih({ i, main: false }); await d.tunggu((k) => k.lagu.judul === lagu[i].judul && k.lirik.keadaan === 'waktu'); await d.perintah('posisi', pos); await tidur(500); if (HASIL) await d.potret('utama', path.join(HASIL, `tulisan-${i}.png`)); return kata(); }

test('Jepang dipisah per kata tanpa spasi tambahan', async () => { const k = await buka(0, 8.5); assert.ok(k.length >= 4, k.map((x) => x.t).join('|')); assert.equal(k.map((x) => x.t).join(''), '君の声、まだ聞こえる'); assert.ok(k[0].masuk); assert.ok(!k.at(-1).masuk); });
test('Korea dipisah menurut spasi', async () => { assert.deepEqual((await buka(1, 2.2)).map((x) => x.t), ['조용한', '파도가', '창을', '두드려']); });
test('Arab ditulis dari kanan ke kiri', async () => { const k = await buka(2, 5.5); assert.equal(k[0].t, 'موج'); const satuBaris = k.filter((x) => Math.abs(x.y - k[0].y) < x.h * 0.45); assert.ok(satuBaris.length > 1 && satuBaris[0].x > satuBaris[1].x, JSON.stringify(k)); });
test('tidak ada huruf yang jatuh ke kotak kosong', async () => { for (const i of [0, 1, 2]) { await buka(i, 2.5); const hilang = await d.utama.evaluate(() => { // bentuk tiap huruf dibandingkan dengan bentuk kotak "huruf tidak ada"
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 60 }), g = c.getContext('2d', { willReadFrequently: true }), h = getComputedStyle(document.getElementById('kini')).fontFamily;
    const bentuk = (x) => { g.clearRect(0, 0, 60, 60); g.font = '40px ' + h; g.fillText(x, 6, 46); return g.getImageData(0, 0, 60, 60).data.join(''); }, kotak = bentuk('\u{10FFFF}'), kosong = bentuk(' ');
    return [...new Set(document.getElementById('kini').textContent)].filter((x) => x.trim()).filter((x) => { const b = bentuk(x); return b === kotak || b === kosong; }).join(''); }); assert.equal(hilang, '', lagu[i].judul); } });
test('baris panjang mengecil sampai muat paling banyak tiga baris dan tidak menabrak panel', async () => {
  const k = await buka(3, 10); assert.equal(banyakBaris(k), 3, 'harus memakai ketiga barisnya, bukan mengecil berlebihan'); const r = await d.utama.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(), kini = [...document.querySelectorAll('#kini .kata')].map((e) => e.getBoundingClientRect()); return { kiri: Math.min(...kini.map((x) => x.left)) - b('#riwayat').right, kanan: b('#suasana').left - Math.max(...kini.map((x) => x.right)), bawah: b('.bawah').top - b('#nanti').bottom, tinggi: Math.min(...kini.map((x) => x.height)) }; });
  assert.ok(r.kiri > -4 && r.kanan > -4 && r.bawah > 0, JSON.stringify(r)); assert.ok(r.tinggi > 18, 'masih terbaca: ' + r.tinggi);
});
test('judul dan artis panjang tidak merusak tata letak', async () => {
  await d.perintah('mode', 'cover'); await tidur(400); if (HASIL) await d.potret('utama', path.join(HASIL, 'tulisan-judul.png'));
  const r = await d.utama.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(); return { dok: b('#dok').bottom <= innerHeight, judul: b('.kartu[data-jarak="0"] b').bottom < b('.bawah').top &&
    b('#judul-cover').bottom < b('#posisi-dok').top && b('#judul-cover').left >= b('#dok').left && b('#judul-cover').right <= b('#dok').right, lebar: document.documentElement.scrollWidth <= innerWidth }; }); assert.deepEqual(r, { dok: true, judul: true, lebar: true });
  await d.utama.mouse.move(720, 26); await d.utama.mouse.move(721, 27); await d.utama.waitForFunction(() => __denyut.pulau.nama === 'penuh' && __denyut.pulau.pegas.diam); await tidur(300); if (HASIL) await d.potret('utama', path.join(HASIL, 'tulisan-pulau.png'));
  const p = await d.utama.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(), badan = b('.pulau'), di = (s) => { const x = b(s); return x.left >= badan.left && x.right <= badan.right && x.top >= badan.top && x.bottom <= badan.bottom; }; return { judul: b('.p-nama').right <= b('.p-gelombang').left, isi: ['.p-nama', '.p-waktu', '.p-tombol', '.p-volume', '.p-sudut'].filter((s) => !di(s)), tinggi: b('.p-nama h1').height < 40 }; }); assert.deepEqual(p, { judul: true, isi: [], tinggi: true });
  await d.utama.mouse.move(720, 600); await tidur(500);
});
test('waktu kata: masuk tepat sesuai posisi, dan mundur lagi saat lagu digeser mundur', async () => {
  await d.perintah('mode', 'lirik'); await buka(1, 2.1); const n = async (p) => { await d.perintah('posisi', p); await tidur(250); return (await kata()).filter((x) => x.masuk).length; }; const a = await n(2.1), b = await n(4.4), c = await n(7.9), e = await n(2.1); assert.equal(a, 1); assert.ok(b > a && b <= 4, `${b}`); assert.equal(c, 4); assert.equal(e, 1);
});
