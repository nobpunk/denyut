import { timpa } from './warna.js';

export const BAGIAN = {
  jam: 'Jam', tanggal: 'Hari dan tanggal', teks: 'Judul dan artis',
  lirik: 'Lirik', aksen: 'Aksen aktif', tepi: 'Cahaya tepi'
};

export function kodeHex(nilai) {
  if (typeof nilai !== 'string') return null;
  const m = /^#?([a-f0-9]{3}|[a-f0-9]{6})$/i.exec(nilai.trim());
  if (!m) return null;
  const hex = m[1].toLowerCase();
  return '#' + (hex.length === 3 ? hex.replace(/./g, '$&$&') : hex);
}

export function rapikanWarna(input) {
  return Object.fromEntries(Object.keys(BAGIAN).map(id => [id, kodeHex(input?.[id])]));
}

export function tema({ setelan: { warna }, rupa }) {
  const aksen = warna.aksen ?? rupa.aksen;
  return {
    jam: warna.jam ?? timpa('#1c171d', aksen, .72),
    tanggal: warna.tanggal ?? aksen,
    teks: warna.teks ?? '#ffffff',
    lirik: warna.lirik ?? '#ffffff',
    aksen, tepi: warna.tepi ?? rupa.palet[0]
  };
}
