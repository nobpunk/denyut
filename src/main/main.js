// Denyut: pemutar di atas desktop untuk Spotify.
// Aplikasi ini hanya membaca info lagu dari Windows dan mendengar suara PC. Spotify tidak diubah sama sekali.
import { app, clipboard, dialog, globalShortcut, ipcMain, Menu, net, powerMonitor, session, shell } from 'electron';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { alamatHalaman, daftarkanSkema, layani, JENIS_VIDEO } from './protokol.js';
import { Jendela } from './jendela.js';
import { Nampan } from './nampan.js';
import { Pembaca } from './pembaca.js';
import { PencariLirik, Luring, Dibatalkan } from './lrclib.js';
import { Riwayat, IngatanLagu } from './riwayat.js';
import { Simpanan } from './simpanan.js';
import { siapkanCatatan, catat } from './catatan.js';
import { warnaSampul, hitungRupa } from './rupa.js';
import { rapikanSetelan, MODE, PINTASAN_CADANGAN } from '../shared/setelan.js';
import { PemilihSuasana, SUASANA, COVER_HIDUP, VIDEO } from '../shared/suasana.js';
import { uraiTautan, JENIS_TAUTAN } from '../shared/tautan.js';
import { Deret } from '../shared/deret.js';
import { kunciLagu, iklan } from '../shared/teks.js';

const SUMBER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AKAR = path.join(SUMBER, '..');
const OTOMATIS = process.argv.includes('--otomatis'); // dijalankan Windows saat menyala
const DIANGGAP_DIPUTAR = 5; // detik. Lagu yang dilewati sebelum itu tidak masuk "Baru diputar"

// Hanya untuk uji di folder proyek. Aplikasi yang sudah dipasang mengabaikan semua ini.
const uji = app.isPackaged ? {} : {
  data: process.env.DENYUT_DATA, lrclib: process.env.DENYUT_LRCLIB,
  pembaca: process.env.DENYUT_PEMBACA ? JSON.parse(process.env.DENYUT_PEMBACA) : null,
  layar: /^\d+x\d+$/.test(process.env.DENYUT_LAYAR || '') ? process.env.DENYUT_LAYAR.split('x').map(Number) : null,
  diam: process.env.DENYUT_DIAM === '1' // jendela ditaruh di luar layar dan tidak merebut fokus
};
if (uji.data) app.setPath('userData', uji.data);

const DATA = app.getPath('userData');
const SAMPUL = path.join(DATA, 'sampul');
const IKON = path.join(SUMBER, 'ui', 'aset', 'ikon.ico');
const IKON_TRAY = path.join(SUMBER, 'ui', 'aset', 'ikon-tray.ico');

process.on('uncaughtException', (e) => catat('utama', 'galat tak terduga', e.stack || e));
process.on('unhandledRejection', (e) => catat('utama', 'janji gagal', e?.stack || e));

if (!app.requestSingleInstanceLock()) app.exit(0);
else {
  daftarkanSkema();
  app.setAppUserModelId('id.denyut.app');
  app.whenReady().then(jalankan).catch((e) => { catat('utama', 'gagal mulai', e.stack || e); app.exit(1); });
}

function jalankan() {
  siapkanCatatan(path.join(DATA, 'catatan'));
  catat('utama', `Denyut ${app.getVersion()}, Electron ${process.versions.electron}${OTOMATIS ? ', dijalankan otomatis' : ''}`);
  Menu.setApplicationMenu(null);
  layani({ sumber: SUMBER, sampul: SAMPUL, video: (id) => (k.video?.id === id ? k.video.jalur : null) });

  // ---------- data yang tersimpan ----------
  const simpananSetelan = new Simpanan(path.join(DATA, 'pengaturan.json'), rapikanSetelan);
  const riwayat = new Riwayat(DATA);
  const ingatan = new IngatanLagu(DATA);
  const deret = new Deret(riwayat.daftar.slice(0, 6));
  const pemilih = new PemilihSuasana();
  let setelan = simpananSetelan.data;

  const lirik = new PencariLirik({
    folder: path.join(DATA, 'lirik'),
    ambil: (alamat, o) => net.fetch(alamat, o),
    agen: () => `Denyut/${app.getVersion()}${setelan.kontak ? ` (${setelan.kontak})` : ''}`,
    ...(uji.lrclib ? { asal: uji.lrclib } : {})
  });

  // ---------- keadaan aplikasi, disiarkan ke semua jendela ----------
  const k = {
    versi: app.getVersion(),
    spotify: 'mencari', // mencari | tutup | diam (terbuka tapi belum memutar apa pun) | ada
    lagu: null, putar: { status: 'paused', sejak: 0, acak: null, ulang: null, bisa: {} }, posisi: { position: 0, duration: 0, updatedAt: 0 },
    volume: { ada: false, nilai: 0, bisu: false, alatLain: false }, lirik: { kunci: null, keadaan: 'kosong' }, geser: 0,
    suasana: { nomor: 7, sumber: 'otomatis' }, bpm: 0, video: null, rupa: hitungRupa(null, { gelap: setelan.gelap, suasana: 7, mode: setelan.mode }),
    riwayat: [], deret: deret.tampil(), setelan, mode: setelan.mode, depan: !OTOMATIS,
    suara: 'mati', baterai: powerMonitor.isOnBatteryPower(), pintasanGagal: false, otomatis: false, layar: [], tampil: true, tertutup: false, pulauMelayang: false, pesan: null
  };
  let penuh = null, terkunci = false, desktop = false, pulauTertutup = false;
  let pilihanSementara = null; // suasana yang tetap dipakai sampai lagu ini habis setelah kunci dilepas

  const jendela = new Jendela({
    alamat: alamatHalaman, preload: path.join(SUMBER, 'preload', 'jembatan.cjs'), ikon: IKON, setelan,
    ukuranUji: uji.layar ? { width: uji.layar[0], height: uji.layar[1] } : null, diam: uji.diam
  });

  function ubah(isi) {
    Object.assign(k, isi);
    jendela.kirim(isi);
  }

  function pesan(teks, jenis = 'info') { ubah({ pesan: { teks, jenis, id: Date.now() } }); }

  // ---------- pembaca lagu ----------
  const programPembaca = uji.pembaca ?? [cariPembaca()];
  const pembaca = new Pembaca(programPembaca, ['--covers', SAMPUL, '--owner', String(process.pid)]);

  pembaca.on('ready', () => jendela.taruhDiDesktop());
  // Win+D memperlihatkan desktop, dan desktopnya adalah Denyut.
  pembaca.on('desktop', ({ shown }) => { desktop = shown; if (shown && k.depan) ubah({ depan: false }); terapkan(); });
  pembaca.on('exposed', ({ visible, any }) => { pulauTertutup = !visible; if ((any === false) !== k.tertutup) ubah({ tertutup: any === false }); terapkan(); });
  pembaca.on('app', ({ running }) => { spotifyJalan = running; perbaruiSpotify(); });
  pembaca.on('session', ({ active }) => { adaSesi = active; if (!active) lepasLagu(); perbaruiSpotify(); });
  pembaca.on('track', (t) => terimaLagu(t));
  pembaca.on('playback', (p) => {
    // "changing" muncul sekejap saat berganti lagu, jadi statusnya dipertahankan.
    const status = p.status === 'changing' ? k.putar.status : p.status;
    // sejak = kapan mulai jalan. 0 kalau Spotify sudah memutar sebelum aplikasi ini dibuka.
    const sejak = status !== 'playing' ? 0 : k.putar.status === 'playing' ? k.putar.sejak : statusDikenal ? Date.now() : 0;
    statusDikenal = true;
    ubah({ putar: { status, sejak, acak: p.shuffle, ulang: p.repeat, bisa: p.can } });
    hitungDengar(); perbaruiMesin(); terapkan();
  });
  pembaca.on('timeline', (p) => terimaPosisi(p));
  pembaca.on('volume', (v) => {
    ubah({ volume: { ada: v.available, nilai: v.volume, bisu: v.muted, alatLain: v.available && !v.onDefaultDevice } });
  });
  pembaca.on('device', () => perintahMesin('alatBerubah'));
  pembaca.on('fullscreen', (f) => { penuh = f.active ? { x: f.x, y: f.y, width: f.width, height: f.height } : null; terapkan(); });
  pembaca.on('mati', () => { adaSesi = false; });

  let spotifyJalan = null, adaSesi = null, statusDikenal = false;
  function perbaruiSpotify() {
    const keadaan = adaSesi && k.lagu ? 'ada' : spotifyJalan === false ? 'tutup' : spotifyJalan && adaSesi === false ? 'diam' : k.spotify === 'ada' && adaSesi ? 'ada' : spotifyJalan === null ? 'mencari' : 'diam';
    if (keadaan !== k.spotify) { ubah({ spotify: keadaan }); terapkan(); }
  }

  // ---------- lagu ----------
  let posisiTertahan = null, tundaPosisi = null, tundaSampul = null;

  function terimaLagu(t) {
    const kunci = kunciLagu(t), sampul = t.cover?.id ?? null;
    if (k.lagu?.kunci === kunci) {
      if (sampul && sampul !== k.lagu.sampul) pasangSampul(sampul);
      return;
    }

    clearTimeout(tundaPosisi); clearTimeout(tundaSampul);
    const bukanLagu = iklan(t), ingat = ingatan.ambil(kunci);
    const lagu = { kunci, judul: bukanLagu ? 'Iklan' : t.title, artis: t.artist || t.albumArtist, album: t.album, durasi: posisiTertahan?.duration ?? 0, sampul, iklan: bukanLagu };
    pilihanSementara = null;
    pemilih.mulai(null, ingat.bpm);
    ubah({ video: bacaVideo(ingat.video), lagu, geser: ingat.geser, bpm: ingat.bpm, lirik: { kunci, keadaan: bukanLagu ? 'kosong' : 'memuat' } });
    if (posisiTertahan) { terapkanPosisi(posisiTertahan); posisiTertahan = null; }

    if (!bukanLagu) { deret.masuk(ringkas(lagu)); ubah({ deret: deret.tampil() }); }
    kirimRiwayat();
    if (sampul) pasangSampul(sampul);
    // Cover biasanya menyusul dalam 0,05 detik. Warna lama dipertahankan sebentar supaya tampilannya tidak berkedip.
    else tundaSampul = setTimeout(() => { if (k.lagu?.kunci === kunci && !k.lagu.sampul) { pemilih.warnaBaru('lain'); perbaruiRupa(); } }, 900);
    mulaiDengar(kunci);
    mintaLirik();
    perbaruiSpotify();
    terapkan();
  }

  function pasangSampul(id) {
    clearTimeout(tundaSampul);
    const lagu = { ...k.lagu, sampul: id };
    deret.perbarui(ringkas(lagu));
    if (riwayat.daftar[0]?.kunci === lagu.kunci) riwayat.tambah({ ...lagu, durasi: lagu.durasi || riwayat.daftar[0].durasi });
    ubah({ lagu, deret: deret.tampil() });
    kirimRiwayat();
    const warna = warnaSampul(id, path.join(SAMPUL, id + '.png'));
    if (warna) pemilih.warnaBaru(warna.jenis);
    perbaruiRupa();
  }

  function lepasLagu() {
    if (!k.lagu) return;
    clearTimeout(tundaLirik); batalLirik?.abort(); clearTimeout(tundaDengar);
    statusDikenal = false;
    ubah({ lagu: null, putar: { status: 'paused', sejak: 0, acak: null, ulang: null, bisa: {} }, lirik: { kunci: null, keadaan: 'kosong' }, bpm: 0 });
    perbaruiRupa(); perbaruiMesin(); terapkan();
  }

  const ringkas = ({ kunci, judul, artis, album, durasi, sampul }) => ({ kunci, judul, artis, album, durasi, sampul });

  // ---------- posisi ----------
  function terimaPosisi(p) {
    const pos = { position: p.position, duration: p.duration, updatedAt: p.updatedAt };
    // Saat berganti lagu, posisi lagu baru datang sekitar 0,06 detik sebelum judulnya. Durasinya sudah lain,
    // jadi ditahan sebentar supaya lirik lagu lama tidak sempat melompat ke awal.
    if (k.lagu?.durasi && Math.abs(p.duration - k.lagu.durasi) > 0.5) {
      posisiTertahan = pos;
      clearTimeout(tundaPosisi);
      tundaPosisi = setTimeout(() => { if (posisiTertahan) { terapkanPosisi(posisiTertahan); posisiTertahan = null; } }, 400);
      return;
    }
    terapkanPosisi(pos);
  }

  function terapkanPosisi(pos) {
    ubah({ posisi: pos });
    if (k.lagu && pos.duration > 0 && Math.abs(pos.duration - k.lagu.durasi) > 0.02) {
      const baru = !k.lagu.durasi;
      k.lagu = { ...k.lagu, durasi: pos.duration };
      deret.perbarui(ringkas(k.lagu));
      if (riwayat.daftar[0]?.kunci === k.lagu.kunci) riwayat.tambah(k.lagu); // durasinya baru terbaca sekarang
      ubah({ lagu: k.lagu });
      kirimRiwayat();
      if (baru && k.lirik.keadaan === 'memuat') mintaLirik();
    }
  }

  // ---------- baru diputar ----------
  let dengar = null, tundaDengar = null;
  function mulaiDengar(kunci) { dengar = { kunci, total: 0, sejak: null, tercatat: riwayat.daftar[0]?.kunci === kunci }; hitungDengar(); }
  function hitungDengar() {
    clearTimeout(tundaDengar);
    if (!dengar || dengar.tercatat || !k.lagu || k.lagu.iklan) return;
    const t = Date.now();
    if (dengar.sejak) { dengar.total += (t - dengar.sejak) / 1000; dengar.sejak = null; }
    if (k.putar.status !== 'playing') return;
    dengar.sejak = t;
    tundaDengar = setTimeout(() => {
      if (dengar?.kunci !== k.lagu?.kunci) return;
      dengar.tercatat = true;
      riwayat.tambah(k.lagu);
      kirimRiwayat();
    }, Math.max(0, DIANGGAP_DIPUTAR - dengar.total) * 1000);
  }
  /** Tujuh baris: lagu sekarang di atas, lalu yang diputar sebelumnya. */
  function kirimRiwayat() {
    const lama = riwayat.daftar.filter((l) => l.kunci !== k.lagu?.kunci);
    ubah({ riwayat: (k.lagu && !k.lagu.iklan ? [ringkas(k.lagu), ...lama] : lama).slice(0, 7) });
  }

  // ---------- lirik ----------
  let batalLirik = null, tundaLirik = null;
  function mintaLirik() {
    clearTimeout(tundaLirik); batalLirik?.abort();
    const lagu = k.lagu;
    if (!lagu || lagu.iklan) return;
    const pasang = (hasil) => { if (k.lagu?.kunci === lagu.kunci) ubah({ lirik: { kunci: lagu.kunci, keadaan: hasil.jenis, perKata: !!hasil.perKata, baris: hasil.baris ?? [] } }); };
    if (lagu.durasi) { const s = lirik.dariSimpanan(lagu); if (s) return pasang(s); }

    // Ditunda sedikit supaya melompati banyak lagu tidak membanjiri LRCLIB.
    tundaLirik = setTimeout(async () => {
      if (!k.lagu?.durasi && k.lagu?.kunci === lagu.kunci) return; // diulang begitu durasinya terbaca
      const batal = batalLirik = new AbortController();
      try { pasang(await lirik.cari(k.lagu, batal.signal)); }
      catch (e) {
        if (e instanceof Dibatalkan || k.lagu?.kunci !== lagu.kunci) return;
        if (!(e instanceof Luring)) catat('lirik', e.stack || e);
        ubah({ lirik: { kunci: lagu.kunci, keadaan: 'luring' } });
        tundaLirik = setTimeout(mintaLirik, 20000);
      }
    }, lagu.durasi ? 350 : 600);
  }

  // ---------- suasana dan warna ----------
  function perbaruiRupa() {
    const lagu = k.lagu, warna = lagu?.sampul ? warnaSampul(lagu.sampul, path.join(SAMPUL, lagu.sampul + '.png')) : null;
    const pilihan = lagu ? ingatan.ambil(lagu.kunci).suasana : null;
    let suasana;
    if (setelan.kunci.nyala) suasana = { nomor: setelan.kunci.suasana, sumber: 'kunci' };
    else if (pilihan !== null) suasana = { nomor: pilihan, sumber: 'pilihan' };
    else if (pilihanSementara !== null) suasana = { nomor: pilihanSementara, sumber: 'pilihan' };
    else suasana = { nomor: lagu ? pemilih.otomatis : k.suasana.nomor, sumber: 'otomatis' };
    // Suasana Video hanya berlaku untuk lagu yang punya video. Lagu lain memakai Cover Hidup.
    if (suasana.nomor === VIDEO && !k.video) suasana.nomor = COVER_HIDUP;
    const rupa = hitungRupa(warna, { gelap: setelan.gelap, suasana: suasana.nomor, mode: k.mode });
    if (JSON.stringify([suasana, rupa]) !== JSON.stringify([k.suasana, k.rupa])) ubah({ suasana, rupa });
    perbaruiIkon();
  }

  let ikonKini = null;
  function perbaruiIkon() {
    const id = setelan.ikonHidup && k.tampil ? k.lagu?.sampul ?? null : null, sidik = id && id + k.rupa.palet[0];
    if (sidik === ikonKini) return;
    ikonKini = sidik;
    nampan.pasangSampul(id && path.join(SAMPUL, id + '.png'), k.rupa.palet[0]);
  }

  // ---------- video milik pengguna ----------
  function bacaVideo(jalur) {
    if (!jalur || !JENIS_VIDEO[path.extname(jalur).toLowerCase()] || !fs.existsSync(jalur)) return null;
    return { id: createHash('sha1').update(jalur).digest('hex').slice(0, 20), jalur, nama: path.basename(jalur) };
  }

  function pasangVideo(jalur) {
    if (!k.lagu || k.lagu.iklan) return false;
    const video = jalur ? bacaVideo(jalur) : null;
    if (jalur && !video) { pesan('Berkas itu bukan video yang bisa diputar. Pakai mp4, webm, mov, atau mkv.', 'galat'); return false; }
    ingatan.ubah(k.lagu.kunci, { video: video?.jalur ?? null, suasana: video ? VIDEO : null });
    if (video && setelan.kunci.nyala) {
      setelan.kunci = { nyala: false, suasana: null };
      simpananSetelan.tandai(); ubah({ setelan });
    }
    ubah({ video }); perbaruiRupa();
    return true;
  }

  async function pilihVideo() {
    const lagu = k.lagu;
    if (!lagu) return false;
    const pilihan = { title: `Pilih video untuk "${lagu.judul}"`, buttonLabel: 'Pakai video ini', properties: ['openFile'], filters: [{ name: 'Video', extensions: Object.keys(JENIS_VIDEO).map((x) => x.slice(1)) }] };
    const h = await (k.depan ? dialog.showOpenDialog(jendela.utama, pilihan) : dialog.showOpenDialog(pilihan));
    return !h.canceled && k.lagu?.kunci === lagu.kunci && pasangVideo(h.filePaths[0]);
  }

  // ---------- mesin suara ----------
  let tundaMesin = null, mesinJalan = null;
  /** Suara hanya didengar saat Spotify berstatus memutar dan ada yang ditampilkan. Tidak pernah direkam. */
  function perbaruiMesin() {
    const perlu = k.putar.status === 'playing' && !!k.lagu && k.tampil && !terkunci && !cahayaDanLatarTertutup();
    if (perlu === mesinJalan) return;
    mesinJalan = perlu;
    clearTimeout(tundaMesin);
    if (perlu) perintahMesin('mulai');
    else { perintahMesin('jeda'); tundaMesin = setTimeout(() => perintahMesin('lepas'), 15000); }
  }
  const cahayaDanLatarTertutup = () => !!penuh && setelan.sembunyiPenuh && jendela.daftarLayar.length === 1;

  function perintahMesin(nama) {
    const wc = jendela.mesin?.webContents;
    if (!wc || wc.isDestroyed()) return;
    // userGesture = true: Chromium hanya mengizinkan penangkapan suara setelah "sentuhan" pengguna.
    wc.executeJavaScript(`globalThis.mesin && mesin.${nama}()`, true).catch((e) => catat('mesin', nama, e));
  }

  session.defaultSession.setPermissionRequestHandler((wc, izin, jawab) => jawab(wc === jendela.mesin?.webContents && izin === 'display-capture'));
  session.defaultSession.setPermissionCheckHandler((wc, izin) => wc === jendela.mesin?.webContents && izin === 'display-capture');
  // Chromium mewajibkan jalur video saat menangkap suara PC. Yang diberikan adalah jendela mesin yang kosong, bukan layar pengguna,
  // dan jalur itu langsung dimatikan. Mikrofon tidak pernah dipakai.
  session.defaultSession.setDisplayMediaRequestHandler((minta, jawab) => {
    if (minta.frame && minta.frame === jendela.mesin?.webContents.mainFrame) jawab({ video: minta.frame, audio: 'loopback' });
    else jawab(null);
  });

  // ---------- tampilan ----------
  function terapkan() {
    jendela.atur({ tampil: k.tampil, adaLagu: !!k.lagu, penuh, depan: k.depan, desktop, pulauTertutup });
    // Jendela lain bisa menutupi pulau di desktop hanya sebagian. Selama yang melayang tampil, yang di desktop disembunyikan.
    const melayang = !!jendela.pulau?.isVisible();
    if (melayang !== k.pulauMelayang) ubah({ pulauMelayang: melayang });
    perbaruiMesin();
    nampan.perbarui({ tampil: k.tampil, depan: k.depan, mode: k.mode, pulau: setelan.barKecil, otomatis: k.otomatis, judul: k.lagu ? `${k.lagu.judul} - ${k.lagu.artis}` : '', pintasan: k.pintasanGagal ? '' : setelan.pintasan });
  }

  function aturMode(mode) {
    if (!MODE.includes(mode)) return;
    if (!k.tampil) ubah({ tampil: true });
    if (mode === 'kerja' && k.depan) ubah({ depan: false }); // mode Kerja berarti memakai aplikasi lain
    if (mode !== k.mode) { ubah({ mode }); setelan.mode = mode; simpananSetelan.tandai(); perbaruiRupa(); }
    terapkan();
  }

  function aturTampil(tampil) {
    if (tampil !== k.tampil) ubah({ tampil });
    terapkan();
  }

  /** depan = true: maju menutupi layar. false: kembali menjadi desktop. */
  function aturDepan(depan) {
    if (!k.tampil) ubah({ tampil: true });
    if (depan !== k.depan) ubah({ depan, ...(depan ? { tertutup: false } : {}) });
    terapkan();
  }

  function aturPintasan(baru) {
    globalShortcut.unregisterAll();
    let berhasil = !baru;
    if (baru) { try { berhasil = globalShortcut.register(baru, () => aturDepan(!k.tampil || !k.depan)); } catch { berhasil = false; } }
    ubah({ pintasanGagal: !berhasil });
    if (!berhasil) catat('pintasan', baru, 'sudah dipakai aplikasi lain');
    return berhasil;
  }

  const argumenOtomatis = app.isPackaged ? ['--otomatis'] : [app.getAppPath(), '--otomatis'];
  const bacaOtomatis = () => app.getLoginItemSettings({ path: process.execPath, args: argumenOtomatis }).openAtLogin;
  function aturOtomatis(nyala) {
    app.setLoginItemSettings({ openAtLogin: nyala, path: process.execPath, args: argumenOtomatis });
    ubah({ otomatis: bacaOtomatis() });
    terapkan();
  }

  async function buka(alamat, gagal) {
    try { await shell.openExternal(alamat); return true; }
    catch (e) { catat('utama', 'tidak bisa membuka Spotify', e); pesan(gagal, 'galat'); return false; }
  }
  const cariDiSpotify = (teks) => buka('spotify:search:' + encodeURIComponent(teks.trim().slice(0, 200)), 'Spotify desktop tidak bisa dibuka. Pastikan sudah terpasang.');

  // ---------- perintah dari halaman dan dari ikon tray ----------
  const bilangan = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null);
  const PERINTAH = {
    putarJeda: () => pembaca.perintah(k.putar.status === 'playing' ? 'pause' : 'play'),
    berikut: () => pembaca.perintah('next'),
    sebelum: () => pembaca.perintah('previous'),
    posisi: (v) => { const p = bilangan(v, 0, k.posisi.duration || 0); return p === null ? false : pembaca.perintah('seek', { position: p }); },
    acak: (v) => pembaca.perintah('shuffle', { on: v === true }),
    ulang: (v) => ['none', 'track', 'list'].includes(v) && pembaca.perintah('repeat', { mode: v }),
    volume: (v) => { const n = bilangan(v, 0, 1); return n === null ? false : pembaca.perintah('volume', { value: n }); },
    mode: (v) => aturMode(v),
    cari: (v) => typeof v === 'string' && v.trim() !== '' && cariDiSpotify(v),
    cariLagu: (v) => { const l = [...riwayat.daftar, ...deret.isi].find((x) => x.kunci === v); return !!l && cariDiSpotify(`${l.judul} ${l.artis}`); },
    video: (v) => (v === 'pilih' ? pilihVideo() : v === 'lepas' ? pasangVideo(null) : typeof v === 'string' && path.isAbsolute(v) && pasangVideo(v)),
    // Tautan yang disimpan pengguna. Diambil dari papan klip hanya saat tombolnya ditekan.
    tambahTautan: () => {
      const t = uraiTautan(clipboard.readText());
      if (!t) { pesan('Salin dulu tautannya di Spotify: buka playlist, klik titik tiga, Bagikan, lalu Salin tautan.'); return null; }
      if (!setelan.tautan.some((x) => x.id === t.id)) { setelan.tautan = [...setelan.tautan, { ...t, nama: `${JENIS_TAUTAN[t.jenis]} ${setelan.tautan.filter((x) => x.jenis === t.jenis).length + 1}` }].slice(-40); simpananSetelan.tandai(); ubah({ setelan }); }
      return t.id;
    },
    namaiTautan: (v) => { const t = setelan.tautan.find((x) => x.id === v?.id); if (!t || typeof v.nama !== 'string' || !v.nama.trim()) return false; t.nama = v.nama.trim().slice(0, 80); simpananSetelan.tandai(); ubah({ setelan }); return true; },
    hapusTautan: (v) => { setelan.tautan = setelan.tautan.filter((x) => x.id !== v); simpananSetelan.tandai(); ubah({ setelan }); return true; },
    bukaTautan: (v) => { const t = setelan.tautan.find((x) => x.id === v); return !!t && buka(`spotify:${t.jenis}:${t.id}`, 'Spotify desktop tidak bisa dibuka.'); },
    bukaSpotify: () => buka('spotify:', 'Spotify desktop tidak ditemukan. Pasang dulu dari spotify.com.'),
    suasana: (v) => {
      if (!k.lagu) return false;
      if (v === 'otomatis') { setelan.kunci = { nyala: false, suasana: null }; simpananSetelan.tandai(); pilihanSementara = null; ingatan.ubah(k.lagu.kunci, { suasana: null }); ubah({ setelan }); }
      else if (Number.isInteger(v) && v >= 0 && v < SUASANA.length) {
        if (setelan.kunci.nyala) { setelan.kunci.suasana = v; simpananSetelan.tandai(); ubah({ setelan }); } else ingatan.ubah(k.lagu.kunci, { suasana: v });
      } else return false;
      perbaruiRupa(); return true;
    },
    kunciSuasana: (v) => {
      const nyala = v === true;
      if (!nyala) pilihanSementara = k.suasana.nomor;
      setelan.kunci = nyala ? { nyala: true, suasana: k.suasana.nomor } : { nyala: false, suasana: null };
      simpananSetelan.tandai(); ubah({ setelan }); perbaruiRupa(); return true;
    },
    geserLirik: (v) => {
      const d = bilangan(v, -15, 15); if (d === null || !k.lagu) return false;
      const geser = Math.round(Math.max(-15, Math.min(15, k.geser + d)) * 10) / 10;
      ingatan.ubah(k.lagu.kunci, { geser }); ubah({ geser }); return true;
    },
    setelan: (v) => {
      if (!v || typeof v !== 'object') return false;
      const { kunci, pintasan, mode, tautan, ...boleh } = v;
      const gabung = Object.fromEntries(['layar', 'panel', 'pulau', 'warna'].map((n) => [n, { ...setelan[n], ...(boleh[n] || {}) }]));
      Object.assign(setelan, rapikanSetelan({ ...setelan, ...boleh, ...gabung }));
      simpananSetelan.tandai(); ubah({ setelan }); perbaruiRupa(); terapkan(); return true;
    },
    pintasan: (v) => {
      if (typeof v !== 'string' || v.length > 60) return false;
      const lama = setelan.pintasan;
      if (aturPintasan(v)) { setelan.pintasan = v; simpananSetelan.tandai(); ubah({ setelan }); terapkan(); return true; }
      aturPintasan(lama); return false;
    },
    otomatis: (v) => { aturOtomatis(v === true); return k.otomatis === (v === true); },
    pengaturan: () => { ubah({ layar: namaLayar() }); jendela.bukaPengaturan(); },
    bukaFolderData: () => shell.openPath(DATA),
    bukaCari: (v) => { const l = ['x', 'y', 'width', 'height'].map((n) => bilangan(v?.[n], 0, 20000)); if (l.includes(null)) return false; jendela.bukaCari({ x: l[0], y: l[1], width: l[2], height: l[3] }); return true; },
    tutupCari: () => jendela.cari?.close(),
    pulauDisentuh: (v) => { jendela.pulau?.setIgnoreMouseEvents(v !== true, { forward: true }); },
    seretPulau: (v) => { const x = ['mulai', 'jalan', 'selesai'].includes(v) ? jendela.seretPulau(v) : null; return x === null || PERINTAH.setelan({ pulau: { x } }); },
    sudahKenal: () => { setelan.sudahKenal = setelan.kenalPulau = true; simpananSetelan.tandai(); },
    mesin: (v) => terimaMesin(v),
    depan: (v) => aturDepan(v === undefined ? !k.depan : v === true),
    tampilkan: () => aturDepan(true), sembunyikan: () => aturTampil(false), tampilAtauSembunyi: () => aturDepan(!k.tampil || !k.depan),
    keluar: () => app.quit()
  };

  function terimaMesin(v) {
    if (!v || typeof v !== 'object') return;
    if (v.ketuk) { if (setelan.ikonHidup && k.tampil) nampan.ketuk(); return; }
    if (v.buka === true) { if (mesinJalan) perintahMesin('buka'); return; }
    if (typeof v.suara === 'string' && v.suara !== k.suara) { catat('mesin', 'suara', v.suara, v.sebab ?? ''); ubah({ suara: v.suara }); }
    const bpm = bilangan(v.bpm, 60, 180);
    if (bpm && k.lagu && v.kunci === k.lagu.kunci && Math.abs(bpm - k.bpm) >= 0.5) {
      ubah({ bpm });
      ingatan.ubah(k.lagu.kunci, { bpm: Math.round(bpm * 10) / 10 });
      pemilih.tempoTerbaca(bpm);
      perbaruiRupa();
    }
  }

  const dariKita = (e) => e.senderFrame?.url.startsWith('denyut://app/ui/');
  ipcMain.handle('keadaan', (e) => (dariKita(e) ? k : null));
  ipcMain.handle('perintah', (e, nama, isi) => (dariKita(e) && Object.hasOwn(PERINTAH, nama) ? PERINTAH[nama](isi) : false));

  const namaLayar = () => jendela.daftarLayar.map((d, i) => ({ id: String(d.id), nama: `${d.label || 'Monitor ' + (i + 1)} (${Math.round(d.bounds.width * d.scaleFactor)} x ${Math.round(d.bounds.height * d.scaleFactor)})` }));

  // ---------- mulai ----------
  const nampan = new Nampan(IKON_TRAY, (nama, isi) => PERINTAH[nama]?.(isi));
  jendela.on('sembunyikan', () => aturTampil(false));
  jendela.on('turun', () => aturDepan(false));
  jendela.on('taruh', ({ cmd, hwnd, titik, petak }) => { pembaca.perintah(cmd, { hwnd }); pembaca.perintah('watch', { hwnd, points: titik, grid: petak }); });
  jendela.on('layar-berubah', () => { ubah({ layar: namaLayar() }); terapkan(); });
  jendela.on('termuat', (halaman) => { if (halaman === 'mesin') { mesinJalan = null; perbaruiMesin(); } });
  jendela.siapkan();
  ubah({ otomatis: bacaOtomatis(), layar: namaLayar(), riwayat: riwayat.daftar.slice(0, 7) });
  if (!aturPintasan(setelan.pintasan)) {
    const mau = pintasanTeks(setelan.pintasan), ganti = PINTASAN_CADANGAN.find((c) => c !== setelan.pintasan && aturPintasan(c));
    if (ganti) { setelan.pintasan = ganti; simpananSetelan.tandai(); ubah({ setelan }); }
    const isi = ganti ? `${mau} sudah dipakai aplikasi lain, jadi pintasan Denyut sekarang ${pintasanTeks(ganti)}.` : `${mau} sudah dipakai aplikasi lain. Pilih pintasan lain di Pengaturan.`;
    jendela.utama.webContents.once('did-finish-load', () => setTimeout(() => pesan(isi), setelan.sudahKenal ? 1500 : 9000));
  }
  jendela.utama.once('ready-to-show', () => terapkan());
  pembaca.mulai();
  setTimeout(bersihkanSampul, 20000);

  app.on('second-instance', () => aturDepan(true));
  app.on('window-all-closed', () => { /* tetap jalan di dekat jam */ });
  app.on('child-process-gone', (_e, d) => catat('utama', 'proses', d.type, d.reason));
  powerMonitor.on('on-battery', () => ubah({ baterai: true }));
  powerMonitor.on('on-ac', () => ubah({ baterai: false }));
  powerMonitor.on('lock-screen', () => { terkunci = true; perbaruiMesin(); });
  powerMonitor.on('unlock-screen', () => { terkunci = false; perbaruiMesin(); });
  powerMonitor.on('resume', () => { pembaca.perintah('refresh'); perintahMesin('alatBerubah'); });

  let beres = false;
  app.on('before-quit', () => {
    if (beres) return;
    beres = true;
    catat('utama', 'keluar');
    clearTimeout(tundaLirik); batalLirik?.abort();
    globalShortcut.unregisterAll();
    pembaca.berhenti();
    for (const s of [simpananSetelan, riwayat.simpanan, ingatan.simpanan]) s.tuntaskan();
    nampan.tutup();
    jendela.tutupSemua();
  });

  /** Cover lagu yang sudah tidak ada di riwayat dihapus supaya folder data tidak membengkak. */
  function bersihkanSampul() {
    const pakai = riwayat.sampulDipakai();
    for (const l of deret.isi) if (l.sampul) pakai.add(l.sampul);
    try { for (const f of fs.readdirSync(SAMPUL)) if (/^[0-9a-f]{24}\.png$/.test(f) && !pakai.has(f.slice(0, 24))) fs.unlinkSync(path.join(SAMPUL, f)); } catch { /* belum ada folder cover */ }
  }

  if (!app.isPackaged) globalThis.__uji = { k, jendela, pembaca, PERINTAH, terapkan, ubah, pemilih, get penuh() { return penuh; } };
}

function cariPembaca() {
  const nama = 'pembaca-lagu.exe';
  if (app.isPackaged) return path.join(process.resourcesPath, 'pembaca-lagu', nama);
  // Saat dikembangkan: pakai hasil bangunan yang paling baru.
  const tempat = ['terbit', 'bin/uji', 'bin/Release/net10.0-windows10.0.17763.0/win-x64'].map((f) => path.join(AKAR, 'pembaca-lagu', f, nama)).filter((t) => fs.existsSync(t));
  return tempat.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] ?? path.join(AKAR, 'pembaca-lagu', 'terbit', nama);
}

export const pintasanTeks = (p) => (p || '').replace('CommandOrControl', 'Ctrl').replaceAll('+', ' + ');
