// Semua jendela aplikasi.
//   mesin   : tidak terlihat, mendengar suara PC dan menghitung pita, ketukan, dan tempo
//   utama   : desktop musiknya. Tinggal di belakang semua aplikasi, dan maju ke depan hanya kalau dipanggil
//   cahaya  : cahaya tepi, selalu di atas, klik mouse tembus. Bisa satu per monitor
//   pulau   : kapsul pemutar yang melayang, muncul saat pulau di desktop tertutup aplikasi lain
//   cari    : kolom cari yang bisa diketik saat jendela utama sedang menjadi latar
//   pengaturan
import { app, BrowserWindow, MessageChannelMain, screen } from 'electron';
import { EventEmitter } from 'node:events';
import { fit } from '../shared/ukuran.js';
import { layarUtama, layarCahaya, layarBar, tertutup } from '../shared/layar.js';
import { kotakPulau, letakPulau, skalaPulau, TEPI } from '../shared/pulau.js';
import { catat } from './catatan.js';

const LATAR = '#0b0a09';
const sama = (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

export class Jendela extends EventEmitter {
  cahaya = new Map();
  #tempat = null; // null = belum tampil, 'depan', 'belakang', atau 'desktop' (Win+D sedang memperlihatkan desktop)
  #terakhir = null;
  #muatUlang = [];

  /** @param {{ alamat: (h: string) => string, preload: string, ikon: string, ukuranUji?: {width: number, height: number}|null }} o */
  constructor(o) { super(); Object.assign(this, o); }

  // ---------- membuat jendela ----------

  #buat(halaman, pilihan, web = {}) {
    const w = new BrowserWindow({
      show: false, icon: this.ikon, ...pilihan,
      webPreferences: { preload: this.preload, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, ...web }
    });
    const wc = w.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('console-message', (e) => { if (e.level === 'warning' || e.level === 'error') catat(halaman, e.message.slice(0, 500)); });
    wc.on('render-process-gone', (_e, d) => {
      catat(halaman, 'halaman berhenti:', d.reason);
      if (d.reason === 'clean-exit' || w.isDestroyed()) return;
      const t = Date.now();
      this.#muatUlang = this.#muatUlang.filter((x) => t - x < 60000);
      if (this.#muatUlang.push(t) <= 5) setTimeout(() => { if (!w.isDestroyed()) wc.reload(); }, 500);
    });
    wc.on('did-finish-load', () => this.emit('termuat', halaman, w));
    w.loadURL(this.alamat(halaman));
    return w;
  }

  siapkan() {
    this.mesin = this.#buat('mesin', { width: 320, height: 200, skipTaskbar: true, focusable: false }, { backgroundThrottling: false });
    this.utama = this.#buat('utama', {
      ...this.#kotakUtama(), title: 'Denyut', backgroundColor: LATAR, frame: false, thickFrame: false, roundedCorners: false, hasShadow: false,
      resizable: false, movable: false, maximizable: false, fullscreenable: false
    });
    this.utama.on('close', (e) => { if (!this.sedangKeluar) { e.preventDefault(); this.emit('sembunyikan'); } });
    // Begitu aplikasi lain dipakai, Denyut turun sendiri menjadi desktop. Jendela milik sendiri (pengaturan) tidak dihitung.
    app.on('browser-window-blur', () => setTimeout(() => { if (this.#tempat === 'depan' && !this.diam && !this.sedangKeluar && !BrowserWindow.getFocusedWindow()) this.emit('turun'); }, 150));
    this.pulau = this.#buat('pulau', { width: 520, height: 270, title: 'Denyut, pulau', ...this.#gayaLapisan() });
    this.pulau.setAlwaysOnTop(true, 'screen-saver');
    this.pulau.setIgnoreMouseEvents(true, { forward: true });

    const siap = new Set();
    this.on('termuat', (halaman, w) => {
      siap.add(halaman);
      // Jalur data suara dibuat ulang tiap kali salah satu ujungnya dimuat ulang.
      if (halaman === 'mesin') { this.#sambungkan(this.utama); this.#sambungkan(this.pulau); for (const c of this.cahaya.values()) this.#sambungkan(c); }
      else if (['utama', 'pulau', 'cahaya'].includes(halaman) && siap.has('mesin')) this.#sambungkan(w);
    });
    for (const kejadian of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(kejadian, () => this.emit('layar-berubah'));
  }

  #gayaLapisan() {
    return { frame: false, transparent: true, thickFrame: false, roundedCorners: false, hasShadow: false, focusable: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true };
  }

  #sambungkan(w) {
    if (!w || w.isDestroyed() || this.mesin.isDestroyed()) return;
    const { port1, port2 } = new MessageChannelMain();
    this.mesin.webContents.postMessage('jalur', 'pendengar', [port1]);
    w.webContents.postMessage('jalur', 'suara', [port2]);
  }

  // ---------- letak ----------

  get daftarLayar() {
    const d = screen.getAllDisplays();
    if (!this.ukuranUji) return d;
    const kotak = { x: d[0].bounds.x + (this.diam ? 9000 : 0), y: d[0].bounds.y, ...this.ukuranUji };
    return [{ ...d[0], bounds: kotak, workArea: kotak }];
  }

  get #idUtama() { return screen.getPrimaryDisplay().id; }

  #kotakUtama() { return this.#kotakPenuh(layarUtama(this.setelan, this.daftarLayar, this.#idUtama)); }

  /**
   * Seluas layar, kecuali kalau taskbar disembunyikan otomatis: dua piksel paling bawah disisakan. Di garis itulah Windows
   * menunggu mouse untuk memunculkan taskbar, dan garis itu tidak bekerja kalau tertutup jendela lain, walau tembus klik.
   */
  #kotakPenuh({ bounds: b, workArea: k }) {
    const taskbarTersembunyi = k.height === b.height && k.width === b.width;
    return taskbarTersembunyi ? { ...b, height: b.height - 2 } : b;
  }

  /** Area kerja untuk pulau yang melayang. Garis pemicu taskbar itu juga dibiarkan kosong kalau pulaunya diletakkan di bawah. */
  #areaPulau(d) { const a = d.workArea, p = this.#kotakPenuh(d); return { ...a, height: Math.min(a.y + a.height, p.y + p.height) - a.y }; }

  #tertutup(layar, penuh) {
    if (!penuh) return false;
    const asli = process.platform === 'win32' ? screen.dipToScreenRect(null, layar.bounds) : layar.bounds;
    return tertutup(penuh, asli);
  }

  #taruh(w, kotak) { if (!sama(w.getBounds(), kotak)) w.setBounds(kotak); }

  // ---------- menampilkan sesuai keadaan ----------

  /**
   * Menyamakan semua jendela dengan keadaan aplikasi. Aman dipanggil berkali-kali.
   * @param {{ tampil: boolean, adaLagu: boolean, penuh: object|null, depan: boolean, desktop: boolean, pulauTertutup: boolean }} s
   */
  atur(s) {
    this.#terakhir = s;
    const layar = this.daftarLayar;
    this.#taruh(this.utama, this.#kotakUtama());

    if (!s.tampil) { this.utama.hide(); this.#tempat = null; }
    else if (s.depan) this.#keDepan();
    else this.#keDesktop(s.desktop);

    const sembunyi = (d) => this.setelan.sembunyiPenuh && this.#tertutup(d, s.penuh);
    this.#aturCahaya(s.tampil && s.adaLagu && this.setelan.cahaya >= 2 ? layarCahaya(this.setelan, layar, this.#idUtama) : [], sembunyi);

    // Pulau di desktop dan pulau yang melayang tidak pernah kelihatan bersamaan: yang melayang menggantikan yang tertutup.
    const dPulau = layarBar(this.setelan, layar, this.#idUtama);
    if (s.tampil && s.adaLagu && !s.depan && !s.desktop && s.pulauTertutup && this.setelan.barKecil && !sembunyi(dPulau)) {
      if (!this.menyeret) this.#taruh(this.pulau, kotakPulau(this.#areaPulau(dPulau), this.#skalaPulau(dPulau), this.setelan.pulau));
      if (!this.pulau.isVisible()) this.pulau.showInactive();
    } else if (this.pulau.isVisible()) this.pulau.hide();
  }

  aturLagi() { if (this.#terakhir) this.atur(this.#terakhir); }
  #skalaPulau({ bounds: b }) { return skalaPulau(fit(b.width, b.height)); }

  /** Pulau yang melayang diseret ke samping. Mengembalikan letak barunya (0 sampai 1) setelah dilepas. @param {'mulai' | 'jalan' | 'selesai'} tahap */
  seretPulau(tahap) {
    const w = this.pulau, d = this.#areaPulau(layarBar(this.setelan, this.daftarLayar, this.#idUtama)), b = w.getBounds(), mouse = screen.getCursorScreenPoint().x;
    if (tahap === 'mulai') { this.menyeret = { beda: b.x + b.width / 2 - mouse }; return null; }
    if (!this.menyeret) return null;
    const x = letakPulau(d, b.width, mouse + this.menyeret.beda);
    if (tahap === 'jalan') { w.setBounds({ ...b, x: Math.round(d.x + d.width * x - b.width / 2) }); return null; }
    this.menyeret = null;
    return x;
  }
  get tempat() { return this.#tempat; }

  #keDepan() {
    const w = this.utama;
    if (this.#tempat === 'depan') { if (!w.isVisible()) w.show(); return; }
    this.#tempat = 'depan';
    w.setFocusable(true);
    w.setSkipTaskbar(false);
    if (this.diam) { w.showInactive(); return; }
    this.#angkat(w);
  }

  /** Windows menolak aplikasi yang tidak sedang aktif menaikkan jendelanya sendiri. Ditandai "selalu di atas" sekejap selalu berhasil. */
  #angkat(w) {
    if (w.isMinimized()) w.restore();
    w.setAlwaysOnTop(true);
    w.show();
    w.setAlwaysOnTop(false);
    w.focus();
  }

  /** Tinggal di desktop: di belakang semua aplikasi, atau tepat di atas desktop saat Win+D ditekan. */
  #keDesktop(terbuka) {
    const w = this.utama, tempat = terbuka ? 'desktop' : 'belakang';
    if (this.#tempat === tempat && w.isVisible()) return;
    const dariDepan = this.#tempat === 'depan' || this.#tempat === null, pegangFokus = w.isFocused();
    this.#tempat = tempat;
    if (dariDepan) {
      if (w.isMinimized()) w.restore();
      // Tidak bisa difokus, jadi mengklik tombol di desktop tidak pernah mengangkatnya ke depan aplikasi yang sedang dipakai.
      w.setFocusable(false);
    }
    if (!w.isVisible()) w.showInactive();
    this.taruhDiDesktop();
    if (pegangFokus) w.blur(); // keyboard dikembalikan ke aplikasi yang sekarang ada di depan
  }

  /** Electron tidak punya perintah "taruh paling belakang", jadi dititipkan ke program pembaca lagu. */
  taruhDiDesktop() {
    if (this.#tempat !== 'belakang' && this.#tempat !== 'desktop') return;
    // Tiga titik di pulau yang diawasi. Begitu salah satunya tertutup, pulau yang melayang muncul di tempat yang sama.
    const k = this.#kotakUtama(), s = skalaPulau(fit(k.width, k.height)), titik = [-44, 0, 44].map((x) => screen.dipToScreenPoint({ x: Math.round(k.x + k.width / 2 + x * s), y: Math.round(k.y + (TEPI + 18) * s) }));
    const petak = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) petak.push(screen.dipToScreenPoint({ x: Math.round(k.x + (k.width * (i + 0.5)) / 8), y: Math.round(k.y + (k.height * (j + 0.5)) / 5) }));
    this.emit('taruh', { hwnd: nomorJendela(this.utama), cmd: this.#tempat === 'desktop' ? 'overDesktop' : 'bottom', titik: titik.map((t) => [Math.round(t.x), Math.round(t.y)]), petak: petak.map((t) => [Math.round(t.x), Math.round(t.y)]) });
  }

  #aturCahaya(layar, sembunyi) {
    const pakai = new Set(layar.map((d) => d.id));
    for (const [id, w] of this.cahaya) if (!pakai.has(id)) {
      // Satu jendela disimpan supaya cahaya langsung muncul saat dibutuhkan lagi.
      if (this.cahaya.size > 1) { w.destroy(); this.cahaya.delete(id); } else if (w.isVisible()) w.hide();
    }
    for (const d of layar) {
      let w = this.cahaya.get(d.id);
      if (!w) {
        w = this.#buat('cahaya', { ...this.#kotakPenuh(d), title: 'Denyut, cahaya tepi', ...this.#gayaLapisan() });
        w.setIgnoreMouseEvents(true);
        w.setAlwaysOnTop(true, 'screen-saver');
        this.cahaya.set(d.id, w);
      }
      this.#taruh(w, this.#kotakPenuh(d));
      if (sembunyi(d)) { if (w.isVisible()) w.hide(); }
      else if (!w.isVisible()) w.showInactive();
    }
  }


  // ---------- jendela kecil ----------

  /** Kolom cari untuk mode Kerja, muncul tepat di atas kolom cari yang ada di latar. @param {{x,y,width,height}} letak di jendela utama */
  bukaCari(letak) {
    if (this.cari && !this.cari.isDestroyed()) { this.cari.focus(); return; }
    const b = this.utama.getBounds(), tepi = 40;
    const w = this.cari = this.#buat('cari', {
      ...this.#gayaLapisan(), focusable: true, title: 'Cari lagu di Spotify',
      x: Math.round(b.x + letak.x - tepi), y: Math.round(b.y + letak.y - tepi), width: Math.round(letak.width + tepi * 2), height: Math.round(letak.height + tepi * 2)
    });
    w.setAlwaysOnTop(true, 'pop-up-menu');
    w.once('ready-to-show', () => { w.show(); w.focus(); });
    w.on('blur', () => { if (!w.isDestroyed()) w.close(); });
    w.on('closed', () => { this.cari = null; });
  }

  bukaPengaturan() {
    if (this.pengaturan && !this.pengaturan.isDestroyed()) { this.pengaturan.show(); this.pengaturan.focus(); return; }
    const d = layarUtama(this.setelan, this.daftarLayar, this.#idUtama).workArea, width = Math.min(720, d.width), height = Math.min(820, d.height - 40);
    const w = this.pengaturan = this.#buat('pengaturan', {
      width, height, x: Math.round(d.x + (d.width - width) / 2), y: Math.round(d.y + (d.height - height) / 2), title: 'Pengaturan Denyut',
      // Kaca buram dari Windows 11 sendiri. Di Windows 10 dan saat efek transparan dimatikan, warnanya kembali pekat.
      backgroundMaterial: 'acrylic', backgroundColor: '#00000000', darkTheme: true,
      resizable: false, maximizable: false, fullscreenable: false, titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#f3e9dc', height: 44 }
    });
    w.once('ready-to-show', () => { if (this.diam) w.showInactive(); else { w.show(); w.focus(); } });
    w.on('closed', () => { this.pengaturan = null; });
  }

  // ---------- lain-lain ----------

  get semua() { return [this.mesin, this.utama, this.pulau, this.cari, this.pengaturan, ...this.cahaya.values()].filter((w) => w && !w.isDestroyed()); }

  kirim(kabar) {
    const { lirik, ...ringan } = kabar;
    const adaRingan = Object.keys(ringan).length > 0;
    for (const w of this.semua) {
      if (w === this.utama || w === this.pulau) w.webContents.send('kabar', kabar);
      else if (adaRingan) w.webContents.send('kabar', ringan);
    }
  }

  tutupSemua() { this.sedangKeluar = true; for (const w of this.semua) w.destroy(); }
}

export function nomorJendela(w) {
  const h = w.getNativeWindowHandle();
  return (h.length >= 8 ? h.readBigUInt64LE(0) : BigInt(h.readUInt32LE(0))).toString();
}
