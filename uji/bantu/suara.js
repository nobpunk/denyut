// Musik buatan untuk uji, memakai pola tujuh lagu di prototipe. BPM-nya pasti, jadi hasil bacaan bisa dicocokkan.
export const LAGU = [
  { judul: 'Tanah Merah', bpm: 92, k: 'x.....x...x.....', s: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx', b: 'x.....x...x..x..', dasar: 45 },
  { judul: 'Kabut Jam Lima', bpm: 74, k: 'x.........x.....', s: '........x.......', h: '..x...x...x...x.', b: 'x.........x.....', dasar: 50 },
  { judul: 'Bara', bpm: 128, k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...xx', b: '..xx..xx..xx..xx', dasar: 40 },
  { judul: 'Lintas Selatan', bpm: 112, k: 'x...x...x...x.x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x.x.x.x.x.x.x.x.', dasar: 42 },
  { judul: 'Rumah Panggung', bpm: 84, k: 'x.......x.x.....', s: '....x.......x...', h: 'x..xx..xx..xx..x', b: 'x.......x.x.....', dasar: 48 },
  { judul: 'Gerhana', bpm: 100, k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.xxx.', b: 'x.....x.x.....x.', dasar: 38 },
  { judul: 'Ombak Statis', bpm: 120, k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', b: 'x..x..x.x..x..x.', dasar: 45 }
];

let benih = 7;
const acak = () => { benih = (benih * 1103515245 + 12345) & 0x7fffffff; return (benih / 0x7fffffff) * 2 - 1; };

export function rangkai(lagu, detik, sr = 44100, keras = 0.7) {
  const n = Math.floor(detik * sr), out = new Float32Array(n), langkah = 15 / lagu.bpm, kick = [];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const tambah = (at, lama, f) => { const a = Math.floor(at * sr), b = Math.min(n, a + Math.floor(lama * sr)); for (let i = Math.max(0, a); i < b; i++) out[i] += f((i - a) / sr) * keras; };
  for (let st = 0; st * langkah < detik; st++) {
    const at = st * langkah, s = st % 16;
    if (lagu.k[s] === 'x') { kick.push(at); let fase = 0; tambah(at, 0.32, (t) => { const f = t < 0.11 ? 155 * Math.pow(44 / 155, t / 0.11) : 44; fase += (2 * Math.PI * f) / sr; return Math.sin(fase) * 0.95 * Math.exp(-t * 14) * Math.min(1, t / 0.004); }); }
    if (lagu.s[s] === 'x') { let lp = 0; tambah(at, 0.17, (t) => { const w = acak(); lp += (w - lp) * 0.25; return (w - lp) * 0.34 * Math.exp(-t * 26); }); }
    if (lagu.h[s] === 'x') { let lp = 0; tambah(at, 0.05, (t) => { const w = acak(); lp += (w - lp) * 0.6; return (w - lp) * 0.16 * Math.exp(-t * 70); }); }
    if (lagu.b[s] === 'x') { const f = hz(lagu.dasar); tambah(at, langkah * 1.9, (t) => (((t * f) % 1) * 2 - 1) * 0.16 * Math.exp(-t * 3) * Math.min(1, t / 0.004)); }
    if (s === 0) for (const j of [0, 3, 7]) { const f = hz(lagu.dasar + 12 + j); tambah(at, langkah * 16, (t) => (((t * f) % 1) * 2 - 1) * 0.045 * Math.min(1, t / 0.3)); }
  }
  return { suara: out, kick, sr };
}

/** Meniru AnalyserNode (smoothing 0): jendela Blackman, FFT, lalu dB. */
export class Penganalisis {
  constructor(n = 2048) {
    this.n = n; this.re = new Float64Array(n); this.im = new Float64Array(n); this.db = new Float32Array(n / 2);
    this.w = Float64Array.from({ length: n }, (_, i) => 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / n) + 0.08 * Math.cos((4 * Math.PI * i) / n));
    this.balik = new Uint32Array(n); const bit = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bit; b++) if (i & (1 << b)) r |= 1 << (bit - 1 - b); this.balik[i] = r; }
  }
  baca(x, akhir) {
    const { n, re, im } = this;
    for (let i = 0; i < n; i++) { const d = akhir - n + i, j = this.balik[i]; re[j] = (d >= 0 && d < x.length ? x[d] : 0) * this.w[i]; im[j] = 0; }
    for (let uk = 2; uk <= n; uk <<= 1) {
      const h = uk >> 1, sd = (-2 * Math.PI) / uk;
      for (let k = 0; k < h; k++) {
        const c = Math.cos(sd * k), s = Math.sin(sd * k);
        for (let i = k; i < n; i += uk) { const j = i + h, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; }
      }
    }
    for (let k = 0; k < n / 2; k++) { const m = Math.hypot(re[k], im[k]) / n; this.db[k] = m > 0 ? 20 * Math.log10(m) : -Infinity; }
    return this.db;
  }
}
