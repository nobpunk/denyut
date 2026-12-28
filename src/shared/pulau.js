// Pulau: kapsul hitam di tengah atas yang berubah bentuk mengikuti apa yang sedang terjadi. Di sini hanya aturannya, tanpa tampilan.
// Semua ukuran dalam satuan rancangan, lalu dikali skalaPulau.

/**
 * Bentuk mana yang dipakai sekarang.
 *   penuh  : disentuh mouse atau dipilih dengan Tab, semua tombol pemutar kelihatan
 *   pesan  : ada pemberitahuan
 *   lagu   : judul dan artis, sebentar saat lagu berganti
 *   lirik  : satu baris lirik yang sedang dinyanyikan
 *   kecil  : cover dan gelombang suara
 *   titik  : hanya cover, kalau sudah lama dijeda
 *   hilang : tidak ada lagu dan tidak ada pesan
 * @param {{ melayang: boolean, disentuh: boolean, adaLagu: boolean, pesan: string, baruGanti: boolean, main: boolean, lamaJeda: boolean, mode: string, lirik: string }} s
 */
export function keadaanPulau(s) {
  if (!s.adaLagu) return s.pesan ? 'pesan' : 'hilang';
  if (s.disentuh) return 'penuh';
  if (s.pesan) return 'pesan';
  if (s.baruGanti) return 'lagu';
  if (s.melayang) return s.main ? (s.lirik ? 'lirik' : 'kecil') : s.lamaJeda ? 'titik' : 'kecil';
  // Di desktop pulau melengkapi yang belum kelihatan di tengah layar: mode Cover diberi lirik, mode lain diberi judul.
  if (s.mode !== 'cover') return 'lagu';
  return s.main && s.lirik ? 'lirik' : 'kecil';
}

export const PENUH = { w: 404, h: 196 };
const jepit = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Ukuran pulau dan letak isinya. c = cover (x, y, sisi, jari), g = gelombang (jarak dari kanan, tengah dari atas).
 * @param {string} nama @param {{ lebar?: number, tinggi?: number, maks?: number }} teks ukuran tulisan di dalamnya, dan lebar pulau paling besar
 */
export function ukuranPulau(nama, { lebar = 0, tinggi = 20, maks = 600 } = {}) {
  switch (nama) {
    case 'penuh': return { ...PENUH, r: 44, cx: 18, cy: 18, cs: 92, cr: 26, gx: 22, gy: 37 };
    case 'pesan': { const h = Math.max(44, tinggi + 24); return { w: jepit(lebar + 48, 180, Math.min(maks, 460)), h, r: Math.min(h / 2, 28), cx: 10, cy: h / 2 - 12, cs: 24, cr: 8, gx: 16, gy: h / 2 }; }
    case 'lagu': return { w: jepit(lebar + 126, 190, 400), h: 56, r: 28, cx: 8, cy: 8, cs: 40, cr: 13, gx: 20, gy: 28 };
    case 'lirik': return { w: jepit(lebar + 92, 150, maks), h: 40, r: 20, cx: 7, cy: 7, cs: 26, cr: 9, gx: 15, gy: 20 };
    case 'titik': return { w: 38, h: 34, r: 17, cx: 8, cy: 6, cs: 22, cr: 8, gx: 6, gy: 17 };
    case 'hilang': return { w: 34, h: 34, r: 17, cx: 6, cy: 6, cs: 22, cr: 8, gx: 6, gy: 17 };
    default: return { w: 104, h: 36, r: 18, cx: 6, cy: 6, cs: 24, cr: 9, gx: 14, gy: 18 };
  }
}

/** Pulau dibuat lebih kecil daripada tampilan desktop, karena ia juga melayang di atas pekerjaan pengguna. @param {number} k skala layar dari fit() */
export const skalaPulau = (k) => Math.round(jepit(k * 0.8, 1, 1.9) * 100) / 100;

/** Jarak pulau dari tepi layar. Sama di desktop dan saat melayang, jadi keduanya bertumpuk tepat. */
export const TEPI = 10;
const SAMPING = 56, BAYANG = 58; // ruang kosong untuk bayangan dan tetesan volume
/** Ruang untuk pulau di desktop: cukup untuk baris lirik terpanjang beserta bayangannya. */
export const RUANG = { w: 600 + SAMPING * 2, h: PENUH.h + TEPI + BAYANG };
export const MAKS_MELAYANG = PENUH.w + 16; // lirik dan pesan yang lebih panjang dipotong supaya tetesan volumenya tetap muat di jendela
/** Skala pulau yang melayang dibaca kembali dari lebar jendelanya, jadi selalu cocok dengan hitungan proses utama. */
export const skalaJendela = (lebar) => lebar / (PENUH.w + SAMPING * 2);

/**
 * Letak jendela transparan tempat pulau melayang. Ukurannya cukup untuk bentuk penuh, dan bagian kosongnya tembus klik.
 * @param {{x,y,width,height}} area area kerja monitor @param {number} s skalaPulau @param {{ letak: string, x: number }} setelan x = 0 sampai 1, letak mendatar
 */
export function kotakPulau(area, s, { letak = 'atas', x = 0.5 } = {}) {
  const width = Math.min(area.width, Math.round((PENUH.w + SAMPING * 2) * s)), height = Math.min(area.height, Math.round((PENUH.h + TEPI + BAYANG) * s));
  return { x: Math.round(area.x + jepit(area.width * x - width / 2, 0, area.width - width)), y: letak === 'bawah' ? area.y + area.height - height : area.y, width, height };
}

/** Kebalikannya: letak mendatar 0 sampai 1 dari titik tengah pulau yang sedang digeser. Di dekat tengah layar ia menempel ke tengah. */
export function letakPulau(area, lebarJendela, tengah) {
  const setengah = lebarJendela / 2 / area.width, x = jepit((tengah - area.x) / area.width, Math.min(0.5, setengah), Math.max(0.5, 1 - setengah));
  return Math.abs(x - 0.5) * area.width < 26 ? 0.5 : Math.round(x * 10000) / 10000;
}
