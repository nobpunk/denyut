// Panel kaca yang mengalir keluar dari tombolnya di dok, dan mengalir kembali ke sana saat disembunyikan.
// Di sini hanya bentuk kacanya. Tulisan di dalamnya menajam dan mengabur lewat kelas .tutup di utama.css.
import { Pegaspegas } from '../shared/pegas.js';

export class Panel {
  /** @param {HTMLElement} el @param {HTMLElement} tombol tombol di dok @param {-1 | 1} arah sisi layar tempat panel menepi */
  constructor(el, tombol, arah) {
    Object.assign(this, { el, tombol, arah });
    this.buka = false; // dipilih pengguna
    this.tampak = false; // terbuka, dan antarmuka sedang tidak menepi
    this.skala = 1;
    this.pegas = new Pegaspegas({ x: 0, y: 0, w: 0, h: 0, r: 0, ada: 0, tepi: 0 }, { kaku: 210, redam: 0.8, ada: { kaku: 340, redam: 1, halus: 0.004 }, tepi: { kaku: 200, redam: 0.9 } });
    // Daftarnya bisa bertambah tinggi. Kacanya ikut memuai pelan.
    new ResizeObserver(() => { if (this.buka) { this.#kePanel(); this.saatUkur?.(); } }).observe(el);
  }

  #kePanel() { const b = this.el.getBoundingClientRect(); if (b.width) this.pegas.menuju({ x: b.left, y: b.top, w: b.width, h: b.height, r: 28 * this.skala }); return b.width > 0; }
  /** Titik kecil di tengah tombolnya. Sekecil ini ia sudah sepenuhnya larut di dalam dok. */
  get #titik() { const b = this.tombol.getBoundingClientRect(), n = 8 * this.skala; return b.width ? { x: b.left + b.width / 2 - n / 2, y: b.top + b.height / 2 - n / 2, w: n, h: n, r: n / 2 } : null; }

  atur({ buka, sepi, skala, langsung = false }) {
    this.skala = skala;
    const p = this.pegas, mulai = buka && !this.buka, tampak = buka && !sepi;
    if (mulai) { const t = this.#titik; if (t && p.isi.ada.x < 0.01) { for (const n in t) p.isi[n].langsung(t[n]); p.isi.tepi.langsung(0); p.isi.ada.x = sepi ? 0 : 1; } }
    this.buka = buka; this.tampak = tampak;
    this.el.classList.toggle('tutup', !tampak);
    if (buka) { this.#kePanel(); p.menuju({ ada: tampak ? 1 : 0, tepi: tampak ? 0 : 1 }); }
    else { const t = this.#titik; if (t && p.isi.ada.x > 0.5) p.menuju({ ...t, ada: 1 }); else p.menuju({ ada: 0 }); }
    if (langsung) {
      // Gerak minim tidak melewati bingkai akhir animasi yang biasanya menghapus tetesan.
      if (!tampak) p.menuju({ ada: 0 });
      p.langsung();
    }
  }

  langkah(dt) {
    const p = this.pegas, gerak = p.langkah(dt);
    if (!this.buka && p.isi.ada.x > 0 && p.isi.w.x < 26 * this.skala) p.isi.ada.langsung(0); // sudah larut di dok
    return gerak;
  }

  get bentuk() {
    const { x, y, w, h, r: sudut, ada, tepi } = this.pegas.kini;
    // Selagi kecil ia bulat seperti tetesan, lalu sudutnya mengikuti bentuk panel.
    const kecil = Math.max(0, 1 - w / (this.pegas.isi.w.tuju > 40 * this.skala ? this.pegas.isi.w.tuju : 272 * this.skala)), r = sudut + (Math.min(w, h) / 2 - sudut) * Math.min(1, kecil * 1.7);
    return ada > 0.004 ? { x: x + tepi * this.arah * 30 * this.skala, y, w, h, r, tampak: ada, pekat: 0.46 } : null;
  }
}
