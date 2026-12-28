// Cahaya tepi, digambar WebGL: satu shader untuk pendarnya dan satu untuk percikannya.
// Bas menyala di tengah bawah, nada tinggi di tengah atas. Warnanya dari cover dan mengalir keliling layar:
// ketukan mendorongnya maju, bagian lagu yang tenang membiarkannya hanyut.
import { lingkaranWarna } from '../shared/warna.js';

const WARNA = 48, PITA = 48, PERCIK = 160;

const TITIK = `#version 300 es
in vec2 a; out vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

const PENDAR = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec2 uUkuran; uniform sampler2D uPita, uWarna, uWarnaLama;
uniform float uCampur, uPutar, uDenyut, uTerang, uTebal, uT;

float pita(float u) { u = clamp(u, 0., 1.) * .9; float s = 0.; for (int i = -3; i <= 3; i++) s += texture(uPita, vec2((clamp(u + float(i) * .017, 0., 1.) * 47. + .5) / 48., .5)).r * (4. - abs(float(i))); return s / 16.; }
vec3 warna(float d) { d += uPutar; return mix(texture(uWarnaLama, vec2(d, .5)).rgb, texture(uWarna, vec2(d, .5)).rgb, uCampur); }

// Satu sisi layar. jarak = dari tepi ke dalam, k = letak di keliling (0 dan 1 = tengah bawah).
void sisi(float jarak, float k, inout vec3 cahaya, inout float tutup) {
  if (jarak > 225. * uTebal) return;
  float u = k < .5 ? k * 2. : (1. - k) * 2., n = pita(u);
  // Jumlah gelombangnya bilangan bulat, supaya bertemu mulus di tengah bawah tempat keliling dimulai dan berakhir.
  float riak = .93 + .09 * sin(k * 6.2831853 * 13. + uT * 2.3) + .08 * sin(k * 6.2831853 * 7. - uT * 1.7);
  float daya = n + uDenyut * (.56 - .23 * u);
  float skala = riak * uTebal * (.5 + uTerang * .72);
  float jar = jarak / max(.1, skala);
  // Garis inti dan dua lapisan pendar. Ketukan memperlebar cahaya di bagian bas.
  float inti = 1. - smoothstep(.3, 5.8 + daya * 6., jar);
  float pendar = exp(-jar / (6.8 + daya * 10.));
  float kabut = exp(-jar / (12. + daya * 22.)) * (1. - smoothstep(110., 150., jar));
  vec3 w = warna(k);
  w = clamp(mix(vec3(dot(w,vec3(.299,.587,.114))),w,1.52),0.,1.);
  float tenaga = uTerang * (1. + .47 * daya);
  float sinar = (pendar * .88 + kabut * .39) * tenaga;
  cahaya += w * sinar + mix(w, vec3(1.,.98,.9),.63) * inti * tenaga * .86;
  tutup = 1. - (1. - tutup) * (1. - min(1., sinar * .91 + inti * tenaga * .8));
}

void main() {
  vec2 p = v * uUkuran; float W = uUkuran.x, H = uUkuran.y, kel = 2. * (W + H);
  vec3 c = vec3(0.); float a = 0.;
  float x = p.x - W * .5;
  sisi(p.y, x >= 0. ? x / kel : 1. + x / kel, c, a);                  // bawah
  sisi(W - p.x, (W * .5 + p.y) / kel, c, a);                          // kanan
  sisi(H - p.y, (W * .5 + H + (W - p.x)) / kel, c, a);                // atas
  sisi(p.x, (W * 1.5 + H + (H - p.y)) / kel, c, a);                   // kiri
  // Warna boleh sedikit melebihi penutupnya: itulah yang membuatnya bercahaya, bukan sekadar cat transparan.
  o = vec4(min(c, vec3(min(1., a * 1.3))), a);
}`;

const TITIK_PERCIK = `#version 300 es
in vec4 b; in vec3 w; uniform vec2 uUkuran; uniform float uPiksel; out vec4 c;
void main() { gl_Position = vec4(b.xy / uUkuran * 2. - 1., 0., 1.); gl_PointSize = max(1.5, b.z * uPiksel * 2.); c = vec4(w, b.w); }`;
const PERCIKAN = `#version 300 es
precision mediump float; in vec4 c; out vec4 o; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = (1. - smoothstep(.0, .95, d)) * c.a; o = vec4(mix(c.rgb,vec3(1.),.52) * a, a); }`;

const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export class CahayaTepi {
  constructor(kanvas, sm) {
    this.kanvas = kanvas; this.sm = sm; this.percik = []; this.sisa = 0; this.sidik = ''; this.putar = 0; this.dorong = 0; this.campur = 1;
    this.byte = new Uint8Array(PITA); this.data = new Float32Array(PERCIK * 7);
    this.#mulai();
    kanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.siap = false; });
    kanvas.addEventListener('webglcontextrestored', () => { this.sidik = ''; this.#mulai(); });
  }

  #mulai() {
    const gl = this.gl = this.kanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) { console.error('cahaya tepi: WebGL tidak tersedia'); return; }
    const program = (titik, piksel, nama) => {
      const p = gl.createProgram();
      for (const [jenis, isi] of [[gl.VERTEX_SHADER, titik], [gl.FRAGMENT_SHADER, piksel]]) { const s = gl.createShader(jenis); gl.shaderSource(s, isi); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('cahaya tepi: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      gl.linkProgram(p);
      return { p, u: Object.fromEntries(nama.map((n) => [n, gl.getUniformLocation(p, n)])) };
    };
    this.pendar = program(TITIK, PENDAR, ['uUkuran', 'uPita', 'uWarna', 'uWarnaLama', 'uCampur', 'uPutar', 'uDenyut', 'uTerang', 'uTebal', 'uT']);
    this.titik = program(TITIK_PERCIK, PERCIKAN, ['uUkuran', 'uPiksel']);

    this.vaoLayar = gl.createVertexArray(); gl.bindVertexArray(this.vaoLayar);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(this.pendar.p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

    this.vaoPercik = gl.createVertexArray(); gl.bindVertexArray(this.vaoPercik);
    this.isiPercik = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.isiPercik); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const b = gl.getAttribLocation(this.titik.p, 'b'), w = gl.getAttribLocation(this.titik.p, 'w');
    gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(w); gl.vertexAttribPointer(w, 3, gl.FLOAT, false, 28, 16);

    const tekstur = (ulang) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, n] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, ulang ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, n); return t; };
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.tPita = tekstur(false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, PITA, 1, 0, gl.RED, gl.UNSIGNED_BYTE, this.byte);
    this.tWarna = [tekstur(true), tekstur(true)];
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.siap = true;
  }

  #siapkanWarna(palet) {
    const sidik = palet.join();
    if (this.sidik === sidik) return;
    const { gl } = this, pertama = !this.sidik;
    this.sidik = sidik;
    this.lingkaran = lingkaranWarna(palet, WARNA).map(rgb);
    this.tWarna.reverse(); // yang lama tetap dipakai sampai pergantiannya selesai
    const isi = new Uint8Array(this.lingkaran.flatMap((w) => [...w, 255]));
    for (const t of pertama ? this.tWarna : [this.tWarna[0]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WARNA, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, isi); }
    this.campur = pertama ? 1 : 0;
  }

  bersihkan() { if (this.siap) { this.gl.clearColor(0, 0, 0, 0); this.gl.clear(this.gl.COLOR_BUFFER_BIT); } }

  /** @param {{ w: number, h: number, piksel: number, t: number, dt: number, p: number, palet: string[], terang: number, tebal: number, hit: boolean, laju: number }} s w dan h dalam satuan rancangan */
  gambar({ w: W, h: H, piksel, t, dt, p, palet, terang, tebal, hit, laju }) {
    if (!this.siap) return;
    const { gl } = this;
    gl.viewport(0, 0, this.kanvas.width, this.kanvas.height);
    this.bersihkan();
    if (terang < 0.02) { this.percik.length = 0; return; }
    this.#siapkanWarna(palet);
    if (hit) this.dorong = Math.min(0.5, this.dorong + 0.13);
    this.dorong *= Math.exp(-dt * 2.6);
    this.putar = (this.putar + dt * laju * (0.012 + this.dorong * 0.42)) % 1;
    this.campur = !dt || palet.length === 1 ? 1 : Math.min(1, this.campur + dt / 1.1);

    for (let i = 0; i < PITA; i++) this.byte[i] = Math.max(0, Math.min(255, this.sm[i] * 235));
    const u = this.pendar.u;
    gl.useProgram(this.pendar.p); gl.bindVertexArray(this.vaoLayar);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tPita); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PITA, 1, gl.RED, gl.UNSIGNED_BYTE, this.byte);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tWarna[0]); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tWarna[1]);
    gl.uniform1i(u.uPita, 0); gl.uniform1i(u.uWarna, 1); gl.uniform1i(u.uWarnaLama, 2);
    gl.uniform2f(u.uUkuran, W, H); gl.uniform1f(u.uCampur, this.campur); gl.uniform1f(u.uPutar, this.putar); gl.uniform1f(u.uDenyut, p); gl.uniform1f(u.uTerang, terang); gl.uniform1f(u.uTebal, tebal); gl.uniform1f(u.uT, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);

    this.#percikan(W, H, piksel, dt, terang, hit, laju);
  }

  #percikan(W, H, piksel, dt, terang, hit, laju) {
    const { gl } = this, keliling = 2 * (W + H);
    // Letak di keliling, dan arah ke dalam layar. Sumbu y ke atas, seperti di shader.
    const letak = (d) => { let q = d; if (q < W / 2) return [W / 2 + q, 0, 0, 1]; q -= W / 2; if (q < H) return [W, q, -1, 0]; q -= H; if (q < W) return [W - q, H, 0, -1]; q -= W; if (q < H) return [0, H - q, 1, 0]; return [q - H, 0, 0, 1]; };
    this.sisa += laju * dt * 95;
    const jumlah = Math.floor(this.sisa);
    this.sisa -= jumlah;
    for (let j = 0; j < jumlah + (hit ? 26 : 0); j++) {
      const d = Math.random() * keliling, [x, y, ax, ay] = letak(d), s = j < jumlah ? 10 + Math.random() * 40 : 35 + Math.random() * 90;
      this.percik.push({ x, y, vx: ax * s + (Math.random() - 0.5) * 60, vy: ay * s + (Math.random() - 0.5) * 60, l: 1, r: 0.8 + Math.random() * 1.7, w: Math.random() < 0.45 ? [255, 243, 222] : this.lingkaran[Math.floor(((d / keliling + this.putar) % 1) * WARNA)] });
    }
    if (!this.percik.length) return;
    let n = 0;
    this.percik = this.percik.slice(-PERCIK).filter((o) => {
      o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= 1 - dt * 0.8; o.vy *= 1 - dt * 0.8; o.l -= dt * 0.85;
      if (o.l <= 0) return false;
      this.data.set([o.x, o.y, o.r + o.l * 1.3, Math.min(1, o.l * 1.75 * terang), o.w[0] / 255, o.w[1] / 255, o.w[2] / 255], n++ * 7);
      return true;
    });
    if (!n) return;
    gl.useProgram(this.titik.p); gl.bindVertexArray(this.vaoPercik); gl.bindBuffer(gl.ARRAY_BUFFER, this.isiPercik); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, n * 7));
    gl.uniform2f(this.titik.u.uUkuran, W, H); gl.uniform1f(this.titik.u.uPiksel, piksel);
    gl.drawArrays(gl.POINTS, 0, n);
  }
}
