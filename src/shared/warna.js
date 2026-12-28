// Membaca warna cover: warna aksen untuk seluruh tampilan, dan jenis warna dominan untuk memilih suasana.
// Hitungannya di OKLCH, ruang warna yang terangnya sesuai dengan yang dilihat mata.

export const KRIM = '#f1dcc0'; // aksen untuk cover hitam putih
export const TEKS = '#f3e9dc';
export const LATAR = '#0b0a09';
export const TINTA = '#17120e'; // ikon di atas tombol berwarna aksen

const keLinear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const keSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const jepit = (v, a, b) => Math.max(a, Math.min(b, v));

export function hexKeRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbKeHex = (r, g, b) => '#' + [r, g, b].map((v) => jepit(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

export function rgbKeOklch(r, g, b) {
  const R = keLinear(r / 255), G = keLinear(g / 255), B = keLinear(b / 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, Bb), h: (Math.atan2(Bb, A) * 180 / Math.PI + 360) % 360 };
}

function oklchKeLinear({ L, C, h }) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ];
}

/** OKLCH ke hex. Kalau warnanya di luar jangkauan layar, kejenuhannya dikurangi, bukan dipotong. */
export function oklchKeHex(warna) {
  let { L, C, h } = warna;
  for (let i = 0; i < 24; i++) {
    const rgb = oklchKeLinear({ L, C, h });
    if (rgb.every((v) => v > -0.0005 && v < 1.0005)) return rgbKeHex(...rgb.map((v) => keSrgb(jepit(v, 0, 1)) * 255));
    C *= 0.92;
  }
  const v = keSrgb(jepit(L * L * L, 0, 1)) * 255;
  return rgbKeHex(v, v, v);
}

export function terang(hex) {
  const [r, g, b] = hexKeRgb(hex);
  return 0.2126 * keLinear(r / 255) + 0.7152 * keLinear(g / 255) + 0.0722 * keLinear(b / 255);
}

/** Kontras menurut WCAG, 1 sampai 21. */
export function kontras(a, b) {
  const x = terang(a), y = terang(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Warna b ditimpa di atas a sebesar alfa. */
export function timpa(a, b, alfa) {
  const p = hexKeRgb(a), q = hexKeRgb(b);
  return rgbKeHex(...p.map((v, i) => v * (1 - alfa) + q[i] * alfa));
}

const bedaRona = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/**
 * @param {Uint8Array|Uint8ClampedArray} px piksel, 4 byte per titik
 * @param {{bgr?: boolean}} [pilihan] bgr: true untuk hasil nativeImage.toBitmap() di Windows
 */
export function bacaWarna(px, { bgr = false } = {}) {
  const titik = [];
  let jumlahL = 0, jumlahC = 0, jumlahR = 0, jumlahG = 0, jumlahB = 0, berona = 0, berwarna = 0, gelap = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const r = px[bgr ? i + 2 : i], g = px[i + 1], b = px[bgr ? i : i + 2];
    const w = rgbKeOklch(r, g, b);
    titik.push(w);
    jumlahL += w.L; jumlahC += w.C; jumlahR += r; jumlahG += g; jumlahB += b;
    if (w.C > 0.015 && w.L > 0.12) berona++; // ada ronanya walau tipis
    if (w.C > 0.045 && w.L > 0.24) berwarna++; // jelas berwarna
    if (w.L < 0.35) gelap++;
  }
  const n = titik.length;
  if (!n) return { jenis: 'gelap', palet: PALET_KRIM, aksen: KRIM, dominan: { L: 0, C: 0, h: 0 }, rata: LATAR, L: 0, C: 0, berwarna: 0, porsi: 0 };

  const urutL = Float64Array.from(titik, (w) => w.L).sort();
  const ukur = { L: jumlahL / n, tengahL: urutL[n >> 1], C: jumlahC / n, berona: berona / n, berwarna: berwarna / n, gelap: gelap / n };
  const utama = kelompokRona(titik, (w) => (w.C > 0.015 && w.L > 0.12 && w.L < 0.985 ? Math.pow(Math.min(w.C, 0.1), 0.7) : 0)); // paling luas
  const menonjol = kelompokRona(titik, (w) => (w.C > 0.025 ? Math.pow(w.C, 1.2) * Math.pow(jepit((w.L - 0.22) / 0.5, 0, 1), 1.8) * jepit((1 - w.L) / 0.06, 0, 1) : 0)); // paling menyala

  return {
    palet: susunPalet(titik, ukur.berwarna),
    jenis: jenisWarna({ ...ukur, utama: utama.cerah }),
    aksen: warnaAksen(ukur.berwarna, menonjol.cerah),
    dominan: { L: utama.cerah.L, C: utama.cerah.C, h: utama.cerah.h },
    rata: rgbKeHex(jumlahR / n, jumlahG / n, jumlahB / n), ...ukur, porsi: utama.porsi
  };
}

/**
 * Mencari rona (selebar 50 derajat) dengan bobot terbesar.
 * cerah = rata-rata separuh yang paling hidup warnanya. Bayangan di foto membuat rata-rata biasa terlihat lebih kusam
 * daripada yang ditangkap mata, misalnya jingga terbaca cokelat.
 */
function kelompokRona(titik, bobot) {
  const kotak = new Float64Array(72);
  for (const w of titik) { const b = bobot(w); if (b > 0) kotak[Math.floor(w.h / 5) % 72] += b; }
  let di = 0, maks = -1;
  for (let i = 0; i < 72; i++) {
    let s = 0;
    for (let d = -5; d <= 5; d++) s += kotak[(i + d + 72) % 72] * (1 - Math.abs(d) / 7);
    if (s > maks) { maks = s; di = i; }
  }
  const pusat = di * 5 + 2.5;
  const isi = titik.filter((w) => bedaRona(w.h, pusat) <= 25 && bobot(w) > 0);
  if (!isi.length) { const kosong = { L: 0, C: 0, h: 0 }; return { ...kosong, porsi: 0, cerah: kosong }; }
  const hidup = (w) => w.C * (0.35 + Math.min(w.L, 0.75));
  const separuh = [...isi].sort((x, y) => hidup(y) - hidup(x)).slice(0, Math.max(1, isi.length >> 1));
  return { ...rataWarna(isi, bobot), porsi: isi.length / titik.length, cerah: rataWarna(separuh, bobot) };
}

function rataWarna(isi, bobot) {
  let L = 0, C = 0, x = 0, y = 0, jumlah = 0;
  for (const w of isi) {
    const b = bobot(w);
    L += w.L * b; C += w.C * b; jumlah += b;
    x += Math.cos(w.h * Math.PI / 180) * b; y += Math.sin(w.h * Math.PI / 180) * b;
  }
  return { L: L / jumlah, C: C / jumlah, h: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360 };
}

const PALET_KRIM = ['#f1dcc0', '#c4cdd6', '#fff0da'];

/** Tiga warna cahaya dari cover: rona yang paling menonjol, lalu dua rona lain yang jaraknya cukup jauh. */
function susunPalet(titik, porsiWarna) {
  const bobot = (w) => (w.C > 0.035 && w.L > 0.16 ? Math.pow(w.C, 1.15) * jepit((w.L - 0.12) / 0.4, 0, 1) * jepit((1 - w.L) / 0.05, 0, 1) : 0);
  if (porsiWarna < 0.02) return PALET_KRIM;
  const rona = [];
  let sisa = titik, pertama = 0;
  while (rona.length < 3) {
    const k = kelompokRona(sisa, bobot);
    const berat = k.porsi * sisa.length * k.cerah.C;
    if (!k.porsi || (pertama && berat < pertama * 0.07)) break;
    pertama ||= berat;
    rona.push(k.cerah);
    sisa = sisa.filter((w) => bedaRona(w.h, k.cerah.h) > 38);
    if (sisa.length < titik.length * 0.01) break;
  }
  if (!rona.length) return PALET_KRIM;
  // Cover satu warna tetap diberi rona tetangga, supaya cahayanya tidak rata.
  while (rona.length < 3) { const a = rona[0], arah = rona.length === 1 ? 26 : -24; rona.push({ L: jepit(a.L + (rona.length === 1 ? 0.12 : -0.04), 0, 1), C: a.C * 0.9, h: (a.h + arah + 360) % 360 }); }
  return rona.map((w) => { const dingin = w.h > 200 && w.h < 335; return oklchKeHex({ L: jepit(0.58 + w.L * 0.3, 0.7, 0.84), C: jepit(w.C * 1.25, 0.08, dingin ? 0.15 : 0.18), h: w.h }); });
}

/** Lingkaran warna yang berputar di keliling layar: warna antara dihitung di OKLab supaya tidak keruh. */
export function lingkaranWarna(palet, banyak) {
  const lab = palet.map((h) => { const w = rgbKeOklch(...hexKeRgb(h)), r = w.h * Math.PI / 180; return [w.L, w.C * Math.cos(r), w.C * Math.sin(r)]; });
  return Array.from({ length: banyak }, (_, i) => {
    const x = (i / banyak) * lab.length, a = lab[Math.floor(x) % lab.length], b = lab[(Math.floor(x) + 1) % lab.length], f = x % 1, s = f * f * (3 - 2 * f);
    const [L, A, B] = a.map((v, j) => v + (b[j] - v) * s);
    return oklchKeHex({ L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 });
  });
}

/** Nama warna dominan, sesuai istilah di tabel suasana. */
export function jenisWarna({ L, tengahL, C, berona, berwarna, gelap, utama }) {
  if (tengahL < 0.2 && L < 0.27 && berwarna < 0.14) return 'gelap'; // hampir hitam
  if (berona < 0.5 && berwarna < 0.1) return L > 0.62 && gelap < 0.12 ? 'pucat' : 'hitam-putih';
  if (L > 0.48 && C < 0.045 && berwarna < 0.3) return 'pucat';
  return namaRona(utama);
}

export function namaRona({ L, C, h }) {
  if (h >= 345 || h <= 42) {
    if (L >= 0.74 || ((h >= 345 || h < 12) && L > 0.6)) return 'lain'; // merah muda
    if (h > 25 && h <= 42 && L < 0.5 && C < 0.09) return 'cokelat';
    return h >= 345 && C < 0.09 ? 'lain' : 'merah';
  }
  if (h <= 62) return (L < 0.52 && C < 0.115) || C < 0.07 ? 'cokelat' : 'oranye';
  if (h <= 112) {
    if (L >= 0.52) return h <= 74 && C >= 0.14 ? 'oranye' : 'kuning';
    return h <= 88 ? 'cokelat' : 'lain';
  }
  if (h >= 225 && h <= 292 && L < 0.5) return 'biru-gelap';
  return h > 135 && h < 235 ? 'laut' : 'lain'; // hijau laut sampai biru muda
}

/** Aksen mengambil rona paling mencolok di cover, lalu dibuat terang dan tidak terlalu jenuh (tanpa warna neon). */
function warnaAksen(porsiWarna, w) {
  if (porsiWarna < 0.004 && w.C < 0.05) return w.C < 0.02 ? KRIM : oklchKeHex({ L: 0.86, C: Math.max(0.018, w.C), h: w.h });
  // Biru dan ungu terlihat lebih menyala pada kejenuhan yang sama, jadi batasnya lebih rendah.
  const dingin = w.h > 200 && w.h < 335;
  const L = jepit(0.62 + w.L * 0.28, 0.78, 0.87);
  return oklchKeHex({ L, C: jepit(w.C * 1.05, 0.055, dingin ? 0.105 : 0.135), h: hangatkan(w.h, (L - 0.45) / 0.55) });
}

/**
 * Merah yang hanya diterangkan berubah menjadi merah muda. Api dan matahari tidak begitu: makin terang makin ke emas.
 * Rona merah dan jingga digeser ke arah emas sesuai terangnya, seperti aksen di prototipe.
 */
function hangatkan(h, terangnya) {
  const r = h > 352 ? h - 360 : h;
  if (r > 72) return h;
  return (r + (74 - r) * 0.72 * jepit(terangnya, 0, 1) + 360) % 360;
}

/** Menerangkan warna sampai kontrasnya cukup di atas latar. */
export function terangkan(hex, latar, minimal = 4.5) {
  if (kontras(hex, latar) >= minimal) return hex;
  const w = rgbKeOklch(...hexKeRgb(hex));
  for (let L = w.L; L <= 0.985; L += 0.01) {
    const coba = oklchKeHex({ L, C: w.C * Math.min(1, (1 - L) / (1 - w.L + 0.001) + 0.35), h: hangatkan(w.h, (L - w.L) / (1 - w.L + 0.001)) });
    if (kontras(coba, latar) >= minimal) return coba;
  }
  return '#ffffff';
}

/**
 * Seberapa gelap latar harus dibuat supaya teks tetap terbaca.
 * @param {string} warnaLatar warna paling terang yang ada di belakang teks
 * @param {number} mau tingkat gelap yang diinginkan pengguna, 0 sampai 1
 */
export function gelapLatar(warnaLatar, mau, minimal = 4.5) {
  let g = mau;
  while (g < 0.92 && kontras(TEKS, timpa(warnaLatar, LATAR, g)) < minimal) g += 0.02;
  return Math.min(0.92, g);
}
