// Penyimpanan JSON sederhana. Ditulis ke berkas sementara lalu diganti nama, jadi listrik padam pun tidak merusak isinya.
import fs from 'node:fs';
import path from 'node:path';
import { catat } from './catatan.js';

export class Simpanan {
  #tunda = null;

  /** @param {(mentah: any) => any} rapikan memeriksa isi berkas dan melengkapi yang kurang */
  constructor(berkas, rapikan, jeda = 400) {
    this.berkas = berkas;
    this.jeda = jeda;
    let mentah = null;
    try { mentah = JSON.parse(fs.readFileSync(berkas, 'utf8')); }
    catch (e) {
      if (e.code !== 'ENOENT') {
        catat('simpanan', path.basename(berkas), 'tidak terbaca, dimulai dari awal', e);
        try { fs.renameSync(berkas, berkas + '.rusak'); } catch { /* biarkan */ }
      }
    }
    this.data = rapikan(mentah);
  }

  tandai() {
    if (this.#tunda) return;
    this.#tunda = setTimeout(() => this.simpan(), this.jeda);
  }

  simpan() {
    clearTimeout(this.#tunda);
    this.#tunda = null;
    try { tulisUtuh(this.berkas, JSON.stringify(this.data)); }
    catch (e) { catat('simpanan', 'gagal menulis', path.basename(this.berkas), e); }
  }

  /** Dipanggil saat keluar: tulis kalau masih ada yang tertunda. */
  tuntaskan() { if (this.#tunda) this.simpan(); }
}

export function tulisUtuh(berkas, isi) {
  fs.mkdirSync(path.dirname(berkas), { recursive: true });
  const sementara = `${berkas}.${process.pid}.tmp`;
  fs.writeFileSync(sementara, isi);
  fs.renameSync(sementara, berkas);
}
