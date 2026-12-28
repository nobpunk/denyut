import { tema } from '../shared/tema.js';

export function terapkanTema(k) {
  const gaya = document.documentElement.style, warna = tema(k);
  gaya.setProperty('--aksen', warna.aksen);
  gaya.setProperty('--dua', k.rupa.palet[1]);
  gaya.setProperty('--warna-jam', warna.jam);
  gaya.setProperty('--opasitas-jam', k.setelan.warna.jam ? '1' : '.82');
  gaya.setProperty('--warna-tanggal', warna.tanggal);
  // Tanpa pilihan manual, pertahankan warna bawaan masing-masing lapisan kaca.
  for (const id of ['teks', 'lirik']) gaya.setProperty('--warna-' + id, k.setelan.warna[id] ?? '');
}
