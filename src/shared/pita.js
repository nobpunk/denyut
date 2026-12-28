// Mengubah spektrum suara menjadi 48 pita, 45 Hz sampai sekitar 9,5 kHz, dengan rumus yang sama seperti prototipe.
export const JUMLAH_PITA = 48;

/** Batas bin FFT untuk tiap pita: [awal, akhir) */
export function batasPita(sampleRate, fftSize = 2048) {
  const hz = sampleRate / fftSize;
  return Array.from({ length: JUMLAH_PITA }, (_, i) => {
    const a = Math.floor((45 * Math.pow(210, i / JUMLAH_PITA)) / hz);
    return [a, Math.max(a + 1, Math.floor((45 * Math.pow(210, (i + 1) / JUMLAH_PITA)) / hz))];
  });
}

const per60 = (nilai, dt) => 1 - Math.pow(1 - nilai, dt * 60); // laju per gambar pada 60 fps menjadi laju per detik

const RUANG = 34; // dB untuk bas, menyempit sampai 24 dB di nada tinggi. Bunyi yang lebih pelan dari itu dianggap diam
const TURUN_PUNCAK = 0.9; // dB per detik

/**
 * Meratakan spektrum dan menyesuaikan kerasnya.
 * Musik rilisan jauh lebih padat daripada musik contoh di prototipe, dan volume Spotify bisa saja kecil. Kalau dipetakan apa adanya,
 * semua pita mentok di atas atau diam di bawah. Jadi tiap pita diukur terhadap puncaknya sendiri dalam beberapa detik terakhir.
 * Hasilnya disetel supaya sehidup prototipe: bas bergerak penuh, nada tinggi lebih rendah.
 */
export class PengolahPita {
  constructor(sampleRate, fftSize = 2048) {
    this.batas = batasPita(sampleRate, fftSize);
    this.besar = new Float32Array(fftSize / 2); // besar tiap bin, sudah diratakan
    this.nilai = new Float32Array(JUMLAH_PITA).fill(0.2); // yang dipakai menggambar
    this.mentah = new Float32Array(JUMLAH_PITA); // tanpa diratakan, untuk tempo
    this.puncak = new Float32Array(JUMLAH_PITA).fill(-90); // puncak tiap pita dalam dB, naik cepat turun pelan
    this.puncakUtama = -90;
    this.hening = true;
  }

  /** Dipakai saat jalur suara dibuka ulang, supaya tidak mulai menyesuaikan dari nol lagi. */
  lanjutkan(lama) { if (lama) { this.puncak.set(lama.puncak); this.puncakUtama = lama.puncakUtama; } }

  /** @param {Float32Array} db spektrum dalam dB dari AnalyserNode (smoothing 0) */
  olah(db, dt) {
    const lama = Math.pow(0.55, dt * 60); // sama dengan smoothingTimeConstant 0,55 pada 60 fps
    const n = Math.min(db.length, this.batas[JUMLAH_PITA - 1][1]);
    let atas = -160;
    for (let k = 0; k < n; k++) {
      this.besar[k] = this.besar[k] * lama + (db[k] > -160 ? Math.pow(10, db[k] / 20) : 0) * (1 - lama);
      if (k > 0 && db[k] > atas) atas = db[k];
    }
    this.hening = atas < -88;
    const kejar = per60(0.14, dt), luruh = TURUN_PUNCAK * dt;
    if (!this.hening) this.puncakUtama = atas > this.puncakUtama ? this.puncakUtama + (atas - this.puncakUtama) * kejar : this.puncakUtama - luruh;

    const naik = per60(0.55, dt), turun = per60(0.16, dt);
    for (let i = 0; i < JUMLAH_PITA; i++) {
      const [a, b] = this.batas[i];
      let v = 0, m = -160;
      for (let k = a; k < b && k < n; k++) {
        if (this.besar[k] > v) v = this.besar[k];
        if (db[k] > m) m = db[k];
      }
      this.mentah[i] = this.hening ? 0 : Math.max(0, Math.min(1.2, 1 + (m - this.puncakUtama) / 70));

      const kini = v > 0 ? 20 * Math.log10(v) : -160, u = i / (JUMLAH_PITA - 1);
      if (!this.hening) this.puncak[i] = kini > this.puncak[i] ? this.puncak[i] + (kini - this.puncak[i]) * kejar : this.puncak[i] - luruh;
      // Lagu tanpa bas tidak boleh membuat desis di pita bas terlihat besar. Pita yang jauh lebih pelan dari wajarnya tetap rendah.
      const acuan = Math.max(this.puncak[i], this.puncakUtama - 30 * u - 20, -84);
      const satu = this.hening ? 0 : Math.max(0, Math.min(1.08, 1 - (acuan - kini) / (RUANG - 10 * u)));
      const tuju = Math.pow(satu, 1.6 + 0.5 * u) * (1 - 0.56 * u);
      this.nilai[i] += (tuju - this.nilai[i]) * (tuju > this.nilai[i] ? naik : turun);
    }
  }

  /** Kerasnya bas 0 sampai 1, dipakai untuk laju lampu di Jalan Malam. */
  bas() { return Math.min(1, (this.nilai[0] + this.nilai[2] + this.nilai[4] + this.nilai[6]) / 4); }
}

/** Nilai pita di posisi u (0 = bas, 1 = nada tinggi), dihaluskan di antara dua pita. */
export function ambilPita(sm, u) {
  const x = Math.max(0, Math.min(46.99, u * 47)), i = Math.floor(x), f = x - i;
  return sm[i] * (1 - f) + sm[i + 1] * f;
}

/** Bentuk tenang saat tidak ada suara: gelombang kecil yang diam. */
export function pitaTenang(i, waktu = 0) {
  return 0.24 + 0.14 * Math.sin(i * 0.55 + waktu * 0.5) + 0.06 * Math.sin(i * 1.9);
}
