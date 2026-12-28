import { terapkanTema } from './tema.js';
// Jendela utama: mode Cover dan Lirik, serta latar untuk mode Kerja.
import { pemutar } from './pemutar.js';
import { tulisJam } from './jam-dinding.js';
import { fit } from '../shared/ukuran.js';
import { waktu, dua, ringkas } from '../shared/teks.js';
import { SUASANA, COVER_HIDUP, VIDEO, KOTA } from '../shared/suasana.js';
import { ambilPita } from '../shared/pita.js';
import { JamLagu } from '../shared/jam-lagu.js';
import { Pelukis, gambarGrafik } from './suasana-gambar.js';
import { Denyutan } from './denyutan.js';
import { Putaran } from './putaran.js';
import { Pulau } from './pulau.js';
import { KacaCair } from './kaca-cair.js';
import { Panel } from './panel.js';
import { isiGeser } from './geser.js';
import { Rak } from './rak.js';
import { TampilanLirik } from './lirik-tampilan.js';
import { muatSampul, poster } from './gambar-sampul.js';
import { LatarHidup } from './latar-hidup.js';
import { VideoLatar } from './video-latar.js';
import { JENIS_TAUTAN } from '../shared/tautan.js';
import { Pegas, Pegaspegas } from '../shared/pegas.js';
import { skalaPulau, RUANG } from '../shared/pulau.js';

const $ = (id) => document.getElementById(id);
const layar = $('layar'), isi = $('isi'), kanvas = $('kanvas'), g = kanvas.getContext('2d'), grafik = $('grafik'), gg = grafik.getContext('2d');
const gerakMinim = matchMedia('(prefers-reduced-motion: reduce)');

let k = null; // keadaan aplikasi dari proses utama
let skala = 1;
const jam = new JamLagu();
const kendali = pemutar(jam, () => k);
const suara = new Denyutan();
const pelukis = new Pelukis(suara.sm);
const wallpaper = new LatarHidup($('wallpaper'));
const video = new VideoLatar($('video'));
video.saatGagal = () => { if (k?.video) pulau.beriTahu(`Video "${k.video.nama}" tidak bisa diputar. Coba ubah dulu ke mp4 (H.264).`); };
const pulau = new Pulau($('pulau'), jam, { saatPerlu: () => perluAntarmuka() });
const kaca = new KacaCair($('kaca')), kacaPulau = new KacaCair($('kaca-pulau'));
kaca.saatPulih = () => { if (k?.lagu && !putaran.jalan) gambarSekali(); };
kacaPulau.saatPulih = () => perluAntarmuka();
const tampilanLirik = new TampilanLirik({ bagian: $('lirik'), lalu: $('lalu'), kini: $('kini'), nanti: $('nanti'), gulir: $('gulir') });
const rak = new Rak($('rak'), $('cover'), {
  pilih: (kunci, tengah) => denyut.perintah(tengah ? 'putarJeda' : 'cariLagu', tengah ? undefined : kunci),
  geser: (arah) => denyut.perintah(arah > 0 ? 'berikut' : 'sebelum')
});
const putaran = new Putaran(gambar);
putaran.saatBerubah = ukurKanvas;

// ---------- gambar ----------
let ukur = { w: 0, h: 0 }, ukurGrafik = { w: 0, h: 0 }, detikVideo = 0, detikPusat = 0, gelapKini = 0.5, eq = [];

function ukurKanvas() {
  const r = Math.min(1.5, devicePixelRatio || 1) * putaran.kualitas, w = innerWidth, h = innerHeight;
  const pw = Math.round(w * r), ph = Math.round(h * r);
  if (kanvas.width !== pw || kanvas.height !== ph) { kanvas.width = pw; kanvas.height = ph; }
  ukur = { w: w / skala, h: h / skala, r: r * skala };
  kaca.ukur(w, h, Math.min(2, devicePixelRatio || 1)); kaca.ringan = putaran.hemat;
  const kotak = grafik.getBoundingClientRect(), rg = Math.min(2, devicePixelRatio || 1);
  if (grafik.offsetWidth) {
    const gw = grafik.offsetWidth, gh = grafik.offsetHeight, s = Math.max(1, Math.min(2.4, kotak.height / gh || skala)) * rg;
    grafik.width = Math.round(gw * s); grafik.height = Math.round(gh * s);
    ukurGrafik = { w: gw, h: gh, s };
  }
  detikPusat = 0;
}

/** Gerhana berpusat di tengah lirik atau cover, seperti di prototipe. */
function cariPusat() {
  const wadah = k.mode === 'lirik' ? $('lirik') : null;
  if (!wadah || !wadah.offsetWidth) { pelukis.pusat = null; return; }
  const a = wadah.getBoundingClientRect(), b = $('kini').getBoundingClientRect(), y = b.height ? b : a;
  pelukis.pusat = { x: (a.left + a.right) / 2 / skala, y: (y.top + y.bottom) / 2 / skala };
}

const gelapLatar = () => k.suasana.nomor === KOTA ? Math.max(.04, k.setelan.gelap - .31) + (k.mode === 'kerja' ? .15 : 0) : k.rupa.gelap;
$('kota').addEventListener('load', () => { if (k && !putaran.jalan) gambarSekali(); });

function lukis(t, p, pw, hit, dt) {
  g.setTransform(ukur.r, 0, 0, ukur.r, 0, 0);
  g.clearRect(0, 0, ukur.w, ukur.h);
  pelukis.besar = k.mode === 'cover'; pelukis.warnaDebu = k.rupa.palet[0];
  const rata = (a, b) => { let x = 0; for (let i = a; i < b; i++) x += suara.sm[i]; return x / (b - a); };
  const pakaiVideo = k.suasana.nomor === VIDEO && video.el.readyState >= 2;
  const kota = k.suasana.nomor === KOTA;
  if (!pakaiVideo && !kota) wallpaper.gambar({ t, dt: !dt && !putaran.jalan ? 2 : dt, p, bas: rata(0, 8), tengah: rata(12, 28), tinggi: rata(32, 48), tajam: k.suasana.nomor === COVER_HIDUP ? 1 : 0, teks: k.mode === 'lirik' ? 1 : 0, palet: k.rupa.palet, lebar: innerWidth, tinggiLayar: innerHeight, mutu: putaran.kualitas });
  pelukis.gambar(g, ukur.w, ukur.h, k.suasana.nomor, t, p, pw, hit, dt);
  gelapKini += (gelapLatar() - gelapKini) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 1);
  if (perluLatarKaca()) kaca.salinLatar({ dasar: pakaiVideo ? video.el : kota ? $('kota') : $('wallpaper'), adegan: kanvas, gelap: gelapKini });
  if (ukurGrafik.w && panel.suasana.tampak) { gg.setTransform(ukurGrafik.s, 0, 0, ukurGrafik.s, 0, 0); gambarGrafik(gg, ukurGrafik.w, ukurGrafik.h, suara.sm, k.setelan.warna.aksen ?? k.rupa.aksen); }
}

function gambar(dt, ts) {
  if (!k?.lagu) { putaran.henti(); perluAntarmuka(); return; }
  if (gerakMinim.matches) { sinkron(ts); antarmuka(dt); if (!suara.main) putaran.henti(); return; }

  const hit = suara.langkah(dt), kuat = k.setelan.beat, p = suara.denyut * kuat;
  pelukis.main = suara.main;
  pelukis.jalanan += dt * suara.laju * (0.1 + (kuat > 0 ? 0.16 + suara.bas * 0.35 : 0));
  if (ts - detikPusat > 200) { detikPusat = ts; cariPusat(); }
  // dt untuk percikan ikut melambat, jadi saat dijeda semuanya mengendap lalu diam bersama.
  lukis(suara.waktu, p, Math.max(0.6, kuat || 0.6), hit && kuat > 0, dt * Math.max(suara.laju, 0));
  if (k.mode !== 'kerja') rak.denyut(p);
  if (k.mode === 'lirik') tampilanLirik.denyut(p);
  if (panel.daftar.tampak) for (let i = 0; i < eq.length; i++) eq[i].style.transform = `scaleY(${(0.3 + 0.75 * Math.min(1, ambilPita(suara.sm, 0.06 + i * 0.22)) * (suara.main ? 1 : suara.laju)).toFixed(3)})`;
  sinkron(ts);
  denyutKini = p;
  if (!rafAntarmuka && antarmuka(dt, p)) perluAntarmuka();

  if (suara.berhenti) { putaran.henti(); denyutSelesai(); }
}

/** Lirik dan garis waktu mengikuti posisi lagu. */
function sinkron(ts) {
  kendali.maju();
  if (k.mode === 'lirik') tampilanLirik.maju(jam.detik() + k.geser, jam.durasi);
  if (ts - detikVideo > 250) { detikVideo = ts; video.sinkron(jam.detik(), jam.durasi); }
}

// ---------- antarmuka: pulau, dok, dan panel ----------
const panel = { daftar: new Panel($('riwayat'), $('tombol-daftar'), -1), suasana: new Panel($('suasana'), $('tombol-suasana'), 1) };
const dok = { el: $('dok'), kotak: null, pegas: new Pegaspegas({ turun: 40, ada: 0 }, { kaku: 260, redam: 0.78, ada: { kaku: 340, redam: 1, halus: 0.004 } }) };
const sorot = new Pegas(0, { kaku: 60, redam: 1, halus: 0.004 }); // cahaya yang mengikuti mouse di permukaan kaca
const kelihatan = () => k.tampil && !(k.tertutup && !k.depan);
let rafAntarmuka = 0, laluAntarmuka = 0, denyutKini = 0;

/** Menggerakkan dan menggambar semua kaca, satu gambar. Mengembalikan true selama masih ada yang bergerak. */
function antarmuka(dt, p = 0) {
  if (!k) return false;
  denyutKini = p;
  let gerak = pulau.langkah(dt, suara);
  gerak = dok.pegas.langkah(dt) || gerak;
  for (const x of Object.values(panel)) gerak = x.langkah(dt) || gerak;
  // Cahaya mouse cukup mengikuti putaran musik. Laju penuh monitor hanya dipakai kalau ada yang berpindah atau berubah bentuk.
  gerak = (sorot.langkah(dt) && !putaran.jalan) || gerak;

  const { turun, ada } = dok.pegas.kini, g = dok.el.style;
  g.transform = `translateY(${turun.toFixed(2)}px)`; g.opacity = ada.toFixed(3); g.visibility = ada < 0.01 ? 'hidden' : 'visible';
  $('alat').style.opacity = g.opacity; $('alat').style.visibility = g.visibility; $('alat').style.transform = g.transform;
  const bentuk = [], cahaya = { denyut: p, aksen: k.setelan.warna.aksen ?? k.rupa.aksen, dua: k.rupa.palet[1] };
  if (dok.kotak && ada > 0.004) bentuk.push({ ...dok.kotak, y: dok.kotak.y + turun * skala, r: dok.kotak.h / 2, tampak: ada, pekat: 0.42 });
  for (const x of Object.values(panel)) { const b = x.bentuk; if (b && x !== panel.daftar) bentuk.push(b); }
  kaca.mouse.kuat = kacaPulau.mouse.kuat = sorot.x;
  kaca.gambar(bentuk, { skala, ...cahaya });
  kacaPulau.gambar(pulau.bentuk, { skala: pulau.skala, ...cahaya });
  return gerak;
}

/** Saat semuanya menepi, latar tidak perlu disalin untuk kaca yang tidak kelihatan. */
const perluLatarKaca = () => dok.pegas.isi.ada.x > 0.004 || dok.pegas.isi.ada.tuju > 0 || Object.values(panel).some((x) => x.tampak || x.bentuk);

/** Selama ada yang bergerak, antarmuka digambar mengikuti laju monitor. Latarnya tetap 60 fps, atau diam kalau lagu dijeda. */
function perluAntarmuka() {
  if (rafAntarmuka) return;
  laluAntarmuka = 0;
  rafAntarmuka = requestAnimationFrame(function maju(ts) {
    const dt = laluAntarmuka ? Math.min(0.05, (ts - laluAntarmuka) / 1000) : 1 / 120;
    laluAntarmuka = ts;
    rafAntarmuka = antarmuka(dt, putaran.jalan ? denyutKini : 0) && kelihatan() ? requestAnimationFrame(maju) : 0;
  });
}

/** Mengarahkan dok dan panel ke tempatnya menurut keadaan. */
function tataAntarmuka(langsung = false) {
  if (!k) return;
  if (gerakMinim.matches) langsung = true;
  const sepi = layar.classList.contains('sepi'), ada = !!k.lagu;
  dok.pegas.menuju({ turun: sepi ? 40 : 0, ada: ada && !sepi ? 1 : 0 });
  for (const [nama, x] of Object.entries(panel)) {
    const buka = ada && k.mode !== 'kerja' && k.setelan.panel[nama];
    x.atur({ buka, sepi, skala, langsung });
    x.tombol.setAttribute('aria-pressed', String(k.setelan.panel[nama]));
  }
  if (sepi) kendali.tutup();
  if (langsung) dok.pegas.langsung();
  // Lagu sedang dijeda, jadi latarnya tidak digambar terus. Digambar sekali supaya kaca yang muncul membiaskan latar yang benar.
  if (ada && !putaran.jalan && kelihatan() && perluLatarKaca()) gambarSekali();
  perluAntarmuka();
}

function ukurDok() { const b = dok.el.getBoundingClientRect(); if (b.width) dok.kotak = { x: b.left, y: b.top - dok.pegas.isi.turun.x * skala, w: b.width, h: b.height }; perluAntarmuka(); }
new ResizeObserver(ukurDok).observe(dok.el);
for (const x of Object.values(panel)) x.saatUkur = perluAntarmuka;

/** Tanpa panel, cover dan lirik memakai seluruh lebar layar. */
function aturLapang() {
  const lega = !k.setelan.panel.daftar && !k.setelan.panel.suasana;
  if (layar.classList.contains('lapang') === lega) return;
  layar.classList.toggle('lapang', lega); rak.lapang(lega); tampilanLirik.pas(); detikPusat = 0;
}

function denyutSelesai() { rak.denyut(0); tampilanLirik.denyut(0); perluAntarmuka(); }

/** Satu gambar diam: saat dijeda lalu mode, suasana, atau ukurannya berubah, dan saat Windows disetel ke gerak minim. */
let tundaDiam = 0;
function gambarSekali() {
  cancelAnimationFrame(tundaDiam);
  tundaDiam = requestAnimationFrame(() => { if (!k?.lagu) return; cariPusat(); lukis(suara.waktu, 0, Math.max(0.6, k.setelan.beat || 0.6), false, 0); sinkron(performance.now() + 1000); antarmuka(0); });
}

function aturPutaran() {
  suara.main = !!k.lagu && k.putar.status === 'playing' && k.tampil;
  putaran.batas = k.baterai ? 30 : 60;
  layar.classList.toggle('dijeda', !suara.main);
  video.atur(!!k.lagu && k.suasana.nomor === VIDEO, suara.main && !(k.tertutup && !k.depan) && !gerakMinim.matches);
  // Tertutup penuh aplikasi lain: berhenti menggambar sampai kelihatan lagi. Cahaya tepi dan bar kecil tetap jalan sendiri.
  if (!k.lagu || !kelihatan()) { putaran.henti(); suara.butuh(false); perluAntarmuka(); return; }
  suara.butuh(true);
  if (suara.main || (!gerakMinim.matches && !suara.berhenti)) putaran.mulai();
  if (!putaran.jalan || gerakMinim.matches) gambarSekali();
}

// ---------- ukuran layar ----------
function ukurLayar() {
  skala = Math.min(fit(innerWidth, innerHeight), innerWidth / 1160, innerHeight / 785);
  document.documentElement.style.setProperty('--k', skala);
  isi.style.zoom = $('tutup').style.zoom = skala;
  const sp = skalaPulau(skala), ruang = { w: Math.min(innerWidth, Math.round(RUANG.w * sp)), h: Math.min(innerHeight, Math.round(RUANG.h * sp)) }, wadah = $('pulau').style;
  wadah.width = `${ruang.w}px`; wadah.height = `${ruang.h}px`; wadah.marginLeft = `${-Math.round(ruang.w / 2)}px`;
  pulau.letakkan({ skala: sp, lebar: ruang.w, tinggi: ruang.h }); kacaPulau.ukur(ruang.w, ruang.h, Math.min(2, devicePixelRatio || 1));
  if (k) { aturLirik(); tampilanLirik.pas(); }
  ukurKanvas(); ukurDok(); tataAntarmuka(true);
  if (k?.lagu && !putaran.jalan) gambarSekali();
}
addEventListener('resize', ukurLayar);

// ---------- jam ----------
const formatTanggal = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
function perbaruiJam() {
  const d = new Date(), j = `${dua(d.getHours())}:${dua(d.getMinutes())}`;
  if ($('jam').dateTime !== j) { tulisJam($('jam'), j); $('tgl').textContent = formatTanggal.format(d); }
  setTimeout(perbaruiJam, 1000 - d.getMilliseconds() + 20);
}

// ---------- bagian yang berubah ----------
let latarId = null;
async function pasangLatar(id) {
  if (!id || id === latarId) return;
  latarId = id;
  const gambarCover = await muatSampul(id).catch(() => null);
  if (id !== latarId || !gambarCover) return;
  wallpaper.pasang(id, gambarCover);
  poster(id).then((u) => { if (u && id === latarId) { tombolSuasana[COVER_HIDUP].style.backgroundImage = `url(${u})`; perbaruiSuasana(); } });
  if (!putaran.jalan && k.suasana.nomor !== KOTA && k.suasana.nomor !== VIDEO) lelehkanDiam();
}

/** Lagu berganti saat dijeda atau gerak minim: transisinya tetap dijalankan sampai selesai, lalu diam lagi. */
function lelehkanDiam() {
  const maju = () => { if (putaran.jalan || !k?.lagu || [KOTA,VIDEO].includes(k.suasana.nomor) || !wallpaper.sedangGanti) return; cariPusat(); lukis(suara.waktu, 0, 0.6, false, gerakMinim.matches ? 2 : 1 / 60); antarmuka(1 / 60); requestAnimationFrame(maju); };
  requestAnimationFrame(maju);
}

function susunRiwayat() {
  const wadah = $('daftar'), daftar = k.riwayat;
  const sidik = JSON.stringify([daftar, k.lagu?.kunci]);
  if (wadah.dataset.sidik === sidik) return;
  wadah.dataset.sidik = sidik;
  eq = [];
  const gambar = daftar.filter(l => l.sampul).slice(0,4);
  $('mozaik').replaceChildren(...gambar.map(l => {
    const el = document.createElement('i');
    el.style.backgroundImage = 'url(denyut://app/sampul/' + l.sampul + '.png)';
    return el;
  }));
  $('mozaik').classList.toggle('satu', gambar.length < 4);
  wadah.replaceChildren(...daftar.map((l) => {
    const kini = l.kunci === k.lagu?.kunci, b = document.createElement('button');
    b.type = 'button'; b.className = 'ic baris'; b.dataset.kunci = l.kunci;
    b.setAttribute('aria-current', String(kini)); b.setAttribute('aria-label', `Cari di Spotify: ${l.judul}, ${l.artis}`);
    const seni = Object.assign(document.createElement('span'), { className: 'kecil' });
    if (l.sampul) seni.style.backgroundImage = 'url(denyut://app/sampul/' + l.sampul + '.png)';
    const nama = Object.assign(document.createElement('span'), { className: 'nama' });
    nama.append(Object.assign(document.createElement('b'), { textContent: l.judul }), Object.assign(document.createElement('small'), { textContent: l.artis }));
    b.append(seni, nama);
    if (kini) { const e = Object.assign(document.createElement('span'), { className: 'eq' }); e.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 3; i++) eq.push(e.appendChild(document.createElement('i'))); b.append(e); }
    else if (l.durasi) b.append(Object.assign(document.createElement('time'), { textContent: waktu(l.durasi) }));
    return b;
  }));
  if (daftar.length < 2) wadah.append(Object.assign(document.createElement('p'), { className: 'kosong', textContent: 'Lagu yang kamu putar akan terkumpul di sini.' }));
}
$('daftar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) denyut.perintah('cariLagu', b.dataset.kunci); });

// ---------- playlist: tautan yang disimpan sendiri, dibuka di Spotify ----------
for (const t of document.querySelectorAll('[data-tab]')) t.addEventListener('click', () => {
  for (const x of document.querySelectorAll('[data-tab]')) x.setAttribute('aria-selected', String(x === t));
  $('daftar').hidden = t.dataset.tab !== 'baru'; $('tautan').hidden = t.dataset.tab !== 'tautan';
});
let menamai = null;
function susunTautan() {
  const wadah = $('tautan'), sidik = JSON.stringify([k.setelan.tautan, menamai]);
  if (wadah.dataset.sidik === sidik) return;
  wadah.dataset.sidik = sidik;
  const baru = (tag, isi) => Object.assign(document.createElement(tag), isi);
  const tambah = baru('button', { type: 'button', className: 'ic baris tambah', textContent: '+ Tambah dari tautan yang disalin' });
  tambah.addEventListener('click', async () => { const id = await denyut.perintah('tambahTautan'); if (id && k.depan) { menamai = id; susunTautan(); } });
  wadah.replaceChildren(...k.setelan.tautan.map((t) => {
    const bungkus = baru('div', { className: 'tautan' }), b = baru('button', { type: 'button', className: 'ic baris' }), nama = baru('span', { className: 'nama' }), kecil = baru('span', { className: 'kecil' });
    kecil.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f3e9dc" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h10M4 17h7"/><circle cx="17.500" cy="16.500" r="2.500"/></svg>';
    if (menamai === t.id) {
      const isi = baru('input', { value: t.nama, maxLength: 80 }), selesai = (simpan) => { if (menamai !== t.id) return; menamai = null; if (simpan && isi.value.trim() && isi.value !== t.nama) denyut.perintah('namaiTautan', { id: t.id, nama: isi.value }); susunTautan(); };
      isi.setAttribute('aria-label', 'Nama'); isi.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') selesai(true); if (e.key === 'Escape') selesai(false); }); isi.addEventListener('blur', () => selesai(true)); nama.append(isi);
      const d = baru('div', { className: 'baris' }); d.append(kecil, nama); bungkus.append(d); requestAnimationFrame(() => { isi.focus(); isi.select(); }); return bungkus;
    }
    nama.append(baru('b', { textContent: t.nama }), baru('small', { textContent: JENIS_TAUTAN[t.jenis] })); b.append(kecil, nama); b.title = 'Buka di Spotify. Klik kanan untuk mengganti nama.';
    b.addEventListener('click', () => denyut.perintah('bukaTautan', t.id)); b.addEventListener('contextmenu', () => { if (k.depan) { menamai = t.id; susunTautan(); } });
    const buang = baru('button', { type: 'button', className: 'ic buang', textContent: '×' }); buang.setAttribute('aria-label', 'Hapus ' + t.nama); buang.addEventListener('click', () => denyut.perintah('hapusTautan', t.id));
    bungkus.append(b, buang); return bungkus;
  }), tambah);
  if (!k.setelan.tautan.length) wadah.append(baru('p', { className: 'kosong', textContent: 'Di Spotify, buka playlist lalu klik titik tiga, Bagikan, Salin tautan. Kembali ke sini dan tekan tombol di atas.' }));
}

const tombolSuasana = SUASANA.map((s, i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', title: s.nama });
  b.setAttribute('aria-label', 'Suasana ' + s.nama); if (i < COVER_HIDUP) b.style.backgroundImage = `url(aset/suasana/s${i}.jpg)`;
  if (i === KOTA) b.style.backgroundImage = 'url(aset/suasana/kota.png)';
  if (i === VIDEO) { b.className = 'video'; b.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f3e9dc" stroke-width="2" stroke-linejoin="round"><path d="M4 6h11v12H4ZM15 10.500l5.500-3v9l-5.500-3"/></svg>'; }
  b.addEventListener('click', () => (i === VIDEO && !k.video ? denyut.perintah('video', 'pilih') : denyut.perintah('suasana', i)));
  return b;
});
const tombolOtomatis = Object.assign(document.createElement('button'), { type: 'button', className: 'ic otomatis', textContent: 'Auto' });
tombolOtomatis.setAttribute('aria-label', 'Pilih suasana otomatis');
tombolOtomatis.addEventListener('click', () => denyut.perintah('suasana', 'otomatis'));
$('pilihan').append(...tombolSuasana, tombolOtomatis);

function perbaruiSuasana() {
  $('nama-suasana').textContent = SUASANA[k.suasana.nomor].nama;
  $('tombol-suasana').title = 'Suasana (S) · ' + SUASANA[k.suasana.nomor].nama;
  tombolSuasana.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k.suasana.nomor)));
  tombolOtomatis.setAttribute('aria-pressed', String(k.suasana.sumber === 'otomatis'));
  const v = tombolSuasana[VIDEO]; v.title = k.video ? `Video: ${k.video.nama}` : 'Pakai video sendiri untuk lagu ini'; v.setAttribute('aria-label', v.title);
  $('ket-video').hidden = k.suasana.nomor !== VIDEO; $('ket-video').firstElementChild.textContent = k.video?.nama ?? '';
  $('kunci').setAttribute('aria-checked', String(k.setelan.kunci.nyala));
  $('bpm').textContent = k.bpm ? `${Math.round(k.bpm)} BPM` : '– BPM';
}

const aturLirik = () => tampilanLirik.atur({ lagu: k.lagu, lirik: k.lirik, nomor: k.suasana.nomor, k: skala, skala: k.setelan.lirik });

/** Menerapkan bagian keadaan yang berubah saja. */
function terapkan(b) {
  const ada = (...nama) => nama.some((n) => n in b);
  if (ada('rupa', 'setelan')) terapkanTema(k);
  if (ada('rupa','mode','suasana','setelan','lagu')) {
    layar.classList.toggle('kota', k.suasana.nomor === KOTA);
    layar.classList.toggle('dengan-pulau', k.setelan.pulauDesktop);
    $('gelap').style.opacity = gelapLatar();
  }
  if (ada('putar')) jam.ubahJalan(k.putar.status === 'playing', k.putar.sejak);
  if (ada('posisi')) { jam.terima(k.posisi, k.putar.status !== 'playing'); }
  if (ada('mode', 'lagu', 'lirik')) {
    layar.classList.remove('m-cover', 'm-lirik', 'm-kerja'); layar.classList.add('m-' + k.mode);
    layar.classList.toggle('tanpa-lagu', !k.lagu);
    for (const t of document.querySelectorAll('[data-mode]')) t.setAttribute('aria-pressed', String(t.dataset.mode === k.mode));
  }
  if (ada('spotify', 'lagu')) { $('ket-tutup').textContent = k.spotify === 'diam' ? 'Putar lagu apa saja di Spotify.' : ''; $('buka-spotify').style.visibility = k.spotify === 'mencari' ? 'hidden' : ''; }
  if (ada('lagu') && k.lagu) {
    const j = $('judul-cover');
    if (j.title !== k.lagu.judul) { j.textContent = ringkas(k.lagu.judul, 150); j.title = k.lagu.judul; }
    $('artis-cover').textContent = [k.lagu.artis, k.lagu.album].filter(Boolean).join(' — ');
    pasangLatar(k.lagu.sampul);
  }
  if (ada('deret','putar','mode','lagu','riwayat')) {
    const diam = !k.lagu;
    layar.classList.toggle('ada-riwayat', diam && !!k.riwayat.length);
    const daftar = diam ? k.riwayat.map((l,i) => ({ ...l, jarak: !i ? 0 : Math.ceil(i / 2) * (i % 2 ? -1 : 1) }))
      : k.lagu.iklan ? [{ ...k.lagu, jarak: 0 }] : k.deret;
    rak.perbarui(daftar, k.putar.status === 'playing', diam, !diam && k.mode === 'lirik');
  }
  kendali.perbarui(k,b);
  if (ada('riwayat', 'lagu')) susunRiwayat();
  if (ada('video')) video.pasang(k.video ? `denyut://app/video/${k.video.id}` : null);
  if (ada('suasana', 'bpm', 'setelan', 'video')) perbaruiSuasana();
  if (ada('setelan')) { susunTautan(); aturLapang(); if (menepiKini !== k.setelan.menepi) { menepiKini = k.setelan.menepi; bangun(); } }
  if (ada('lagu', 'lirik', 'suasana', 'setelan')) aturLirik();
  if (ada('posisi', 'lirik', 'mode', 'geser') && k.lagu && k.mode === 'lirik') sinkron(performance.now());
  if (ada('geser')) $('geser').textContent = `${k.geser > 0 ? '+' : ''}${k.geser.toFixed(1).replace('.', ',')} dtk`;
  if (ada('setelan') && document.activeElement !== $('cahaya')) { $('cahaya').value = k.setelan.cahaya; isiGeser($('cahaya')); }
  pulau.perbarui(k, b === k ? null : b);
  if (ada('suara', 'putar', 'volume')) {
    const teks = k.putar.status !== 'playing' ? '' : k.suara === 'gagal' ? 'Suara PC tidak bisa dibaca, jadi gerakannya diam.' : k.suara === 'senyap' ? (k.volume.alatLain ? 'Spotify berbunyi lewat alat lain, bukan speaker utama Windows.' : k.volume.bisu || k.volume.nilai < 0.01 ? 'Volume Spotify sedang nol, jadi gerakannya diam.' : 'Belum ada suara yang terdengar dari speaker utama.') : '';
    $('suara').textContent = teks; $('suara').hidden = !teks;
  }
  if (ada('depan')) { layar.classList.toggle('di-desktop', !k.depan); const n = k.depan ? 'Taruh di desktop' : 'Bawa ke depan'; $('tombol-depan').setAttribute('aria-label', n); $('tombol-depan').title = k.depan ? n + ' (Esc)' : n; }
  if ((ada('mode','lagu') && !k.lagu) || (ada('depan') && !k.depan)) { bukaKolom(false); kendali.tutup(); }
  if (ada('mode')) { detikPusat = 0; tampilanLirik.pas(); requestAnimationFrame(() => { ukurKanvas(); ukurDok(); }); }
  if (ada('setelan', 'mode', 'lagu', 'depan')) tataAntarmuka();
  if (ada('lagu', 'putar', 'mode', 'suasana', 'video', 'rupa', 'lirik', 'geser', 'setelan', 'tampil', 'tertutup', 'depan', 'baterai')) aturPutaran();
  else if (ada('posisi') && !putaran.jalan && k.lagu && !(k.tertutup && !k.depan)) gambarSekali(); // digeser saat dijeda
}

// ---------- masukan pengguna ----------
$('dok').addEventListener('click', e => {
  const m = e.target.closest('button')?.dataset.mode;
  if (m === 'cover' && rak.daftar?.length) rak.telusuri(rak.daftar.findIndex(l => l.kunci === rak.aktif));
  if (m) denyut.perintah('mode', m === k.mode ? 'cover' : m);
});
$('tombol-depan').addEventListener('click', () => denyut.perintah('depan'));
$('tombol-pengaturan').addEventListener('click', () => denyut.perintah('pengaturan'));
$('buka-spotify').addEventListener('click', () => denyut.perintah('bukaSpotify'));
$('kunci').addEventListener('click', () => denyut.perintah('kunciSuasana', !k.setelan.kunci.nyala));
document.querySelector('.geser-lirik').addEventListener('click', (e) => { const d = e.target.closest('button')?.dataset.geser; if (d) denyut.perintah('geserLirik', Number(d)); });
let tundaCahaya = 0;
$('cahaya').addEventListener('input', (e) => { clearTimeout(tundaCahaya); tundaCahaya = setTimeout(() => denyut.perintah('setelan', { cahaya: Number(e.target.value) }), 30); });
$('cahaya').addEventListener('change', (e) => e.target.blur());

const kolom = $('kolom-cari');
function bukaKolom(buka) { $('cari').classList.toggle('buka', buka); if (buka) kolom.focus(); else { kolom.value = ''; kolom.blur(); } }
$('tombol-cari').addEventListener('pointerdown', (e) => e.preventDefault()); // kolomnya jangan kehilangan fokus dulu
$('tombol-cari').addEventListener('click', () => {
  if (k.depan) { bukaKolom(!$('cari').classList.contains('buka')); return; }
  // Saat menjadi desktop, jendela ini tidak bisa difokus. Jadi mengetiknya lewat jendela cari kecil yang muncul tepat di atas dok.
  const { x, y, width, height } = $('alat').getBoundingClientRect();
  denyut.perintah('bukaCari', { x, y, width, height });
});
kolom.addEventListener('keydown', async (e) => {
  if (e.key === 'Escape') { bukaKolom(false); e.stopPropagation(); return; }
  if (e.key !== 'Enter' || e.isComposing || !kolom.value.trim()) return;
  const ok = await denyut.perintah('cari', kolom.value);
  $('status-cari').textContent = ok ? 'Dibuka' : '';
  if (ok) { bukaKolom(false); setTimeout(() => { $('status-cari').textContent = ''; }, 2500); }
});
kolom.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== kolom) bukaKolom(false); }, 120));

const lipat = (nama, buka = !k.setelan.panel[nama]) => { bangun(); denyut.perintah('setelan', { panel: { [nama]: buka } }); };
$('tombol-daftar').addEventListener('click', () => lipat('daftar'));
$('tombol-suasana').addEventListener('click', () => lipat('suasana'));
for (const b of document.querySelectorAll('[data-lipat]')) b.addEventListener('click', () => lipat(b.dataset.lipat, false));

addEventListener('keydown', (e) => {
  if (!k || e.ctrlKey || e.altKey || e.metaKey || e.target === kolom || e.defaultPrevented) return;
  const diTombol = e.target.closest?.('button'), diGeser = e.target.matches?.('input[type=range]');
  if (e.key === ' ' && !diTombol && !diGeser) { e.preventDefault(); denyut.perintah('putarJeda'); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !diGeser) denyut.perintah('posisi', Math.max(0, Math.min(jam.durasi, jam.detik() + (e.key === 'ArrowLeft' ? -5 : 5))));
  else if (e.key === '1' || e.key === '2' || e.key === '3') denyut.perintah('mode', ['cover', 'lirik', 'kerja'][e.key - 1]);
  else if (e.key === '/') { e.preventDefault(); bangun(); bukaKolom(true); }
  else if (e.key.toLowerCase() === 's' && k.mode !== 'kerja') lipat('suasana');
  else if (e.key.toLowerCase() === 'd' && k.mode !== 'kerja') lipat('daftar');
  else if (e.key === 'Escape') denyut.perintah('depan', false);
});

// Saat mouse diam, dok dan panel menepi. Yang tersisa hanya jam, pulau, dan musiknya. Semuanya kembali begitu mouse bergerak.
const LAMA_SEPI = 4000;
let tundaSepi = 0, letakMouse = '', diAtasKendali = false, menepiKini = null;
function bangun() {
  if (layar.classList.contains('sepi')) { layar.classList.remove('sepi'); tataAntarmuka(); }
  clearTimeout(tundaSepi); tundaSepi = setTimeout(menepi, LAMA_SEPI);
}
function menepi() {
  if (!k?.setelan.menepi) return;
  // Selama kendalinya dipakai (mouse di atasnya, sedang mengetik, atau dipilih dengan Tab), jangan disembunyikan.
  if (diAtasKendali || document.activeElement?.matches?.('input[type="text"]') || $('isi').querySelector(':focus-visible')) { tundaSepi = setTimeout(menepi, 1200); return; }
  layar.classList.add('sepi'); sorot.tuju = 0; tataAntarmuka();
}
addEventListener('pointermove', (e) => {
  const di = `${e.screenX},${e.screenY}`;
  if (di === letakMouse) return;
  letakMouse = di; diAtasKendali = !!e.target.closest?.('.panel, #dok, #alat');
  kaca.mouse.x = e.clientX; kaca.mouse.y = e.clientY; sorot.tuju = 1;
  kacaPulau.mouse.x = e.clientX - (innerWidth - kacaPulau.w) / 2; kacaPulau.mouse.y = e.clientY;
  rak.lirik(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  bangun(); if (!putaran.jalan) perluAntarmuka();
});
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) { diAtasKendali = false; sorot.tuju = 0; perluAntarmuka(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dragstart', (e) => e.preventDefault());
document.querySelector('#ket-video').addEventListener('click', (e) => { const a = e.target.dataset.video; if (a) denyut.perintah('video', a); });
// Berkas video bisa juga diseret langsung ke jendela.
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) denyut.perintah('video', denyut.letakBerkas(f)); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && k) { ukurKanvas(); aturPutaran(); } });
gerakMinim.addEventListener('change', () => k && aturPutaran());

// Gerak minim: suasana diam, tetapi lirik dan garis waktu tetap maju sepuluh kali per detik.
setInterval(() => { if (k?.lagu && gerakMinim.matches && suara.main) sinkron(performance.now()); }, 100);

// ---------- mulai ----------
perbaruiJam();
await Promise.all([document.fonts.ready, document.fonts.load('600 15px Archivo')]);
const antre = [];
denyut.saat((b) => { if (!k) { antre.push(b); return; } Object.assign(k, b); terapkan(b); });
k = await denyut.keadaan();
for (const b of antre) Object.assign(k, b);
ukurLayar();
terapkan(k);
if (!k.setelan.sudahKenal) {
  pulau.beriTahu('Win + D membuka desktop musikmu. Tekan S untuk Suasana dan D untuk daftar lagu.', 9000);
  denyut.perintah('sudahKenal');
} else if (!k.setelan.kenalPulau) {
  pulau.beriTahu('Atur lagu dari dok di bawah. Tekan S untuk Suasana dan D untuk daftar lagu.', 9000);
  denyut.perintah('sudahKenal');
}
globalThis.__denyut = { putaran, suara, jam, tampilanLirik, video, pulau, panel, dok, kaca, bangun, keadaan: () => k };
