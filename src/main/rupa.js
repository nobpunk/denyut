// Menghitung rupa tampilan dari cover: warna aksen, dan seberapa gelap latarnya supaya teks selalu terbaca.
import { nativeImage } from 'electron';
import { bacaWarna, gelapLatar, terangkan, timpa, terang, rgbKeHex, KRIM, LATAR } from '../shared/warna.js';
import { KABUT } from '../shared/suasana.js';

const SISI = 64;
const ingatan = new Map();

/** @returns {{ jenis: string, aksen: string, palingTerang: string }|null} */
export function warnaSampul(id, berkas) {
  if (ingatan.has(id)) return ingatan.get(id);
  const gambar = nativeImage.createFromPath(berkas);
  if (gambar.isEmpty()) return null;
  const px = gambar.resize({ width: SISI, height: SISI, quality: 'good' }).toBitmap();
  const hasil = { ...bacaWarna(px, { bgr: true }), palingTerang: bagianTerterang(px) };
  ingatan.set(id, hasil);
  if (ingatan.size > 60) ingatan.delete(ingatan.keys().next().value);
  return hasil;
}

/** Latar memakai cover yang diburamkan, jadi yang dihitung adalah rata-rata tiap petak, bukan titik per titik. */
function bagianTerterang(px, petak = 4) {
  let pilih = LATAR;
  const s = SISI / petak;
  for (let by = 0; by < petak; by++) for (let bx = 0; bx < petak; bx++) {
    let r = 0, g = 0, b = 0;
    for (let y = by * s; y < (by + 1) * s; y++) for (let x = bx * s; x < (bx + 1) * s; x++) { const i = (y * SISI + x) * 4; b += px[i]; g += px[i + 1]; r += px[i + 2]; }
    const warna = rgbKeHex(r / s / s, g / s / s, b / s / s);
    if (terang(warna) > terang(pilih)) pilih = warna;
  }
  return pilih;
}

/** @returns {{ aksen: string, gelap: number }} gelap = tebalnya lapisan gelap di atas latar, 0 sampai 0,92 */
export function hitungRupa(warna, { gelap, suasana, mode }) {
  if (!warna) return { aksen: KRIM, palet: ['#f1dcc0', '#c4cdd6', '#fff0da'], gelap: Math.min(0.92, gelap + (mode === 'kerja' ? 0.12 : 0)) };
  // Seperti prototipe: latar pucat digelapkan 0,14 dan mode Kerja 0,12.
  const mau = gelap + (suasana === KABUT || warna.jenis === 'pucat' ? 0.14 : 0) + (mode === 'kerja' ? 0.12 : 0);
  const jadi = Math.min(0.92, gelapLatar(warna.palingTerang, mau));
  return { aksen: terangkan(warna.aksen, timpa(warna.palingTerang, LATAR, jadi)), palet: warna.palet, gelap: Math.round(jadi * 100) / 100 };
}
