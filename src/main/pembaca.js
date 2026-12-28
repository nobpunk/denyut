// Menjalankan program pembaca lagu (C#) dan berbicara dengannya lewat JSON per baris.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { EventEmitter } from 'node:events';
import { catat } from './catatan.js';

export class Pembaca extends EventEmitter {
  #proses = null;
  #nomor = 0;
  #tunggu = new Map();
  #gagal = 0;
  #berhenti = false;
  #ulang = null;

  constructor(program, argumen) {
    super();
    this.program = program;
    this.argumen = argumen;
  }

  mulai() {
    this.#berhenti = false;
    const p = this.#proses = spawn(this.program[0], [...this.program.slice(1), ...this.argumen], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const sejak = Date.now();
    createInterface({ input: p.stdout }).on('line', (baris) => {
      let k;
      try { k = JSON.parse(baris); } catch { return; }
      if (k.type === 'reply') { this.#tunggu.get(k.id)?.(k.ok); this.#tunggu.delete(k.id); return; }
      if (k.type === 'ready') catat('pembaca', 'siap, versi', k.version);
      if (k.type === 'error') { catat('pembaca', k.where, k.message); return; }
      this.emit(k.type, k);
    });
    p.stderr.on('data', (d) => catat('pembaca', 'stderr', String(d).trim().slice(0, 400)));
    p.stdin.on('error', () => {});
    p.on('error', (e) => { catat('pembaca', 'tidak bisa dijalankan', e); this.emit('mati', e); this.#jadwalkan(sejak); });
    p.on('exit', (kode) => {
      if (this.#proses !== p) return;
      this.#proses = null;
      for (const balas of this.#tunggu.values()) balas(false);
      this.#tunggu.clear();
      if (this.#berhenti) return;
      catat('pembaca', 'berhenti dengan kode', kode);
      this.emit('mati');
      this.#jadwalkan(sejak);
    });
  }

  #jadwalkan(sejak) {
    if (this.#berhenti || this.#ulang) return;
    this.#gagal = Date.now() - sejak > 30000 ? 0 : this.#gagal + 1;
    const jeda = Math.min(30000, 500 * 2 ** Math.min(6, this.#gagal));
    this.#ulang = setTimeout(() => { this.#ulang = null; this.mulai(); }, jeda);
  }

  /** Mengirim perintah. Hasilnya true kalau Windows menerima perintah itu. */
  perintah(cmd, isi = {}) {
    const p = this.#proses;
    if (!p || !p.stdin.writable) return Promise.resolve(false);
    const id = ++this.#nomor;
    return new Promise((selesai) => {
      const batas = setTimeout(() => { this.#tunggu.delete(id); selesai(false); }, 4000);
      this.#tunggu.set(id, (ok) => { clearTimeout(batas); selesai(ok); });
      p.stdin.write(JSON.stringify({ id, cmd, ...isi }) + '\n');
    });
  }

  berhenti() {
    this.#berhenti = true;
    clearTimeout(this.#ulang);
    const p = this.#proses;
    if (!p) return;
    try { p.stdin.end(); } catch { /* sudah tertutup */ }
    setTimeout(() => { if (p.exitCode === null) p.kill(); }, 1500).unref();
  }
}
