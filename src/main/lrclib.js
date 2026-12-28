// Mengambil lirik dari LRCLIB dan menyimpannya di PC.
// Urutannya: simpanan di PC, lalu /api/get, lalu /api/search. Lirik hanya disimpan di PC ini dan tidak pernah dikirim ke mana pun.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import YAML from 'yaml';
import { dariLRCLIB } from '../shared/lirik.js';
import { judulPokok, daftarArtis, judulCocok, artisCocok } from '../shared/teks.js';
import { tulisUtuh } from './simpanan.js';
import { catat } from './catatan.js';

const HARI = 24 * 3600 * 1000;
const SIMPAN_KOSONG = 7 * HARI; // "tidak ada lirik" dicoba lagi setelah tujuh hari
const BEDA_DURASI = 2; // detik

export class Luring extends Error {}
export class Dibatalkan extends Error {}

export class PencariLirik {
  #bolehLagi = 0;

  /**
   * @param {{ folder: string, ambil: typeof fetch, agen: () => string, asal?: string,
   *   sekarang?: () => number, tunggu?: (ms: number, batal?: AbortSignal) => Promise<void>, jeda?: number }} o
   */
  constructor({ folder, ambil, agen, asal = 'https://lrclib.net', sekarang = Date.now, tunggu = tidur, jeda = 300 }) {
    Object.assign(this, { folder, ambil, agen, asal, sekarang, tunggu, jeda });
  }

  #berkas(lagu) {
    const sidik = createHash('sha1').update(`${lagu.kunci}|${Math.round(lagu.durasi || 0)}`).digest('hex');
    return path.join(this.folder, sidik + '.json');
  }

  /** Lirik dari simpanan PC, atau null kalau belum ada atau sudah kedaluwarsa. */
  dariSimpanan(lagu) {
    try {
      const s = JSON.parse(fs.readFileSync(this.#berkas(lagu), 'utf8'));
      if (s.v !== 1 || !s.hasil?.jenis) return null;
      if (s.hasil.jenis === 'kosong' && this.sekarang() - s.disimpan > SIMPAN_KOSONG) return null;
      return s.hasil;
    } catch { return null; }
  }

  #simpan(lagu, hasil) {
    try { tulisUtuh(this.#berkas(lagu), JSON.stringify({ v: 1, disimpan: this.sekarang(), hasil })); }
    catch (e) { catat('lirik', 'gagal menyimpan', e); }
    return hasil;
  }

  /**
   * @param {{ kunci: string, judul: string, artis: string, album: string, durasi: number }} lagu
   * @param {AbortSignal} [batal]
   * @throws {Luring} kalau tidak ada internet dan liriknya belum pernah disimpan
   */
  async cari(lagu, batal) {
    const simpanan = this.dariSimpanan(lagu);
    if (simpanan) return simpanan;

    const persis = await this.#minta('/api/get', {
      track_name: lagu.judul, artist_name: lagu.artis, album_name: lagu.album,
      duration: lagu.durasi >= 1 && lagu.durasi <= 3600 ? Math.round(lagu.durasi) : undefined
    }, batal);
    let terbaik = persis ? dariLRCLIB(persis, YAML.parse) : { jenis: 'kosong' };
    // Instrumental dan lirik bertanda waktu sudah pasti. Lirik polos masih mungkin punya versi bertanda waktu di hasil pencarian.
    if (terbaik.jenis === 'waktu' || terbaik.jenis === 'instrumental') return this.#simpan(lagu, terbaik);

    const judul = judulPokok(lagu.judul), artis = daftarArtis(lagu.artis)[0] || lagu.artis;
    for (const kueri of [{ track_name: judul, artist_name: artis }, { q: `${judul} ${artis}`.trim() }]) {
      await this.tunggu(this.jeda, batal);
      const daftar = await this.#minta('/api/search', kueri, batal);
      const pilih = pilihHasil(Array.isArray(daftar) ? daftar : [], lagu);
      if (!pilih) continue;
      const hasil = dariLRCLIB(pilih, YAML.parse);
      if (hasil.jenis === 'waktu' || terbaik.jenis === 'kosong') terbaik = hasil;
      if (terbaik.jenis !== 'kosong') break;
    }
    return this.#simpan(lagu, terbaik);
  }

  /** Mengembalikan JSON, atau null untuk 404. Menunggu sesuai Retry-After untuk 429 dan 503. */
  async #minta(jalur, kueri, batal) {
    const alamat = new URL(jalur, this.asal);
    for (const [k, v] of Object.entries(kueri)) if (v !== undefined && v !== '') alamat.searchParams.set(k, String(v));

    for (let coba = 0; ; coba++) {
      const tahan = this.#bolehLagi - this.sekarang();
      if (tahan > 0) await this.tunggu(tahan, batal);
      if (batal?.aborted) throw new Dibatalkan();

      let r;
      try {
        const waktuHabis = AbortSignal.timeout(12000);
        r = await this.ambil(alamat.href, { headers: { 'User-Agent': this.agen(), Accept: 'application/json' }, signal: batal ? AbortSignal.any([batal, waktuHabis]) : waktuHabis });
      } catch (e) {
        if (batal?.aborted) throw new Dibatalkan();
        if (coba < 1) { await this.tunggu(800, batal); continue; }
        throw new Luring(e?.message || 'tidak tersambung');
      }

      if (r.status === 404) return null;
      if (r.status === 429 || r.status === 503) {
        const detik = Math.min(600, Math.max(1, Number(r.headers.get('retry-after')) || (r.status === 429 ? 10 : 1)));
        // Ditambah acak sampai 30 persen, sesuai permintaan LRCLIB, supaya tidak semua aplikasi mencoba lagi bersamaan.
        this.#bolehLagi = this.sekarang() + detik * 1000 * (1 + Math.random() * 0.3);
        catat('lirik', 'LRCLIB meminta menunggu', detik, 'detik');
        if (coba >= 3) throw new Luring('terlalu banyak permintaan');
        continue;
      }
      if (!r.ok) {
        if (r.status >= 500 && coba < 2) { await this.tunggu(1500 * (coba + 1), batal); continue; }
        if (r.status >= 500) throw new Luring(`server ${r.status}`);
        catat('lirik', jalur, 'dijawab', r.status);
        return null;
      }
      try { return await r.json(); }
      catch (e) {
        if (batal?.aborted) throw new Dibatalkan();
        if (coba < 1) continue;
        throw new Luring('jawaban tidak terbaca');
      }
    }
  }
}

/** Hasil pencarian yang judul dan artisnya cocok dan beda durasinya paling banyak 2 detik. */
export function pilihHasil(daftar, lagu) {
  const nilai = daftar.map((r) => {
    const judul = judulCocok(r.trackName ?? r.name, lagu.judul), artis = artisCocok(r.artistName, lagu.artis);
    const beda = lagu.durasi ? Math.abs((Number(r.duration) || 0) - lagu.durasi) : 0;
    return { r, judul, artis, beda, isi: r.syncedLyrics ? (r.hasWordSync ? 3 : 2) : r.plainLyrics ? 1 : r.instrumental ? 0.5 : 0 };
  }).filter((n) => n.judul >= 0.75 && n.artis >= 0.6 && n.beda <= BEDA_DURASI && n.isi > 0);
  nilai.sort((a, b) => b.isi - a.isi || (b.judul + b.artis) - (a.judul + a.artis) || a.beda - b.beda);
  return nilai[0]?.r ?? null;
}

function tidur(ms, batal) {
  return new Promise((selesai, gagal) => {
    if (batal?.aborted) return gagal(new Dibatalkan());
    const id = setTimeout(selesai, ms);
    batal?.addEventListener('abort', () => { clearTimeout(id); gagal(new Dibatalkan()); }, { once: true });
  });
}
