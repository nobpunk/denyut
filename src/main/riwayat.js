// Lagu yang benar-benar diputar di PC ini, dan ingatan kecil per lagu: geseran lirik, suasana pilihan, dan tempo.
import { SUASANA } from '../shared/suasana.js';
import path from 'node:path';
import { Simpanan } from './simpanan.js';

const MAKS_RIWAYAT = 30;
const MAKS_LAGU = 3000;
const teks = (v) => (typeof v === 'string' ? v : '');

export class Riwayat {
  constructor(folder) {
    this.simpanan = new Simpanan(path.join(folder, 'riwayat.json'), (m) => ({
      lagu: (Array.isArray(m?.lagu) ? m.lagu : []).filter((l) => l && typeof l.kunci === 'string' && teks(l.judul)).slice(0, MAKS_RIWAYAT)
        .map((l) => ({ kunci: l.kunci, judul: teks(l.judul), artis: teks(l.artis), album: teks(l.album), durasi: Number(l.durasi) || 0, sampul: /^[0-9a-f]{24}$/.test(l.sampul) ? l.sampul : null }))
    }));
  }

  get daftar() { return this.simpanan.data.lagu; }

  tambah({ kunci, judul, artis, album, durasi, sampul }) {
    const d = this.simpanan.data;
    d.lagu = [{ kunci, judul, artis, album, durasi, sampul }, ...d.lagu.filter((l) => l.kunci !== kunci)].slice(0, MAKS_RIWAYAT);
    this.simpanan.tandai();
  }

  /** Cover yang masih dipakai, supaya yang lain bisa dihapus. */
  sampulDipakai() { return new Set(this.daftar.map((l) => l.sampul).filter(Boolean)); }
}

export class IngatanLagu {
  constructor(folder) {
    this.simpanan = new Simpanan(path.join(folder, 'lagu.json'), (m) => ({ lagu: m?.lagu && typeof m.lagu === 'object' ? m.lagu : {} }));
  }

  ambil(kunci) {
    const l = Object.hasOwn(this.simpanan.data.lagu, kunci) ? this.simpanan.data.lagu[kunci] : {};
    return {
      geser: Number.isFinite(l.geser) ? Math.max(-15, Math.min(15, l.geser)) : 0,
      suasana: Number.isInteger(l.suasana) && l.suasana >= 0 && l.suasana < SUASANA.length ? l.suasana : null,
      video: typeof l.video === 'string' ? l.video : null,
      bpm: Number.isFinite(l.bpm) && l.bpm >= 60 && l.bpm <= 180 ? l.bpm : 0
    };
  }

  ubah(kunci, isi) {
    const { lagu } = this.simpanan.data;
    const baru = { ...(Object.hasOwn(lagu, kunci) ? lagu[kunci] : {}), ...isi, t: Date.now() };
    for (const k of Object.keys(baru)) if (baru[k] === null || (k === 'geser' && baru[k] === 0)) delete baru[k];
    delete lagu[kunci];
    if (Object.keys(baru).length > 1) lagu[kunci] = baru;
    const semua = Object.keys(lagu);
    if (semua.length > MAKS_LAGU) for (const k of semua.slice(0, semua.length - MAKS_LAGU)) delete lagu[k];
    this.simpanan.tandai();
  }
}
