// Windows hanya memberi posisi lagu sekitar tiap 4,5 detik. Di antaranya posisi dihitung sendiri.
// Selisih kecil dibetulkan pelan-pelan supaya lirik tidak melompat, selisih besar (lagu digeser) langsung diikuti.

const LOMPAT = 0.75; // detik. Lebih dari ini dianggap digeser, bukan meleset.
const LUNTUR = 1.5; // detik. Harus lebih besar dari LOMPAT supaya waktu tidak pernah berjalan mundur.

export class JamLagu {
  constructor(sekarang = () => Date.now()) {
    this.sekarang = sekarang;
    this.kosongkan();
  }

  kosongkan() {
    this.posisi = 0;
    this.durasi = 0;
    this.diperbarui = 0;
    this.jalan = false;
    this.mulaiJalan = 0;
    this.sisa = 0;
    this.sisaSejak = 0;
  }

  /** Posisi menurut laporan terakhir Windows, tanpa pembetulan pelan. */
  mentah(t = this.sekarang()) {
    let p = this.posisi;
    // Saat lagu dilanjutkan, laporan posisi terakhir bisa dibuat ketika masih dijeda. Yang dihitung hanya waktu setelah jalan.
    if (this.jalan) p += Math.max(0, t - Math.max(this.diperbarui, this.mulaiJalan)) / 1000;
    return this.durasi > 0 ? Math.min(this.durasi, Math.max(0, p)) : Math.max(0, p);
  }

  /** Posisi lagu sekarang dalam detik. */
  detik(t = this.sekarang()) {
    const p = this.mentah(t) + (this.sisa ? this.sisa * Math.exp(-(t - this.sisaSejak) / 1000 / LUNTUR) : 0);
    return this.durasi > 0 ? Math.min(this.durasi, Math.max(0, p)) : Math.max(0, p);
  }

  /** Laporan baru dari Windows: posisi dan durasi dalam detik, waktu dalam milidetik sejak 1970. */
  terima({ position, duration, updatedAt }, langsung = false) {
    const t = this.sekarang();
    const lama = this.detik(t);
    this.posisi = position;
    this.durasi = duration || 0;
    this.diperbarui = Math.min(updatedAt || t, t);
    this.#sambung(lama, t, langsung);
  }

  /**
   * Lagu mulai jalan atau dijeda.
   * @param {number} [sejak] kapan mulai jalan. 0 = sudah jalan sebelum aplikasi dibuka, jadi laporan posisi terakhir dipercaya sepenuhnya
   */
  ubahJalan(jalan, sejak = this.sekarang()) {
    if (jalan === this.jalan) return;
    const t = this.sekarang();
    const lama = this.detik(t);
    if (!jalan) { this.posisi = this.mentah(t); this.diperbarui = t; }
    this.jalan = jalan;
    if (jalan) this.mulaiJalan = sejak;
    this.#sambung(lama, t, !jalan);
  }

  #sambung(lama, t, langsung) {
    const beda = lama - this.mentah(t);
    const kecil = !langsung && this.jalan && Math.abs(beda) <= LOMPAT;
    this.sisa = kecil ? beda : 0;
    this.sisaSejak = t;
  }
}
