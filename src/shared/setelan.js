// Pengaturan yang tersimpan, beserta batas nilainya.
import { rapikanWarna } from './tema.js';
import { SUASANA, KOTA } from './suasana.js';
import { rapikanTautan } from './tautan.js';

export const MODE = ['cover', 'lirik', 'kerja'];
export const PINTASAN_BAWAAN = 'CommandOrControl+Alt+M';
export const PINTASAN_CADANGAN = ['CommandOrControl+Alt+D', 'CommandOrControl+Alt+N', 'CommandOrControl+Alt+Shift+M'];

export const BATAS = {
  beat: { min: 0, maks: 2, langkah: 0.1, bawaan: 1 },
  lirik: { min: 0.7, maks: 1.3, langkah: 0.05, bawaan: 1 },
  gelap: { min: 0.2, maks: 0.85, langkah: 0.05, bawaan: 0.5 },
  cahayaKerja: { min: 0, maks: 100, langkah: 1, bawaan: 100 },
  cahaya: { min: 0, maks: 100, langkah: 1, bawaan: 75 },
  tebal: { min: 0.4, maks: 1.6, langkah: 0.05, bawaan: 0.85 }
};

const angka = (v, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(b.min, Math.min(b.maks, v)) : b.bawaan);
const layar = (v, boleh, bawaan) => (typeof v === 'string' && (boleh.includes(v) || /^-?\d{1,20}$/.test(v)) ? v : bawaan);

export function rapikanSetelan(m) {
  // Instalasi baru. Setelan yang sudah disimpan tetap berlaku saat memperbarui.
  if (!m) m = { panel: { daftar: true }, menepi: false, pulauDesktop: false, kunci: { nyala: true, suasana: KOTA } };
  m = m && typeof m === 'object' ? m : {};
  const kunci = m.kunci && typeof m.kunci === 'object' ? m.kunci : {};
  const nomor = Number.isInteger(kunci.suasana) && kunci.suasana >= 0 && kunci.suasana < SUASANA.length ? kunci.suasana : null;
  return {
    warna: rapikanWarna(m.warna),
    mode: MODE.includes(m.mode) ? m.mode : 'cover',
    beat: angka(m.beat, BATAS.beat),
    lirik: angka(m.lirik, BATAS.lirik),
    gelap: angka(m.gelap, BATAS.gelap),
    cahayaKerja: angka(m.cahayaKerja, BATAS.cahayaKerja),
    cahaya: angka(m.cahaya, BATAS.cahaya),
    tebal: angka(m.tebal, BATAS.tebal),
    sembunyiPenuh: m.sembunyiPenuh !== false,
    pulauDesktop: m.pulauDesktop !== false,
    barKecil: m.barKecil !== false, // pulau yang melayang di atas aplikasi lain
    pulau: { letak: m.pulau?.letak === 'bawah' ? 'bawah' : 'atas', x: typeof m.pulau?.x === 'number' && m.pulau.x >= 0 && m.pulau.x <= 1 ? m.pulau.x : 0.5, lirik: m.pulau?.lirik === true },
    panel: { daftar: m.panel?.daftar === true, suasana: m.panel?.suasana === true },
    menepi: m.menepi !== false, // dok dan panel menyingkir saat mouse diam
    ikonHidup: m.ikonHidup !== false,
    pintasan: typeof m.pintasan === 'string' && m.pintasan.length < 60 ? m.pintasan : PINTASAN_BAWAAN,
    layar: {
      utama: layar(m.layar?.utama, ['utama'], 'utama'),
      cahaya: layar(m.layar?.cahaya, ['ikut', 'semua'], 'ikut'),
      bar: layar(m.layar?.bar, ['ikut'], 'ikut')
    },
    kunci: { nyala: kunci.nyala === true && nomor !== null, suasana: nomor },
    kontak: typeof m.kontak === 'string' ? m.kontak.replace(/[^\x20-\x7e]|[()]/g, '').trim().slice(0, 120) : '',
    tautan: rapikanTautan(m.tautan),
    sudahKenal: m.sudahKenal === true,
    kenalPulau: m.kenalPulau === true // petunjuk letak tombol yang baru sudah pernah ditampilkan
  };
}
