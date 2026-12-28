// Putaran gambar: menjaga laju di sekitar 60 fps (30 saat memakai baterai), mengukur kelancarannya,
// dan menurunkan resolusi gambar sendiri kalau kartu grafis tidak sanggup.
const CONTOH = 22; // banyaknya gambar layar yang diamati untuk mengenali laju monitor
const UKUR_LAGI = [4000, 30000, 300000]; // milidetik sampai pengukuran berikutnya. Yang terakhir diulang terus

export class Putaran {
  #raf = 0; #tunda = 0; #lalu = 0; #jadwal = 0; #vsync = []; #ukurLagi = 0; #keberapa = 0; #jarak = 0; #berat = 0; #lancar = 0; #hening = 0;

  /** @param {(dt: number, ts: number) => void} gambar dt dalam detik */
  constructor(gambar) {
    this.gambar = gambar;
    this.jalan = false;
    this.batas = 60;
    this.kualitas = 1; // pengali resolusi: 1, 0.85, 0.7, 0.55
    this.hemat = false; // true kalau kualitas terendah pun belum cukup
    this.saatBerubah = null;
    this.ukur = { gambar: 0, detik: 0, fps: 0, terlama: 0 };
  }

  mulai() {
    if (this.jalan) return;
    this.jalan = true;
    this.#lalu = this.#jadwal = 0;
    this.#raf = requestAnimationFrame(this.#detak);
  }

  henti() {
    this.jalan = false;
    cancelAnimationFrame(this.#raf); clearTimeout(this.#tunda);
  }

  /**
   * Jarak antar gambar layar, misalnya 5,6 ms di monitor 180 Hz. Diukur ulang sesekali, karena saat aplikasi baru dibuka PC bisa sedang
   * sibuk, dan jendelanya bisa pindah ke monitor lain.
   */
  #kenaliLayar(ts) {
    const v = this.#vsync;
    if (v.length >= CONTOH) { if (ts < this.#ukurLagi) return; v.length = 0; }
    v.push(ts);
    if (v.length === CONTOH) {
      this.#ukurLagi = ts + UKUR_LAGI[Math.min(this.#keberapa++, UKUR_LAGI.length - 1)];
      // Saat baru dibuka sebagian gambar terlambat, jadi yang dipakai jarak yang pendek, bukan yang tengah.
      const d = v.slice(1).map((x, i) => x - v[i]).filter((x) => x > 1).sort((a, b) => a - b);
      const pendek = d[Math.floor(d.length * 0.2)] || 16.67, mirip = d.filter((x) => x > pendek * 0.8 && x < pendek * 1.25);
      // Jam browser hanya setajam 0,1 ms. Dirata-ratakan supaya jadwalnya tidak bergeser pelan dari layar.
      this.#jarak = mirip.length ? mirip.reduce((j, x) => j + x, 0) / mirip.length : pendek;
    }
  }

  /** Dibulatkan ke kelipatan jarak layar supaya geraknya rata: 60 di 180 Hz, 72 di 144 Hz. */
  get target() {
    const mau = 1000 / this.batas;
    return this.#jarak ? Math.max(1, Math.floor(mau / this.#jarak + 0.15)) * this.#jarak : mau;
  }

  #detak = (ts) => {
    if (!this.jalan) return;
    this.#kenaliLayar(ts);
    const target = this.target;
    if (this.#jarak && ts < this.#jadwal - this.#jarak * 0.5) { this.#raf = requestAnimationFrame(this.#detak); return; }
    const lewat = this.#lalu ? ts - this.#lalu : target;
    this.#lalu = ts;
    // Jadwal berikutnya dihitung dari jadwal, bukan dari sekarang, supaya lajunya rata. Kalau sudah terlalu tertinggal, mulai lagi dari sini.
    this.#jadwal = ts - this.#jadwal > target || !this.#jadwal ? ts + target : this.#jadwal + target;
    if (this.#jarak) this.#nilai(lewat, target);
    this.gambar(Math.min(0.05, lewat / 1000), ts);
    if (!this.jalan) return;
    // Di monitor 144 atau 180 Hz, tidur dulu sampai dekat giliran berikutnya daripada bangun di setiap gambar layar.
    const sisa = this.#jadwal - performance.now() - this.#jarak * 1.7;
    if (this.#jarak && sisa > 3 && this.#vsync.length >= CONTOH) this.#tunda = setTimeout(() => { this.#raf = requestAnimationFrame(this.#detak); }, sisa);
    else this.#raf = requestAnimationFrame(this.#detak);
  };

  #nilai(lewat, target) {
    if (lewat > 400) { this.#berat = this.#lancar = 0; this.#hening = 30; return; } // jendela baru terlihat lagi
    const u = this.ukur;
    u.gambar++; u.detik += lewat / 1000; u.terlama = Math.max(u.terlama, lewat); u.fps = u.gambar / u.detik;
    if (this.#hening > 0) { this.#hening--; return; }

    // Perbandingan dengan target, dirata-ratakan sekitar 1,5 detik.
    if (lewat > target * 1.3) { this.#berat += 1; this.#lancar = 0; } else { this.#berat = Math.max(0, this.#berat - 0.35); this.#lancar++; }
    if (this.#berat > 26) this.#ubah(-1);
    else if (this.#lancar > this.batas * 25 && this.kualitas < 1 && !this.pernahNaik) { this.pernahNaik = true; this.#ubah(1); }
  }

  #ubah(arah) {
    const T = [0.55, 0.7, 0.85, 1], i = T.indexOf(this.kualitas) + arah;
    this.#berat = this.#lancar = 0; this.#hening = 45;
    if (i < 0) { if (this.hemat) return; this.hemat = true; } else this.kualitas = T[Math.min(3, i)];
    this.saatBerubah?.(this);
  }

  get jarakLayar() { return this.#jarak; }
  bersihkanUkuran() { this.ukur = { gambar: 0, detik: 0, fps: 0, terlama: 0 }; }
}
