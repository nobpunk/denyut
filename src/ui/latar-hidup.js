// Wallpaper hidup: cover lagu dijadikan kain cair yang mengalir pelan, bernapas mengikuti bas, dan meleleh ke cover berikutnya saat lagu berganti.
// Digambar WebGL pada resolusi kecil lalu dibesarkan. Hasilnya memang lembut, jadi tidak terlihat bedanya dan kartu grafis tetap santai.

const TITIK = `#version 300 es
in vec2 a; out vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

const PIKSEL = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D uLama, uLamaLembut, uBaru, uBaruLembut;
uniform float uGanti, uT, uDenyut, uBas, uTengah, uTinggi, uTajam, uTeks;
uniform vec2 uUkuran; uniform vec3 uSatu, uDua;

float acak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float halus(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(acak(i), acak(i + vec2(1, 0)), f.x), mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), f.x), f.y); }
float awan(vec2 p) { float s = 0., b = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 4; i++) { s += b * halus(p); p = m * p; b *= .5; } return s / .9375; }
vec2 cermin(vec2 u) { return 1. - abs(mod(u, 2.) - 1.); }
vec3 ambil(sampler2D tajam, sampler2D lembut, vec2 u, float t) { u = cermin(u); return mix(texture(lembut, u).rgb, texture(tajam, u).rgb, t); }

void main() {
  float asp = uUkuran.x / uUkuran.y;
  vec2 c = v - .5; c.y /= asp;
  // Napas pelan ditambah dorongan kecil tiap ketukan.
  c *= mix(.98, .86, uTajam) - .03 * uBas - .035 * uDenyut;
  c += vec2(sin(uT * .083), cos(uT * .071)) * .03;

  // Lipatan kain: gangguan di dalam gangguan.
  vec2 q = vec2(awan(c * 2.3 + vec2(0., uT * .055)), awan(c * 2.3 + vec2(5.2, -uT * .048)));
  vec2 r = vec2(awan(c * 2.7 + 2.6 * q + vec2(1.7, 9.2) + uT * .037), awan(c * 2.7 + 2.6 * q + vec2(8.3, 2.8) - uT * .032));
  float kuat = mix(.5, .27, uTajam) * (1. + .5 * uBas + .3 * uDenyut);
  vec2 u = c + (r - .5) * kuat + .5;

  float pusat = smoothstep(.75, .12, length(c * vec2(1., asp * .8)));
  float jelas = uTajam * mix(.3, .92, pusat);
  vec3 lama = ambil(uLama, uLamaLembut, u, jelas), baru = ambil(uBaru, uBaruLembut, u, jelas);

  // Ganti lagu: cover lama meleleh dari atas ke bawah mengikuti pola lipatannya.
  float batas = r.x * .62 + (1. - v.y) * .3;
  float leleh = smoothstep(batas - .16, batas + .16, uGanti * 1.32 - .16);
  vec3 w = mix(lama, baru, leleh);
  w += uSatu * .5 * exp(-pow((uGanti * 1.32 - .16 - batas) * 9., 2.)) * step(.001, uGanti) * step(uGanti, .999);

  // Kilau di punggung lipatan, dan pantulan warna cover yang terangkat nada tengah dan tinggi.
  float lipat = (q.x - r.y) * 1.5 + (r.x - .5);
  w *= 1. + lipat * mix(.5, .72, uTajam);
  float sorot = pow(max(0., awan(c * 1.6 + q * 1.4 - uT * .03) - .5) * 2., 2.);
  w += uDua * sorot * (.1 + .42 * uTengah) * .5 + uSatu * pow(max(0., lipat), 3.) * (.25 + 1.1 * uTinggi) * .55;
  w *= 1. + .2 * uDenyut * pusat;

  w = mix(vec3(dot(w, vec3(.299, .587, .114))), w, 1.12);
  w *= 1. - .42 * smoothstep(.32, .95, length((v - .5) * vec2(1.15, 1.)));
  // Bayangan lembut di belakang jam dan lirik, supaya teks tetap terbaca di atas bagian cover yang terang.
  w *= 1. - .34 * smoothstep(.62, .0, length((v - vec2(.5, .83)) * vec2(1.5, 2.1)));
  w *= 1. - .4 * uTeks * smoothstep(.5, .05, length((v - vec2(.59, .47)) * vec2(1.25, 1.9)));
  w += (acak(v * uUkuran + fract(uT) * 61.) - .5) * .022;
  o = vec4(max(w, 0.), 1.);
}`;

const kanvas2d = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

export class LatarHidup {
  constructor(kanvas) {
    this.kanvas = kanvas;
    this.id = null;
    this.ganti = 1;
    this.siap = false;
    this.#mulai();
    // Driver kartu grafis bisa dimulai ulang kapan saja. Gambarnya disusun lagi setelah itu.
    kanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.siap = false; });
    kanvas.addEventListener('webglcontextrestored', () => { this.#mulai(); if (this.gambarTerakhir) this.#isi(this.gambarTerakhir, true); });
  }

  #mulai() {
    const gl = this.gl = this.kanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, desynchronized: false });
    if (!gl) return;
    const buat = (jenis, isi) => { const s = gl.createShader(jenis); gl.shaderSource(s, isi); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    try { gl.attachShader(prog, buat(gl.VERTEX_SHADER, TITIK)); gl.attachShader(prog, buat(gl.FRAGMENT_SHADER, PIKSEL)); } catch (e) { console.warn('latar hidup: ' + e.message); return; }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['uLama', 'uLamaLembut', 'uBaru', 'uBaruLembut', 'uGanti', 'uT', 'uDenyut', 'uBas', 'uTengah', 'uTinggi', 'uTajam', 'uTeks', 'uUkuran', 'uSatu', 'uDua'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    this.tekstur = Array.from({ length: 4 }, () => this.#tekstur([20, 16, 13, 255]));
    ['uLama', 'uLamaLembut', 'uBaru', 'uBaruLembut'].forEach((n, i) => gl.uniform1i(this.u[n], i));
    this.siap = true;
  }

  #tekstur(warna) {
    const { gl } = this, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(warna));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** @param {HTMLImageElement} gambar cover lagu */
  pasang(id, gambar) { if (id === this.id) return; this.id = id; this.gambarTerakhir = gambar; if (this.siap) this.#isi(gambar, false); }

  #isi(gambar, langsung) {
    const { gl } = this, tajam = kanvas2d(512), lembut = kanvas2d(96), g = tajam.getContext('2d'), k = lembut.getContext('2d'), s = Math.min(gambar.naturalWidth, gambar.naturalHeight);
    const sx = (gambar.naturalWidth - s) / 2, sy = (gambar.naturalHeight - s) / 2;
    g.imageSmoothingQuality = 'high'; g.filter = 'blur(1.2px)'; g.drawImage(gambar, sx, sy, s, s, 0, 0, 512, 512);
    k.imageSmoothingQuality = 'high'; k.filter = 'blur(6px)'; k.drawImage(gambar, sx, sy, s, s, -10, -10, 116, 116);
    // Yang tadinya baru menjadi lama, lalu cover berikutnya mengisi tempatnya.
    this.tekstur = [this.tekstur[2], this.tekstur[3], this.tekstur[0], this.tekstur[1]];
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    [[2, tajam], [3, lembut]].forEach(([i, c]) => { gl.bindTexture(gl.TEXTURE_2D, this.tekstur[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    this.ganti = langsung ? 1 : 0;
  }

  /** @param {{ t: number, dt: number, p: number, bas: number, tengah: number, tinggi: number, tajam: number, teks: number, palet: string[], lebar: number, tinggiLayar: number, mutu: number }} s */
  gambar(s) {
    if (!this.siap) return;
    const { gl, u } = this, W = Math.round((s.tajam > 0.5 ? 1152 : 560) * s.mutu), H = Math.round((W * s.tinggiLayar) / s.lebar);
    if (this.kanvas.width !== W || this.kanvas.height !== H) { this.kanvas.width = W; this.kanvas.height = H; }
    this.ganti = Math.min(1, this.ganti + s.dt / 1.6);
    gl.viewport(0, 0, W, H);
    this.tekstur.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform1f(u.uGanti, this.ganti); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uDenyut, s.p); gl.uniform1f(u.uBas, s.bas); gl.uniform1f(u.uTengah, s.tengah); gl.uniform1f(u.uTinggi, s.tinggi); gl.uniform1f(u.uTajam, s.tajam); gl.uniform1f(u.uTeks, s.teks);
    gl.uniform2f(u.uUkuran, W, H); gl.uniform3fv(u.uSatu, rgb(s.palet[0])); gl.uniform3fv(u.uDua, rgb(s.palet[1]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  get sedangGanti() { return this.siap && this.ganti < 1; }
}
