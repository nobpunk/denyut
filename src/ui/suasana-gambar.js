// Gambar tiap suasana. Tujuh yang pertama dipindahkan dari prototipe (fungsi s0 sampai s6).
// Ukuran W dan H selalu dalam satuan rancangan 1440 x 800, lalu dibesarkan sesuai layar. Jadi tebal garis dan tinggi
// gerakannya terlihat sama di layar 1366 maupun 2560 px.
import { ambilPita } from '../shared/pita.js';

const PUTAR = Math.PI * 2;

export class Pelukis {
  constructor(sm) {
    this.sm = sm; // 48 pita, diisi dari luar
    this.jalanan = 0; // jarak yang sudah ditempuh di Jalan Malam
    this.percik = []; // bara
    this.riak = []; // lingkaran air
    this.debu = []; // debu cahaya
    this.warnaDebu = '#f1dcc0';
    this.main = false; // lagu sedang diputar
    this.pusat = null; // titik tengah gerhana dalam satuan rancangan
    this.besar = true; // mode Cover memakai gerhana yang lebih besar
  }

  sp(u) { return ambilPita(this.sm, u); }

  /**
   * @param {CanvasRenderingContext2D} g @param {number} nomor suasana 0 sampai 6
   * @param {number} t waktu gambar @param {number} p denyut 0 sampai 1 (dikali kekuatan beat)
   * @param {number} pw kekuatan gerak @param {boolean} hit ada ketukan baru @param {number} dt
   */
  gambar(g, W, H, nomor, t, p, pw, hit, dt) {
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
    this['s' + nomor](g, W, H, t, p, pw, hit, dt);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  pendar(g, x, y, r, warna, a) {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, warna); q.addColorStop(1, 'transparent');
    g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
  }

  /** Tanah Merah: bukit yang bergeser mengikuti spektrum. */
  s0(g, W, H, t, p, pw) {
    const x0 = W * 0.5, y0 = H * 0.4, R = H * 0.24 + p * 22;
    this.pendar(g, x0, y0, R * 2.6, '#d9622f', 0.45 + p * 0.25);
    g.fillStyle = '#c65a33'; g.globalAlpha = 0.85; g.beginPath(); g.arc(x0, y0, R, 0, PUTAR); g.fill(); g.globalAlpha = 1;
    const n = Math.ceil((W + 18) / 18) + 1, y = this.garis ??= new Float32Array(256);
    BUKIT.forEach((warna, k) => {
      const dasar = H * (0.5 + k * 0.078);
      for (let i = 0; i < n; i++) {
        const x = i * 18;
        y[i] = dasar - (this.sp(Math.abs(((x / W + k * 0.23) % 2) - 1)) - 0.22) * 150 * pw * (1 - k * 0.07) + Math.sin(x * 0.0042 + k * 1.7 + t * 0.12 * (k + 1)) * 24;
      }
      g.beginPath(); g.moveTo(0, H);
      for (let i = 0; i < n; i++) g.lineTo(i * 18, y[i]);
      g.lineTo((n - 1) * 18, H); g.closePath(); g.fillStyle = warna; g.fill();
      g.strokeStyle = '#ffb98a'; g.lineWidth = 1.2;
      for (let j = 0; j < 4; j++) {
        g.globalAlpha = 0.3 - j * 0.06; g.beginPath();
        for (let i = 0; i < n; i++) g.lineTo(i * 18, y[i] + j * 10 + 1);
        g.stroke();
      }
      g.globalAlpha = 1;
    });
  }

  /** Kabut: hutan pinus, tiap pohon satu pita frekuensi. */
  s1(g, W, H, t, p, pw) {
    HUTAN.forEach(([n, b, a, warna], k) => {
      g.fillStyle = warna; g.beginPath();
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n, x = u * W + Math.sin(j * 9.1) * 12;
        const h = H * (b + 0.12 * Math.abs(Math.sin(j * 3.7 + k)) + (this.sp((u + k * 0.21) % 1) - 0.1) * a * pw), w = h * 0.17 + 7, y = H * (0.94 + k * 0.05);
        g.moveTo(x, y - h);
        for (let q = 1; q <= 6; q++) { g.lineTo(x + w * q / 6, y - h + h * q / 6); g.lineTo(x + w * q / 12, y - h + h * q / 6 - h * 0.025); }
        g.lineTo(x, y);
        for (let q = 6; q >= 1; q--) { g.lineTo(x - w * q / 12, y - h + h * q / 6 - h * 0.025); g.lineTo(x - w * q / 6, y - h + h * q / 6); }
        g.closePath();
      }
      g.fill();
      for (let j = 0; j < 3; j++) this.pendar(g, W * (((j * 0.37 + k * 0.19 + t * 0.008 * (k + 1)) % 1.3) - 0.15), H * (0.74 + k * 0.08), W * 0.26, '#c3cec6', 0.2 + p * 0.12);
    });
  }

  /** Bara: api dari spektrum, percikan tiap ketukan. */
  s2(g, W, H, t, p, pw, hit, dt) {
    this.pendar(g, W * 0.5, H * 1.08, W * 0.62, '#ff5a1c', 0.4 + p * 0.45);
    const q = g.createLinearGradient(0, H * 0.3, 0, H);
    q.addColorStop(0, 'rgba(255,110,30,0)'); q.addColorStop(0.6, 'rgba(255,104,28,.34)'); q.addColorStop(1, 'rgba(255,128,48,.42)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.globalAlpha = 0.55;
    const n = 34, w = W / n;
    for (let j = 0; j <= n; j++) {
      const x = j * w, h = (0.06 + this.sp(Math.abs(j / n * 2 - 1)) * 0.66 * pw) * H * (0.82 + 0.18 * Math.sin(j * 5.1 + t * 2.3)), k = Math.sin(t * 2.6 + j * 1.3) * (12 + h * 0.07);
      g.beginPath(); g.moveTo(x - w * 0.9, H + 4);
      g.bezierCurveTo(x - w * 1.9, H - h * 0.34, x - w * 0.35 - k * 0.6, H - h * 0.52, x + k, H - h);
      g.bezierCurveTo(x + w * 0.45 - k * 0.2, H - h * 0.6, x + w * 1.8, H - h * 0.3, x + w * 0.9, H + 4); g.fill();
    }
    const tambah = hit ? 26 : this.main ? (Math.random() < 0.5 ? 1 : 0) : (this.percik.length < 46 && dt > 0 ? 1 : 0);
    for (let j = 0; j < tambah; j++) this.percik.push({ x: Math.random() * W, y: H * (0.72 + Math.random() * 0.28), vx: (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 260, l: 1, d: 0.3 + Math.random() * 0.5 });
    g.strokeStyle = '#ffc27a';
    this.percik = this.percik.slice(-190).filter((o) => {
      const px = o.x, py = o.y;
      o.x += (o.vx + Math.sin(t * 3 + o.y * 0.02) * 40) * dt; o.y += o.vy * dt; o.l -= o.d * dt;
      g.globalAlpha = Math.max(0, o.l) * 0.9; g.lineWidth = 1 + o.l * 2;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px - o.vx * 0.03, py - o.vy * 0.035); g.stroke();
      return o.l > 0.02;
    });
  }

  /** Jalan Malam: garis lampu jalan, melaju lebih cepat saat bas naik. */
  s3(g, W, H, t, p, pw) {
    const vx = W * 0.52, vy = H * 0.4;
    this.pendar(g, vx, vy, W * 0.42, '#d58a55', 0.3 + p * 0.25);
    const gr = g.createLinearGradient(0, vy - 30, 0, H);
    gr.addColorStop(0, 'rgba(7,10,14,0)'); gr.addColorStop(0.28, 'rgba(7,10,14,.72)'); gr.addColorStop(1, 'rgba(7,10,14,.8)');
    g.fillStyle = gr; g.fillRect(0, vy - 30, W, H - vy + 30); g.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 44; j++) {
      const a = (j / 43 * 2 - 1) * 1.25 + Math.sin(j * 7.3) * 0.02;
      if (Math.abs(a) < 0.1) continue;
      const v = this.sp(Math.abs(a) / 1.3);
      g.strokeStyle = a < 0 ? '#ffe2b4' : '#ff4a2a';
      for (let m = 0; m < 3; m++) {
        const z = (this.jalanan * (0.7 + (j % 5) * 0.12) + j * 0.377 + m / 3) % 1, u = a < 0 ? z : 1 - z, s1 = u * u * u, s2 = Math.pow(Math.min(1.15, u + 0.13 + v * 0.16 * pw), 3);
        g.beginPath(); g.moveTo(vx + a * W * 0.75 * s1, vy + (H - vy + 40) * s1); g.lineTo(vx + a * W * 0.75 * s2, vy + (H - vy + 40) * s2);
        g.lineWidth = 2 + 26 * s2; g.globalAlpha = 0.07 + p * 0.07; g.stroke();
        g.lineWidth = 0.8 + 6 * s2; g.globalAlpha = Math.min(0.95, 0.25 + v * 0.8); g.stroke();
      }
    }
  }

  /** Air Pasang: cahaya jendela goyang di air, riak tiap ketukan. */
  s4(g, W, H, t, p, pw, hit, dt) {
    const hy = H * 0.54;
    g.fillStyle = 'rgba(28,17,9,.55)'; g.fillRect(0, hy, W, H - hy);
    this.pendar(g, W * 0.4, hy, W * 0.45, '#eab468', 0.32 + p * 0.12);
    const low = this.sp(0.08); g.fillStyle = '#ffcb6e';
    [0.18, 0.3, 0.44].forEach((u, k) => {
      for (let y = hy + 6; y < H; y += 9) {
        const f = (y - hy) / (H - hy), w = 54 + f * 70, o = Math.sin(y * 0.055 + t * 2.1 + k) * (5 + (low * 70 * pw + p * 26) * f);
        g.globalAlpha = (1 - f) * 0.5; g.fillRect(W * u - w / 2 + o, y, w * (0.7 + 0.3 * Math.sin(y * 0.3 + t * 3)), 4.5);
      }
    });
    g.strokeStyle = '#ffe2ae';
    for (let j = 0; j < 30; j++) {
      const f = j / 29, y = hy + (H - hy) * Math.pow(f, 1.4) + 4, v = this.sp(f);
      g.globalAlpha = 0.1 + v * 0.42; g.lineWidth = 1 + f * 2.4; g.beginPath();
      for (let x = 0; x <= W + 24; x += 24) {
        const yy = y + Math.sin(x * (0.022 - f * 0.012) + t * (1.4 - f * 0.6) + j * 2.1) * (2 + (v * 34 * pw + p * 8) * f);
        if (Math.sin(x * 0.011 + j * 4.3 + t * 0.3) > -0.25) g.lineTo(x, yy); else g.moveTo(x, yy);
      }
      g.stroke();
    }
    if (hit) this.riak.push({ x: W * (0.08 + Math.random() * 0.84), y: hy + (H - hy) * (0.2 + Math.random() * 0.7), r: 8, a: 0.8 });
    g.lineWidth = 2;
    this.riak = this.riak.slice(-24).filter((o) => {
      o.r += 190 * dt; o.a -= 0.55 * dt;
      for (let k = 0; k < 3; k++) { g.globalAlpha = Math.max(0, o.a - k * 0.2); g.beginPath(); g.ellipse(o.x, o.y, Math.max(1, o.r - k * 22), Math.max(1, (o.r - k * 22) * 0.26), 0, 0, PUTAR); g.stroke(); }
      return o.a > 0;
    });
  }

  /** Gerhana: panjang sinar korona mengikuti spektrum. */
  s5(g, W, H, t, p, pw) {
    const x = this.pusat?.x ?? W * 0.5, y = this.pusat?.y ?? H * 0.47;
    const R = (this.besar ? Math.min(H * 0.385, W * 0.4, 520) : Math.min(H * 0.29, W * 0.4, W < 1100 ? 190 : 420)) * (1 + p * 0.03);
    this.pendar(g, x, y, R * 2.7, '#b98f60', 0.45 + p * 0.3);
    const q = g.createRadialGradient(x, y, R * 0.98, x, y, R + H * 0.5);
    q.addColorStop(0, 'rgba(255,240,214,.95)'); q.addColorStop(0.3, 'rgba(246,212,166,.62)'); q.addColorStop(1, 'rgba(200,150,100,0)');
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = q; g.lineWidth = 3; g.globalAlpha = 0.8;
    for (let j = 0; j < 260; j++) {
      const a = j / 260 * PUTAR, u = Math.abs(((j / 32.5 + 0.25) % 2) - 1), l = R + 26 + (this.sp(u * 0.8) * H * 0.5 * pw + p * 34) * (0.55 + 0.45 * Math.sin(j * 12.9 + t * 0.6)), c = Math.cos(a), s = Math.sin(a);
      g.beginPath(); g.moveTo(x + c * R, y + s * R); g.lineTo(x + c * l, y + s * l); g.stroke();
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#070606';
    g.beginPath(); g.arc(x, y, R, 0, PUTAR); g.fill(); g.strokeStyle = '#fff0d8'; g.lineWidth = 2.5 + p * 5; g.stroke();
    this.pendar(g, x + Math.cos(-0.8) * R, y + Math.sin(-0.8) * R, 50 + p * 110, '#fff6e6', 0.9);
  }

  /** Cover Hidup: wallpapernya digambar WebGL. Di atasnya hanya debu cahaya yang terangkat nada tinggi dan terdorong ketukan. */
  s7(g, W, H, t, p, pw, hit, dt) {
    g.globalCompositeOperation = 'lighter';
    if (this.debu.length < 70) this.debu.push({ x: Math.random() * W, y: Math.random() * H, r: 0.7 + Math.random() * 2.2, f: Math.random() * 7, v: 0.4 + Math.random() });
    for (const o of this.debu) {
      const tinggi = this.sp(0.55 + (o.f % 1) * 0.4);
      o.y -= dt * o.v * (9 + tinggi * 70 * pw + p * 60); o.x += dt * Math.sin(t * 0.6 + o.f * 3) * 12;
      if (o.y < -10) { o.y = H + 10; o.x = Math.random() * W; }
      g.globalAlpha = (0.16 + 0.3 * tinggi + p * 0.22) * (0.55 + 0.45 * Math.sin(t * 1.7 + o.f * 5)); g.fillStyle = o.f % 2 < 1 ? '#fff1dc' : this.warnaDebu;
      g.beginPath(); g.arc(o.x, o.y, o.r * (1 + p * 0.7), 0, PUTAR); g.fill();
    }
  }

  /** Video: videonya sudah bergerak sendiri, jadi hanya diberi debu cahaya tipis yang mengikuti ketukan. */
  s8(g, W, H, t, p, pw, hit, dt) { this.s7(g, W, H, t, p, pw * 0.6, hit, dt); }

  // Kota Malam. Titik hujan di depan gedung, tanpa menggeser foto atau mengubah bentuknya.
  s9(g, W, H, t, p, pw) {
    const lapis = this.hujan ??= Array.from({ length: 145 }, () => ({
      x: Math.random(), y: Math.random(), z: Math.random(), f: Math.random() * PUTAR
    }));
    g.globalCompositeOperation = 'lighter';
    this.pendar(g, W * .56, H * .49, H * .68, this.warnaDebu, .055 + p * .12);
    g.strokeStyle = '#c7efff';
    for (const h of lapis) {
      const y = ((h.y + t * (.22 + h.z * .46)) % 1) * H;
      const x = h.x * W - y * .09 + Math.sin(t + h.f) * 4;
      const panjang = 3 + 14 * h.z;
      g.globalAlpha = (.025 + .075 * h.z + .045 * this.sp(h.x) * pw) * (.75 + .25 * Math.sin(t * 2 + h.f));
      g.lineWidth = .45 + .6 * h.z;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - panjang * .09, y + panjang); g.stroke();
    }
  }

  /** Ombak: garis laut, tiap baris satu pita frekuensi. */
  s6(g, W, H, t, p, pw) {
    g.lineCap = 'butt';
    for (let j = 0; j < 38; j++) {
      const v = this.sp(j / 37), y0 = (j + 0.5) / 38 * H;
      g.strokeStyle = j % 9 === 4 ? '#d9dfc8' : '#4fa79b'; g.globalAlpha = 0.2 + v * 0.55; g.lineWidth = 3 + v * 7 * pw; g.beginPath();
      for (let x = -20; x <= W + 20; x += 20) g.lineTo(x, y0 + Math.sin(x * 0.0055 + j * 0.3 + t * 0.7) * (12 + v * 80 * pw) + Math.sin(x * 0.014 - t * 0.9 + j * 0.16) * (5 + p * 24));
      g.stroke();
    }
    g.fillStyle = '#e2603a'; g.globalAlpha = 0.9; g.beginPath(); g.arc(W * 0.31, H * 0.17, 26 + p * 16, 0, PUTAR); g.fill();
  }
}

const BUKIT = ['#7a2717', '#672112', '#541a10', '#43150d', '#32100a', '#230c08', '#160806'];
const HUTAN = [[64, 0.2, 0.3, '#4a605b'], [44, 0.13, 0.34, '#2f423f'], [28, 0.06, 0.38, '#172321']];

/** Grafik suara kecil di panel Suasana. */
export function gambarGrafik(g, W, H, sm, warna) {
  g.clearRect(0, 0, W, H); g.fillStyle = warna;
  const n = 30, w = W / n;
  for (let j = 0; j < n; j++) { const h = 3 + ambilPita(sm, j / n) * (H - 4); g.fillRect(j * w + 1, H - h, w - 2.5, h); }
}
