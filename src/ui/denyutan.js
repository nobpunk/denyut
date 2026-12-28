// Menerima data suara dari mesin dan mengubahnya menjadi gerakan. Dipakai jendela utama dan cahaya tepi.
import { JUMLAH_PITA, pitaTenang } from '../shared/pita.js';

const MELAMBAT = 2; // detik, dari dijeda sampai semuanya berhenti

export class Denyutan {
  constructor() {
    this.sm = Float32Array.from({ length: JUMLAH_PITA }, (_, i) => pitaTenang(i));
    this.main = false; // Spotify sedang memutar
    this.laju = 0; // 1 = bergerak penuh, 0 = diam
    this.waktu = 3; // waktu gambar, ikut melambat bersama laju
    this.bas = 0;
    this.denyut = 0;
    this.#masuk = Float32Array.from(this.sm);
    window.addEventListener('message', (e) => { if (e.source === window && e.data?.jalur === 'suara' && e.ports[0]) this.#pasang(e.ports[0]); });
    document.addEventListener('visibilitychange', () => this.#kabariTerlihat());
  }

  #masuk; #jalur = null; #kapan = -1e9; #kena = 0; #butuh = true;

  #pasang(jalur) {
    this.#jalur?.close();
    this.#jalur = jalur;
    jalur.onmessage = ({ data }) => {
      for (let i = 0; i < JUMLAH_PITA; i++) this.#masuk[i] = data[i];
      if (data[JUMLAH_PITA] > 0) this.#kena = data[JUMLAH_PITA];
      this.bas = data[JUMLAH_PITA + 1];
      this.#kapan = performance.now();
    };
    this.#kabariTerlihat();
  }

  /** Mesin tidak perlu mengirim data ke jendela yang sedang tidak menggambar. */
  butuh(ya) { if (ya !== this.#butuh) { this.#butuh = ya; this.#kabariTerlihat(); } }
  #kabariTerlihat() { this.#jalur?.postMessage(this.#butuh && document.visibilityState === 'visible' ? 'lanjut' : 'jeda'); }

  get berhenti() { return !this.main && this.laju <= 0.001; }

  /** Satu langkah gambar. Mengembalikan true kalau ada ketukan baru. */
  langkah(dt) {
    this.laju = this.main ? Math.min(1, this.laju + dt / 0.35) : Math.max(0, this.laju - dt / MELAMBAT);
    const segar = this.main && performance.now() - this.#kapan < 260;
    if (segar) { const c = 1 - Math.pow(0.12, dt * 60); for (let i = 0; i < JUMLAH_PITA; i++) this.sm[i] += (this.#masuk[i] - this.sm[i]) * c; }
    else { const c = 1 - Math.pow(0.05, dt); for (let i = 0; i < JUMLAH_PITA; i++) this.sm[i] += (pitaTenang(i, this.waktu) - this.sm[i]) * c; this.bas *= Math.pow(0.05, dt); }

    const hit = segar && this.#kena > 0;
    this.denyut *= Math.exp(-dt * 6.5);
    if (hit) this.denyut = 1;
    this.#kena = 0;
    this.waktu += dt * this.laju;
    return hit;
  }
}
