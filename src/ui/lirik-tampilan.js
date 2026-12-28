// Mode Lirik: tiga baris, kata masuk satu per satu dengan gaya sesuai suasana.
// Lagu tanpa lirik menampilkan judul dan artis besar. Lirik tanpa tanda waktu bergulir pelan mengikuti panjang lagu.
import { barisAktif, pecahKata } from '../shared/lirik.js';
import { SUASANA, GERHANA } from '../shared/suasana.js';
import { ringkas } from '../shared/teks.js';

const LATIN = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]*$/u;
const JUDA = '♪';

export class TampilanLirik {
  constructor({ bagian, lalu, kini, nanti, gulir }) {
    Object.assign(this, { bagian, lalu, kini, nanti, gulir, isiGulir: gulir.firstElementChild });
    this.lagu = null; this.lirik = null; this.nomor = -1; this.k = 1; this.skala = 1;
    this.baris = undefined; this.kata = []; this.masuk = 0;
  }

  /** Ganti lagu, lirik, atau suasana. */
  atur({ lagu, lirik, nomor, k, skala }) {
    const gantiIsi = lagu?.kunci !== this.lagu?.kunci || lirik !== this.lirik || lagu?.judul !== this.lagu?.judul;
    const gantiGaya = nomor !== this.nomor || k !== this.k || skala !== this.skala;
    Object.assign(this, { lagu, lirik, nomor, k, skala });
    if (gantiGaya) this.#pasangGaya();
    this.bagian.classList.toggle('bergulir', this.bergulir);
    if (gantiIsi) { this.baris = undefined; this.#susunGulir(); }
    if (gantiIsi || gantiGaya) this.#tulis(true);
  }

  get bergulir() { return this.lirik?.keadaan === 'polos'; }
  /** Tanpa lirik: suasana tampil penuh dengan judul besar. */
  get hanyaJudul() { return ['kosong', 'instrumental', 'luring'].includes(this.lirik?.keadaan); }

  #pasangGaya() {
    const z = SUASANA[this.nomor], g = this.kini.style;
    const ukuran = this.skala * (this.nomor === GERHANA ? 0.9 : 1);
    g.setProperty('--ukuran', (36 * ukuran).toFixed(1) + 'px');
    g.fontWeight = Math.max(650, z.tebal); g.fontStretch = z.lebar + '%';
    this.rapat = z.rapat;
  }

  #susunGulir() {
    this.bagian.classList.remove('panjang');
    this.isiGulir.textContent = '';
    if (!this.bergulir) return;
    this.isiGulir.append(...this.lirik.baris.map((b) => { const p = document.createElement('p'); p.dir = 'auto'; p.textContent = b.teks || '\u00a0'; return p; }));
  }

  /** Dipanggil tiap gambar. @param {number} t posisi lagu + geseran lirik */
  maju(t, durasi) {
    if (!this.lagu) return;
    if (this.bergulir) { this.#gulirkan(t, durasi); return; }
    this.t = t;
    this.#tulis(false);
  }

  #gulirkan(t, durasi) {
    // Dimulai sedikit setelah lagu mulai dan selesai sedikit sebelum habis, karena awal dan akhir lagu biasanya tanpa suara.
    const awal = Math.min(12, durasi * 0.05), akhir = Math.max(awal + 1, durasi - Math.min(15, durasi * 0.07));
    const u = Math.max(0, Math.min(1, (t - awal) / (akhir - awal)));
    const jarak = this.isiGulir.scrollHeight;
    this.isiGulir.style.transform = `translate3d(0, ${(-u * jarak).toFixed(2)}px, 0)`;
  }

  #tulis(paksa) {
    const { lirik, lagu } = this, t = this.t ?? 0;
    if (!lagu) return;
    if (this.bergulir) return;
    const bertanda = lirik?.keadaan === 'waktu', daftar = bertanda ? lirik.baris : [];
    const i = bertanda ? barisAktif(daftar, t) : -1;
    if (paksa || i !== this.baris) {
      this.baris = i;
      const b = daftar[i];
      this.bernyanyi = !!b?.teks;
      if (b?.teks) this.#pasangKata(b.kata, b.teks, 0, tekanan(b));
      else if (b) this.#pasangKata([{ teks: JUDA, mulai: b.mulai }], JUDA);
      else this.#pasangJudul();
      const sebelum = bertanda ? (i >= 0 ? (i > 0 ? daftar[i - 1].teks : lagu.judul) : lagu.artis) : lagu.artis;
      this.#pasangKecil(this.lalu, sebelum || (i > 0 ? JUDA : ''));
      this.#pasangKecil(this.nanti, bertanda && i + 1 < daftar.length ? daftar[i + 1].teks || JUDA : this.#keterangan());
    }
    let n = this.masuk;
    const awal = n;
    while (n < this.kata.length && this.kata[n].mulai <= t) { this.kata[n].el.className = 'kata w' + this.nomor; n++; }
    // Hanya kata terakhir yang memakai warna aksen, dan hanya untuk lirik yang benar-benar dinyanyikan.
    if (n > awal && this.bernyanyi) { this.menyala?.classList.remove('kini'); this.menyala = this.kata[n - 1].el; this.menyala.classList.add('kini'); }
    // Lagu digeser mundur di dalam baris yang sama: kata yang belum waktunya diredupkan lagi.
    while (n > 0 && this.kata[n - 1].mulai > t + 0.05) { n--; this.kata[n].el.className = 'kata q' + this.nomor; }
    if (n < awal && this.bernyanyi) { this.menyala?.classList.remove('kini'); this.menyala = this.kata[n - 1]?.el; this.menyala?.classList.add('kini'); }
    this.masuk = n;
  }

  #keterangan() {
    const k = this.lirik?.keadaan;
    return k === 'memuat' ? 'Mencari lirik' : k === 'instrumental' ? 'Instrumental' : k === 'luring' ? 'Internet mati, lirik belum tersimpan' : '';
  }

  /** Judul besar dipakai sebelum baris pertama, dan sepanjang lagu kalau tidak ada lirik. */
  #pasangJudul() {
    const kata = pecahKata(this.lagu.judul);
    this.#pasangKata(kata.map((x, n) => ({ ...x, mulai: -1 + n * 0.0001 })), this.lagu.judul, 0.07);
  }

  #pasangKecil(el, teks) { const t = ringkas(teks, 110); if (el.textContent !== t) el.textContent = t; }

  #pasangKata(kata, teks, susul = 0, tekan = null) {
    const latin = LATIN.test(teks);
    // Beri baris panjang lebar panggung penuh agar tidak dipaksa memakai huruf sangat kecil.
    const panjang = [...teks].length > (latin ? 74 : 42);
    this.bagian.classList.toggle('panjang', panjang);
    this.kini.style.letterSpacing = latin ? this.rapat : '0'; // huruf Arab putus sambungannya kalau dirapatkan
    this.kini.classList.toggle('lain', !latin);
    this.kini.setAttribute('aria-label', teks);
    this.kata = kata.map((x, n) => {
      const el = document.createElement('span');
      el.className = 'kata q' + this.nomor; el.textContent = x.teks; el.setAttribute('aria-hidden', 'true');
      if (n && kata[n - 1].spasi) el.dataset.kiri = '';
      if (x.spasi) el.dataset.kanan = '';
      if (tekan && latin && !panjang) { el.style.setProperty('--b', tekan[n].besar); el.style.fontStretch = `${Math.max(62, Math.min(125, SUASANA[this.nomor].lebar * tekan[n].lebar)).toFixed(0)}%`; }
      if (susul) el.style.animationDelay = `${(n * susul).toFixed(2)}s`;
      return { el, mulai: x.mulai };
    });
    this.masuk = 0; this.menyala = null;
    this.kini.replaceChildren(...this.kata.map((x) => x.el));
    this.pas();
  }

  /** Baris panjang dikecilkan sampai muat paling banyak tiga baris. */
  pas() {
    if (!this.kini.offsetWidth) return;
    const g = this.kini.style;
    let susut = 1;
    for (let coba = 0; coba < 22; coba++) {
      g.setProperty('--susut', susut.toFixed(3));
      // Kata yang ditekan lebih tinggi, jadi barisnya dihitung dari garis bawah huruf. Beda yang kecil masih satu baris.
      const alas = this.kata.map((x) => x.el.offsetTop + x.el.offsetHeight * 0.8).sort((a, b) => a - b), rapat = Math.min(...this.kata.map((x) => x.el.offsetHeight)) * 0.45, jumlah = 1 + alas.filter((y, i) => i && y - alas[i - 1] > rapat).length;
      const lebar = Math.max(0, ...this.kata.map((x) => x.el.offsetWidth));
      if (jumlah <= 3 && lebar <= this.kini.clientWidth + 1 && this.kini.offsetHeight <= 162) break;
      susut *= 0.9;
      if (susut < 0.11) break;
    }
  }

  denyut(p) { this.kini.style.transform = p > 0.002 ? `scale(${(1 + p * 0.025).toFixed(4)})` : ''; }
}

/**
 * Huruf mengikuti cara menyanyikannya: kata yang ditahan lama jadi lebih besar dan lebar, kata sambung mengecil.
 * Kalau waktu per katanya hanya perkiraan, yang ditekan adalah kata paling berisi di baris itu.
 */
export function tekanan(b) {
  const n = b.kata.length, lama = b.kata.map((k, i) => (b.kata[i + 1]?.mulai ?? b.akhir) - k.mulai), huruf = b.kata.map((k) => [...k.teks].length);
  if (n < 2) return b.kata.map(() => ({ besar: 1.12, lebar: 1.12 }));
  const urut = [...lama].sort((x, y) => x - y), tengah = Math.max(0.05, urut[n >> 1]), rataSama = urut[n - 1] - urut[0] < 0.02;
  const nilai = b.kata.map((k, i) => (rataSama ? huruf[i] / 6 : Math.min(3, lama[i] / tengah) * 0.75 + huruf[i] / 16));
  const puncak = nilai.indexOf(Math.max(...nilai));
  return b.kata.map((k, i) => {
    if (i === puncak) return { besar: n > 6 ? 1.2 : 1.3, lebar: 1.24 };
    if (huruf[i] <= 3 && nilai[i] < 1.1) return { besar: 0.76, lebar: 0.92 };
    return nilai[i] > nilai[puncak] * 0.82 ? { besar: 1.08, lebar: 1.08 } : { besar: 0.96, lebar: 1 };
  });
}
