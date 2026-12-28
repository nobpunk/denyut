// Ikon di dekat jam Windows.
import { Menu, nativeImage, Tray } from 'electron';


const UKURAN = [[1, 16], [1.25, 20], [1.5, 24], [2, 32]]; // skala layar dan ukuran ikonnya
const TINGKAT = [0.3, 0.5, 0.74, 1]; // terangnya cincin

/** Cover lagu berbingkai cincin yang menyala tiap ketukan. Digambar titik per titik karena ukurannya hanya 16 sampai 32 px. */
function gambarIkon(sampul, warna, terang) {
  const jadi = nativeImage.createEmpty(), [R, G, B] = [1, 3, 5].map((i) => parseInt(warna.slice(i, i + 2), 16));
  for (const [scaleFactor, n] of UKURAN) {
    const seni = sampul.resize({ width: n, height: n, quality: 'best' }).toBitmap(), px = Buffer.alloc(n * n * 4), jari = n * 0.3, cincin = Math.max(1.6, n * 0.12);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = Math.abs(x + 0.5 - n / 2) - n / 2 + jari, dy = Math.abs(y + 0.5 - n / 2) - n / 2 + jari, jarak = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - jari;
      const isi = Math.max(0, Math.min(1, 0.5 - jarak)), tepi = Math.max(0, Math.min(1, jarak + cincin + 0.5)), i = (y * n + x) * 4;
      [[B, 0], [G, 1], [R, 2]].forEach(([w, k]) => { px[i + k] = Math.round((seni[i + k] * (1 - tepi) + w * terang * tepi) * isi); });
      px[i + 3] = Math.round(255 * isi);
    }
    jadi.addRepresentation({ scaleFactor, width: n, height: n, buffer: px });
  }
  return jadi;
}

export class Nampan {
  /** @param {string} ikon @param {(nama: string, isi?: any) => void} saatPilih */
  constructor(ikon, saatPilih) {
    this.saatPilih = saatPilih;
    this.biasa = ikon;
    this.bingkai = null;
    this.tray = new Tray(ikon);
    this.tray.on('click', () => saatPilih('tampilAtauSembunyi'));
  }

  perbarui({ tampil, depan, mode, pulau, otomatis, judul, pintasan }) {
    const sidik = JSON.stringify([tampil, depan, mode, pulau, otomatis, judul, pintasan]);
    if (sidik === this.sidik) return;
    this.sidik = sidik;
    const pilih = (nama, isi) => () => this.saatPilih(nama, isi);
    this.tray.setToolTip(judul ? `Denyut\n${judul}`.slice(0, 120) : 'Denyut');
    this.tray.setContextMenu(Menu.buildFromTemplate([
      { label: tampil && depan ? 'Taruh di desktop' : 'Bawa ke depan', accelerator: pintasan || undefined, registerAccelerator: false, click: pilih('depan', !(tampil && depan)) },
      tampil ? { label: 'Sembunyikan', click: pilih('sembunyikan') } : { label: 'Tampilkan di desktop', click: pilih('depan', false) },
      { type: 'separator' },
      ...[['cover', 'Mode Cover'], ['lirik', 'Mode Lirik'], ['kerja', 'Mode Kerja']].map(([m, label]) => ({ label, type: 'radio', checked: mode === m, click: pilih('mode', m) })),
      { type: 'separator' },
      { label: 'Pulau di atas aplikasi lain', type: 'checkbox', checked: pulau, click: (item) => this.saatPilih('setelan', { barKecil: item.checked }) },
      { label: 'Jalan otomatis saat Windows menyala', type: 'checkbox', checked: otomatis, click: (item) => this.saatPilih('otomatis', item.checked) },
      { label: 'Pengaturan', click: pilih('pengaturan') },
      { type: 'separator' },
      { label: 'Keluar', click: pilih('keluar') }
    ]));
  }

  /** Ikonnya menjadi cover lagu yang sedang diputar. null = kembali ke ikon biasa. */
  pasangSampul(berkas, warna) {
    clearInterval(this.detak);
    const sampul = berkas ? nativeImage.createFromPath(berkas) : null;
    this.bingkai = sampul && !sampul.isEmpty() ? TINGKAT.map((t) => gambarIkon(sampul, warna, t)) : null;
    this.tray.setImage(this.bingkai ? this.bingkai[0] : this.biasa);
  }

  /** Satu ketukan: cincinnya menyala lalu meredup. */
  ketuk() {
    if (!this.bingkai || this.tray.isDestroyed()) return;
    clearInterval(this.detak);
    let n = TINGKAT.length - 1;
    this.tray.setImage(this.bingkai[n]);
    this.detak = setInterval(() => { if (n > 0 && this.bingkai) this.tray.setImage(this.bingkai[--n]); else clearInterval(this.detak); }, 95);
  }

  pesan(judul, isi) { this.tray.displayBalloon({ title: judul, content: isi, iconType: 'info', respectQuietTime: true }); }
  tutup() { clearInterval(this.detak); this.tray.destroy(); }
}
