// Pegas: nilai yang ditarik ke tujuannya seperti benda di ujung pegas. Kalau tujuannya berubah di tengah jalan, kecepatannya ikut
// terbawa, jadi geraknya tetap mengalir dan tidak patah seperti transisi biasa.
const LANGKAH = 0.005; // detik. Dihitung sepotong-sepotong supaya tetap stabil walau satu gambar terlambat

export class Pegas {
  /** @param {number} nilai @param {{ kaku?: number, redam?: number, halus?: number }} sifat redam 1 = tanpa memantul, lebih kecil = memantul sedikit */
  constructor(nilai = 0, { kaku = 300, redam = 0.78, halus = 0.05 } = {}) {
    this.x = this.tuju = nilai;
    this.v = 0;
    this.kaku = kaku;
    this.gesek = 2 * redam * Math.sqrt(kaku);
    this.halus = halus; // sedekat ini dianggap sudah sampai
  }

  get diam() { return this.v === 0 && this.x === this.tuju; }

  langsung(nilai) { this.x = this.tuju = nilai; this.v = 0; }

  /** Maju satu gambar. Mengembalikan true selama masih bergerak. */
  langkah(dt) {
    if (this.diam) return false;
    const n = Math.max(1, Math.ceil(dt / LANGKAH)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.tuju - this.x) * this.kaku - this.v * this.gesek) * h; this.x += this.v * h; }
    if (Math.abs(this.tuju - this.x) < this.halus && Math.abs(this.v) < this.halus * 12) { this.x = this.tuju; this.v = 0; }
    return true;
  }
}

/** Sekumpulan pegas yang bergerak bersama, misalnya letak dan ukuran satu bentuk. */
export class Pegaspegas {
  constructor(awal, sifat = {}) { this.isi = Object.fromEntries(Object.entries(awal).map(([n, v]) => [n, new Pegas(v, { ...sifat, ...(sifat[n] || {}) })])); }
  menuju(t) { for (const n in t) if (this.isi[n]) this.isi[n].tuju = t[n]; }
  langsung(t = {}) { for (const n in this.isi) this.isi[n].langsung(t[n] ?? this.isi[n].tuju); }
  langkah(dt) { let gerak = false; for (const n in this.isi) gerak = this.isi[n].langkah(dt) || gerak; return gerak; }
  get diam() { return Object.values(this.isi).every((p) => p.diam); }
  /** Nilai sekarang. */
  get kini() { const h = {}; for (const n in this.isi) h[n] = this.isi[n].x; return h; }
}
