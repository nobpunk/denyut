// Sepuluh suasana. Nomornya sama dengan fungsi s0 sampai s8 dan gerak kata w0 sampai w8. Tujuh yang pertama dari prototipe.
// Cover Hidup membuat wallpaper bergerak dari cover lagunya sendiri, jadi cocok untuk lagu apa pun.
// Video memakai berkas video milik pengguna, dan hanya ada untuk lagu yang sudah diberi video.
// tebal, lebar, rapat = gaya huruf lirik untuk suasana itu.
export const SUASANA = [
  { nama: 'Tanah Merah', tebal: 700, lebar: 78, rapat: '0' },
  { nama: 'Kabut', tebal: 380, lebar: 96, rapat: '-0.01em' },
  { nama: 'Bara', tebal: 860, lebar: 72, rapat: '-0.01em' },
  { nama: 'Jalan Malam', tebal: 800, lebar: 92, rapat: '-0.02em' },
  { nama: 'Air Pasang', tebal: 600, lebar: 84, rapat: '0' },
  { nama: 'Gerhana', tebal: 820, lebar: 66, rapat: '0.005em' },
  { nama: 'Ombak', tebal: 640, lebar: 112, rapat: '-0.03em' },
  { nama: 'Cover Hidup', tebal: 780, lebar: 98, rapat: '-0.025em' },
  { nama: 'Video', tebal: 760, lebar: 90, rapat: '-0.015em' },
  { nama: 'Kota Malam', tebal: 800, lebar: 98, rapat: '-0.015em' }
];
export const [TANAH_MERAH, KABUT, BARA, JALAN_MALAM, AIR_PASANG, GERHANA, OMBAK, COVER_HIDUP, VIDEO, KOTA] = SUASANA.keys();

// Diperiksa berurutan, yang pertama cocok dipakai. Sebelum tempo terbaca (bpm 0) syarat temponya diabaikan.
const ATURAN = [
  { suasana: GERHANA, warna: ['gelap', 'hitam-putih'] },
  { suasana: KABUT, warna: ['pucat'], tempo: (b) => b < 90 },
  { suasana: BARA, warna: ['merah', 'oranye'], tempo: (b) => b >= 120 },
  { suasana: TANAH_MERAH, warna: ['merah', 'cokelat'] },
  { suasana: AIR_PASANG, warna: ['kuning'] },
  { suasana: JALAN_MALAM, warna: ['biru-gelap'], tempo: (b) => b >= 100 },
  { suasana: OMBAK, warna: ['laut', 'biru-gelap'] }
];

/** @param {string} jenis hasil bacaWarna().jenis. @param {number} bpm 0 kalau belum terbaca */
export function pilihSuasana(jenis, bpm = 0) {
  const cocok = ATURAN.find((a) => a.warna.includes(jenis) && (!a.tempo || !bpm || a.tempo(bpm)));
  return cocok ? cocok.suasana : COVER_HIDUP;
}

/** Memilih suasana satu lagu. Setelah tempo terbaca, suasana otomatis boleh berganti paling banyak sekali. */
export class PemilihSuasana {
  /** @param {string|null} jenis null kalau covernya belum datang. @param {number} bpm tempo dari pemutaran sebelumnya, 0 kalau belum pernah */
  mulai(jenis = null, bpm = 0) {
    this.jenis = jenis;
    this.bpm = bpm;
    this.selesai = jenis !== null && bpm > 0;
    return (this.otomatis = pilihSuasana(jenis, bpm));
  }

  /** Cover kadang datang sesaat setelah judul. */
  warnaBaru(jenis) {
    if (this.selesai || jenis === this.jenis) return this.otomatis;
    this.jenis = jenis;
    this.selesai = this.bpm > 0;
    return (this.otomatis = pilihSuasana(jenis, this.bpm));
  }

  tempoTerbaca(bpm) {
    if (this.bpm || !bpm) return this.otomatis;
    this.bpm = bpm;
    if (this.jenis === null) return this.otomatis;
    this.selesai = true;
    return (this.otomatis = pilihSuasana(this.jenis, bpm));
  }
}
