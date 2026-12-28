// Tempo dihitung dari jarak antar ketukan. Yang dicari adalah jarak yang paling sering berulang
// (autokorelasi) dalam 10 sampai 12 detik terakhir, bukan jarak dua ketukan saja, supaya ketukan yang
// terlewat atau sinkopasi tidak mengacaukan hasilnya. Rentangnya 60 sampai 180 BPM.

const LAJU = 100; // contoh per detik
const PANJANG = LAJU * 12;
const MINIMAL = LAJU * 6;
export const BPM_MIN = 60;
export const BPM_MAKS = 180;

/**
 * Pola yang sama bisa dibaca 80 atau 160 BPM. Yang membedakan adalah kepadatan bunyinya: balada jarang bunyinya, lagu cepat rapat.
 * Jadi tempo yang dianggap wajar bergeser mengikuti banyaknya bunyi baru per detik (sekitar 112 BPM untuk 3,2 bunyi per detik). Angkanya disetel dengan lagu asli.
 */
const kecenderungan = (bpm, padat) => {
  const pusat = Math.max(92, Math.min(165, 112 * Math.pow(Math.max(0.5, padat) / 3.2, 0.6)));
  return Math.exp(-0.5 * Math.pow(Math.log2(bpm / pusat) / 0.6, 2));
};

/** Mengukur seberapa banyak bunyi baru muncul di antara dua saat, dari 48 pita yang belum diratakan. */
export class PengukurBunyiBaru {
  constructor() { this.riwayat = []; }

  kosongkan() { this.riwayat.length = 0; }

  olah(pita, t) {
    const r = this.riwayat;
    let kuat = 0;
    // Dibandingkan dengan keadaan sekitar 25 ms sebelumnya, karena jendela FFT saling tumpang tindih.
    while (r.length > 1 && t - r[1].t >= 0.024) r.shift();
    if (r.length && t - r[0].t >= 0.012) {
      const lalu = r[0].pita;
      for (let i = 0; i < pita.length; i++) {
        const naik = pita[i] - lalu[i];
        if (naik > 0.012) kuat += naik * (i < 10 ? 1.7 : i < 30 ? 1 : 0.8);
      }
    }
    r.push({ t, pita: Float32Array.from(pita) });
    return kuat;
  }
}

export class PembacaTempo {
  constructor() {
    this.amplop = new Float32Array(PANJANG);
    this.kosongkan();
  }

  kosongkan() {
    this.amplop.fill(0);
    this.nomor = -1; // nomor contoh terakhir yang diisi
    this.awal = -1;
    this.hasil = [];
    this.bpm = 0;
    this.yakin = 0;
    this.padat = 0;
  }

  /** @param {number} t detik, harus naik terus. @param {number} kuat kuatnya bunyi baru saat itu */
  tambah(t, kuat) {
    const n = Math.floor(t * LAJU);
    if (this.awal < 0) { this.awal = n; this.nomor = n - 1; }
    if (n - this.nomor > PANJANG) { this.kosongkan(); this.awal = n; this.nomor = n - 1; }
    while (this.nomor < n) this.amplop[++this.nomor % PANJANG] = kuat;
    const di = n % PANJANG;
    if (kuat > this.amplop[di]) this.amplop[di] = kuat;
  }

  get terisi() { return this.awal < 0 ? 0 : Math.min(PANJANG, this.nomor - this.awal + 1); }

  /** Panggil sekitar sekali per detik. Mengembalikan BPM yang sudah stabil, atau 0 kalau belum yakin. */
  hitung() {
    const n = this.terisi;
    if (n < MINIMAL) return 0;
    const x = this.#siapkan(n), padat = this.padat = kepadatan(x);
    const ac = autokorelasi(x, Math.min(n - LAJU, Math.ceil((LAJU * 60 * 8) / BPM_MIN)));
    if (!ac) return this.bpm;

    let terbaik = 0, nilaiTerbaik = -1, jumlah = 0, banyak = 0;
    for (let b = BPM_MIN; b <= BPM_MAKS; b += 0.5) {
      const s = kecocokan(ac, b);
      jumlah += s; banyak++;
      const v = s * kecenderungan(b, padat);
      if (v > nilaiTerbaik) { nilaiTerbaik = v; terbaik = b; }
    }
    // Perhalus: jarak 8 ketukan memberi ketelitian yang jauh lebih baik daripada satu ketukan.
    let halus = terbaik, nilaiHalus = -1;
    for (let b = terbaik * 0.975; b <= terbaik * 1.025; b += 0.05) {
      const s = kecocokan(ac, b, true);
      if (s > nilaiHalus) { nilaiHalus = s; halus = b; }
    }

    const yakin = kecocokan(ac, terbaik) - jumlah / banyak;
    this.#kumpulkan(halus, yakin);
    return this.bpm;
  }

  /**
   * Tiap hitungan memberi satu suara. Tempo yang diumumkan adalah yang suaranya terbanyak sepanjang lagu,
   * jadi satu bagian yang membingungkan (jeda, solo) tidak mengubah hasilnya. Suara lama pelan-pelan pudar.
   */
  #kumpulkan(bpm, yakin) {
    for (const h of this.hasil) h.berat *= 0.985;
    if (yakin > 0.045) {
      const sama = this.hasil.find((h) => Math.abs(h.bpm - bpm) < bpm * 0.03);
      if (sama) { sama.bpm += (bpm - sama.bpm) * 0.25; sama.berat += yakin; sama.banyak++; } else this.hasil.push({ bpm, berat: yakin, banyak: 1 });
    }
    this.hasil = this.hasil.filter((h) => h.berat > 0.01);
    const pilih = this.hasil.filter((h) => h.banyak >= 3).sort((a, b) => b.berat - a.berat)[0];
    if (pilih) { this.bpm = Math.max(BPM_MIN, Math.min(BPM_MAKS, pilih.bpm)); this.yakin = pilih.berat; }
  }

  /** Urutkan isi cincin, buang rata-rata setempat, sisakan bagian yang menonjol saja. */
  #siapkan(n) {
    const x = new Float32Array(n), awal = this.nomor - n + 1;
    for (let i = 0; i < n; i++) x[i] = this.amplop[(awal + i) % PANJANG];
    const lebar = Math.round(LAJU * 0.4);
    const y = new Float32Array(n);
    let jumlah = 0;
    for (let i = 0; i < Math.min(n, lebar); i++) jumlah += x[i];
    for (let i = 0; i < n; i++) {
      const kanan = i + lebar, kiri = i - lebar - 1;
      if (kanan < n && i > 0) jumlah += x[kanan];
      if (kiri >= 0) jumlah -= x[kiri];
      const banyak = Math.min(n - 1, kanan) - Math.max(0, kiri + 1) + 1;
      y[i] = Math.max(0, x[i] - jumlah / banyak);
    }
    // Sedikit dilebarkan (sekitar 30 ms) supaya ketukan yang tidak persis rata tetap bertemu.
    const z = new Float32Array(n);
    for (let i = 0; i < n; i++) z[i] = (y[i] * 2 + (y[i - 1] || 0) + (y[i + 1] || 0)) / 4;
    return z;
  }
}

/** Banyaknya bunyi baru yang jelas per detik: puncak setempat di atas rata-rata, berjarak minimal 70 ms. */
function kepadatan(x) {
  let rata = 0, kuadrat = 0;
  for (const v of x) { rata += v; kuadrat += v * v; }
  rata /= x.length;
  const batas = rata + 0.45 * Math.sqrt(Math.max(0, kuadrat / x.length - rata * rata));
  let banyak = 0, terakhir = -99;
  for (let i = 1; i < x.length - 1; i++) if (x[i] > batas && x[i] >= x[i - 1] && x[i] > x[i + 1] && i - terakhir >= 7) { banyak++; terakhir = i; }
  return (banyak * LAJU) / x.length;
}

function autokorelasi(x, maks) {
  const n = x.length;
  let rata = 0;
  for (let i = 0; i < n; i++) rata += x[i];
  rata /= n;
  let nol = 0;
  for (let i = 0; i < n; i++) { x[i] -= rata; nol += x[i] * x[i]; }
  if (nol < 1e-6) return null;
  const ac = new Float32Array(maks + 2);
  for (let l = 0; l <= maks; l++) {
    let s = 0;
    for (let i = l; i < n; i++) s += x[i] * x[i - l];
    ac[l] = (s / nol) * (n / (n - l));
  }
  return ac;
}

const ambil = (ac, l) => { const i = Math.floor(l), f = l - i; return i + 1 < ac.length ? ac[i] * (1 - f) + ac[i + 1] * f : 0; };

/**
 * Seberapa kuat pola berulang di jarak satu sampai delapan ketukan. Musik berulang per bar, jadi jarak empat dan
 * delapan ketukan ikut menentukan. Itu yang membedakan tempo asli dari pola sinkop yang jaraknya mirip.
 */
function kecocokan(ac, bpm, halus = false) {
  const l = (LAJU * 60) / bpm;
  const bobot = halus ? BOBOT_HALUS : BOBOT;
  let s = 0, w = 0;
  for (let m = 0; m < bobot.length; m++) {
    const di = l * (m + 1);
    if (di + 1 >= ac.length) break;
    // Makin jauh jaraknya makin sedikit contoh yang bisa dibandingkan, jadi bobotnya dikurangi.
    const b = bobot[m] * (1 - di / PANJANG);
    s += ambil(ac, di) * b; w += b;
  }
  return w ? s / w : 0;
}
const BOBOT = [1, 0.95, 0.5, 1.15, 0.3, 0.5, 0.3, 1];
const BOBOT_HALUS = [0.6, 0.8, 0.7, 1, 0.5, 0.7, 0.5, 1];
