// Urutan cover di mode Cover. Kiri = yang baru saja diputar. Kanan = lagu yang tadi ditinggalkan lewat tombol sebelumnya,
// atau lagu yang lebih lama kalau tidak ada. Dengan begitu "berikut" selalu bergerak ke kiri dan "sebelum" ke kanan.
const SIMPAN = 13;

export class Deret {
  /** @param {{kunci: string}[]} riwayat dari yang terbaru ke yang terlama */
  constructor(riwayat = []) {
    this.isi = [...riwayat].reverse();
    this.di = this.isi.length - 1;
  }

  masuk(lagu) {
    const { isi } = this;
    if (isi[this.di]?.kunci === lagu.kunci) { isi[this.di] = lagu; return; }
    if (isi[this.di - 1]?.kunci === lagu.kunci) { this.di--; isi[this.di] = lagu; return; }
    if (isi[this.di + 1]?.kunci === lagu.kunci) { this.di++; isi[this.di] = lagu; return; }
    const lama = isi.findIndex((x) => x.kunci === lagu.kunci);
    if (lama >= 0) { isi.splice(lama, 1); if (lama <= this.di) this.di--; }
    isi.splice(this.di + 1, 0, lagu);
    this.di++;
    while (isi.length > SIMPAN) { if (this.di > isi.length / 2) { isi.shift(); this.di--; } else isi.pop(); }
  }

  perbarui(lagu) {
    const i = this.isi.findIndex((x) => x.kunci === lagu.kunci);
    if (i >= 0) this.isi[i] = { ...this.isi[i], ...lagu };
  }

  /** Paling banyak tujuh lagu dengan jaraknya dari tengah: -3 sampai 3. */
  tampil() {
    const { isi, di } = this, n = isi.length;
    if (!n) return [];
    const ring = Math.min(7, n), kiri = Math.ceil((ring - 1) / 2), kanan = Math.floor((ring - 1) / 2);
    const hasil = [{ ...isi[di], jarak: 0 }], pakai = new Set([di]);
    const ambil = (i, jarak) => { const j = ((i % n) + n) % n; if (pakai.has(j)) return false; pakai.add(j); hasil.push({ ...isi[j], jarak }); return true; };
    for (let d = 1; d <= kiri; d++) ambil(di - d, -d);
    for (let d = 1; d <= kanan; d++) ambil(di + d, d);
    return hasil;
  }
}
