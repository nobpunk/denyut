// Video milik pengguna sebagai wallpaper. Selalu tanpa suara, dan posisinya mengikuti posisi lagu di Spotify.
// Video yang panjangnya hampir sama dengan lagunya dianggap video musik dan disinkronkan dari awal sampai akhir. Yang pendek diulang.
export class VideoLatar {
  constructor(el) {
    this.el = el;
    this.aktif = false;
    this.alamat = null;
    el.muted = true;
    el.addEventListener('error', () => { if (this.alamat) this.saatGagal?.(); });
  }

  /** @param {string|null} alamat */
  pasang(alamat) {
    if ((alamat ?? null) === this.alamat) return;
    this.alamat = alamat ?? null;
    if (alamat) this.el.src = alamat; else { this.el.removeAttribute('src'); this.el.load(); }
  }

  atur(aktif, main) {
    this.aktif = aktif && !!this.alamat;
    this.main = main;
    this.el.classList.toggle('ada', this.aktif);
    if (this.aktif && main) this.el.play().catch(() => {}); else this.el.pause();
  }

  /** Dipanggil beberapa kali per detik. Selisih kecil dikejar dengan laju putar, selisih besar langsung dilompati. */
  sinkron(posisi, durasiLagu) {
    const { el } = this, d = el.duration;
    if (!this.aktif || !Number.isFinite(d) || d <= 0 || el.seeking) return;
    const sepanjangLagu = Math.abs(d - durasiLagu) < 15;
    el.loop = !sepanjangLagu;
    if (this.main && el.paused && !(sepanjangLagu && posisi >= d)) el.play().catch(() => {});
    const tuju = sepanjangLagu ? Math.min(posisi, d - 0.05) : posisi % d;
    let beda = tuju - el.currentTime;
    if (!sepanjangLagu && Math.abs(beda) > d / 2) beda -= Math.sign(beda) * d; // video pendek: 0 dan akhir itu bersebelahan
    this.beda = beda;
    if (Math.abs(beda) > 0.7) { el.currentTime = tuju; el.playbackRate = 1; } else el.playbackRate = Math.max(0.85, Math.min(1.15, 1 + beda * 0.6));
  }
}
