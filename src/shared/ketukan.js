// Deteksi ketukan, mengikuti prototipe: energi linear di sekitar 45 sampai 100 Hz.
// Ketukan terjadi saat kenaikan energinya melewati 70 persen puncak terakhir, jeda minimal 200 ms.

export const JEDA_MINIMAL = 0.2; // detik

export class PendeteksiKetukan {
  constructor(sampleRate, fftSize = 2048) {
    const hz = sampleRate / fftSize;
    this.dari = Math.max(1, Math.round(45 / hz));
    this.sampai = Math.max(this.dari, Math.round(100 / hz));
    this.kosongkan();
  }

  kosongkan() {
    this.rata = 0; // energi rata-rata bergerak
    this.puncak = 0; // puncak kenaikan energi, meluruh pelan
    this.acuan = 0; // energi terkeras belakangan ini, batas bawah supaya derau tidak dihitung
    this.terakhir = -Infinity;
    this.kenaikan = 0;
  }

  /**
   * @param {Float32Array} db spektrum dalam dB
   * @param {number} t waktu dalam detik
   * @returns {number} 0 kalau tidak ada ketukan, atau kuatnya ketukan 0 sampai 1
   */
  olah(db, t, dt) {
    let energi = 0;
    for (let k = this.dari; k <= this.sampai; k++) energi += db[k] > -160 ? Math.pow(10, (db[k] + 60) / 20) : 0;
    const naik = this.kenaikan = energi - this.rata;
    this.rata += naik * (1 - Math.pow(0.7, dt * 60));
    this.puncak = Math.max(this.puncak * Math.pow(0.997, dt * 60), naik);
    this.acuan = Math.max(this.acuan * Math.pow(0.9985, dt * 60), energi);

    if (t - this.terakhir < JEDA_MINIMAL || naik < 0.02 || naik < this.acuan * 0.06 || naik < this.puncak * 0.7) return 0;
    this.terakhir = t;
    return Math.min(1, naik / (this.puncak || 1));
  }
}
