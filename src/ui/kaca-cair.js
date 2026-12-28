// Kaca cair: semua panel kaca dan pulau digambar di satu kanvas WebGL, di belakang tulisan dan tombolnya.
//
// Tiap bentuk adalah kotak bersudut bulat yang dihitung per piksel sebagai jarak ke tepinya. Dari jarak itu didapat semuanya:
// tepi yang membengkokkan latar seperti lensa tebal, garis cahaya di pinggirnya, bayangan, dan bentuk yang saling menyatu
// seperti tetesan air kalau berdekatan. Latarnya (wallpaper, video, dan gambar suasana) disalin sekali per gambar ke tekstur
// kecil yang punya beberapa tingkat keburaman, jadi kaca buram tidak perlu dihitung ulang di setiap panel.

const MAKS = 4; // bentuk yang bisa saling menyatu dalam satu kelompok

const SUDUT_PENUH = `#version 300 es
in vec2 a; out vec2 uv; void main() { uv = a; gl_Position = vec4(a * 2. - 1., 0., 1.); }`;

const SALIN = `#version 300 es
precision mediump float;
uniform sampler2D uDasar, uAdegan; uniform vec4 uPotong; uniform float uGelap; uniform vec3 uHitam;
in vec2 uv; out vec4 c;
void main() {
  vec3 d = mix(texture(uDasar, uv * uPotong.xy + uPotong.zw).rgb, uHitam, uGelap);
  vec4 s = texture(uAdegan, uv);
  c = vec4(s.rgb + d * (1. - s.a), 1.);
}`;

const SUDUT_BIDANG = `#version 300 es
in vec2 a; uniform vec4 uBidang; uniform vec2 uUkuran;
void main() { vec2 p = (uBidang.xy + a * uBidang.zw) / uUkuran * 2. - 1.; gl_Position = vec4(p.x, -p.y, 0., 1.); }`;

const KACA = `#version 300 es
precision highp float;
const int N = ${MAKS};
uniform sampler2D uLatar;
uniform vec2 uUkuran;
uniform float uS, uBevel, uLebur, uAdaLatar, uDenyut, uRingan;
uniform int uJumlah;
uniform vec4 uKotak[N]; // tengah x, tengah y, setengah lebar, setengah tinggi
uniform vec4 uSifat[N]; // jari-jari sudut, hitam, tampak, pekat
uniform vec3 uMouse;    // x, y, kuat
uniform vec3 uAksen, uDua;
out vec4 keluar;

float kotak(vec2 p, vec4 k, float r) { vec2 q = abs(p - k.xy) - k.zw + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float satukan(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float bentuk(vec2 p) {
  float d = kotak(p, uKotak[0], uSifat[0].x);
  for (int i = 1; i < uJumlah; i++) d = satukan(d, kotak(p, uKotak[i], uSifat[i].x), uLebur);
  return d;
}
vec3 sifat(vec2 p) {
  vec3 j = vec3(0.); float w = 0.;
  for (int i = 0; i < uJumlah; i++) { float b = exp(-clamp(kotak(p, uKotak[i], uSifat[i].x), -24. * uS, 60. * uS) / (5. * uS)); j += uSifat[i].yzw * b; w += b; }
  return j / w;
}
vec3 ambil(vec2 p, float tingkat) { return textureLod(uLatar, p / uUkuran, tingkat).rgb; }
float terang(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float acak(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

const vec2 TITIK[8] = vec2[8](vec2(.35, .06), vec2(-.21, .45), vec2(-.41, -.44), vec2(.31, -.62), vec2(.78, .26), vec2(.06, .88), vec2(-.92, .12), vec2(-.16, -.95));

void main() {
  vec2 p = vec2(gl_FragCoord.x, uUkuran.y - gl_FragCoord.y);
  float d = bentuk(p);
  vec3 sf = sifat(p);
  float hitam = sf.x, tampak = sf.y, pekat = sf.z, isi = smoothstep(.7, -.7, d), luar = max(d, 0.);

  // Bayangan jatuh ke bawah. Di sekitar pulau ada sedikit cahaya aksen yang menyala tiap ketukan.
  float jatuh = bentuk(p - vec2(0., 9. * uS)), bayang = smoothstep(44. * uS, -16. * uS, jatuh); bayang *= bayang * .46;
  vec3 pendar = uAksen * hitam * (.05 + .34 * uDenyut) * exp(-luar / (9. * uS)) * (1. - isi);
  if (isi <= 0.) { keluar = vec4(pendar, bayang) * tampak; return; }

  float dalam = -d, u = clamp(dalam / uBevel, 0., 1.), lengkung = (1. - u) * (1. - u) * (1. - u * .5);
  vec2 n = vec2(bentuk(p + vec2(1., 0.)) - bentuk(p - vec2(1., 0.)), bentuk(p + vec2(0., 1.)) - bentuk(p - vec2(0., 1.))); n /= max(length(n), 1e-4);
  vec2 lampu = normalize(vec2(-.5, -.86)); float arah = dot(n, lampu);

  vec3 kaca = vec3(.05, .046, .043);
  if (uAdaLatar > .5) {
    // Tepi kaca tebal membelokkan cahaya jauh ke luar, bagian tengahnya hampir lurus. Merah dan biru dibelokkan sedikit berbeda.
    vec2 geser = n * lengkung * 62. * uS; float jari = mix(9., 2.2, lengkung) * uS, tingkat = mix(2.6, .9, lengkung);
    kaca = vec3(0.);
    if (uRingan > .5) kaca = ambil(p + geser, 3.4);
    else {
      for (int i = 0; i < 8; i++) { vec2 o = p + TITIK[i] * jari; kaca += vec3(ambil(o + geser * 1.14, tingkat).r, ambil(o + geser, tingkat).g, ambil(o + geser * .86, tingkat).b); }
      kaca *= .125;
    }
    float l = terang(kaca); kaca = max(mix(vec3(l), kaca, 1.38), 0.) * 1.08;
    // Latar terang membuat tulisan krem sulit dibaca, jadi kacanya menggelap sendiri di atasnya.
    pekat = min(.9, pekat + smoothstep(.2, .62, terang(ambil(p, 5.5))) * .34);
    kaca = mix(kaca, vec3(.16, .17, .18), pekat * (1. - lengkung * .55));
    // Pantulan lembut dari seberang, menempel di tepi.
    kaca += ambil(p - n * 150. * uS, 4.5) * lengkung * .3;
  }

  // Pulau: badan hitam di dalam bingkai kaca tipis, dengan sisa cahaya cover di dalamnya.
  vec3 malam = vec3(.021, .019, .018) + uAksen * .028 + uDua * .02 * smoothstep(0., 1., u);
  vec3 warna = mix(kaca, malam, hitam * smoothstep(0., 1.5 * uS, dalam));

  // Garis cahaya: terang di sisi yang menghadap lampu, dan sedikit di seberangnya karena cahaya menembus kaca.
  float garis = smoothstep(1.5 * uS, .35 * uS, abs(dalam - .8 * uS));
  float kilau = garis * (.07 + .6 * pow(max(arah, 0.), 2.6) + .34 * pow(max(-arah, 0.), 3.4)) * mix(1., .42, hitam);
  float lembut = exp(-dalam / (7. * uS)) * (.1 * max(arah, 0.) + .07 * max(-arah, 0.)) * (1. - hitam * .7);
  // Lampu kedua mengikuti mouse.
  float jauh = length(uMouse.xy - p) / (190. * uS), sorot = uMouse.z * exp(-jauh * jauh);
  kilau += garis * sorot * .7; lembut += sorot * .055 * (1. - hitam * .6);
  warna += (kilau + lembut) * vec3(1., .975, .94);
  // Cahaya aksen terkumpul di dasar kaca dan ikut berdenyut.
  warna += uAksen * exp(-dalam / (13. * uS)) * max(-arah, 0.) * (.04 + .17 * uDenyut) * (1. - hitam * .55);
  warna += (acak(p) - .5) / 255.;
  float a = isi * tampak;
  keluar = vec4(warna * a + pendar * tampak, a + bayang * (1. - isi) * tampak);
}`;

const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

/**
 * @typedef {{ x: number, y: number, w: number, h: number, r: number, hitam?: number, tampak?: number, pekat?: number }} Bentuk
 * Letak dan ukuran dalam piksel CSS. hitam 1 = badan pulau. tampak 0 sampai 1. pekat = gelapnya kaca.
 */
export class KacaCair {
  constructor(kanvas) {
    this.kanvas = kanvas;
    this.siap = this.adaLatar = false;
    this.w = this.h = this.dpr = 1;
    this.mouse = { x: 0, y: 0, kuat: 0 };
    this.ringan = false;
    this.#mulai();
    kanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.siap = false; });
    kanvas.addEventListener('webglcontextrestored', () => { this.#mulai(); this.saatPulih?.(); });
  }

  #mulai() {
    const gl = this.gl = this.kanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;
    const buat = (jenis, isi) => { const s = gl.createShader(jenis); gl.shaderSource(s, isi); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const susun = (titik, piksel, nama) => {
      const prog = gl.createProgram(); gl.attachShader(prog, buat(gl.VERTEX_SHADER, titik)); gl.attachShader(prog, buat(gl.FRAGMENT_SHADER, piksel)); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      return { prog, u: Object.fromEntries(nama.map((n) => [n, gl.getUniformLocation(prog, n)])) };
    };
    try {
      this.salin = susun(SUDUT_PENUH, SALIN, ['uDasar', 'uAdegan', 'uPotong', 'uGelap', 'uHitam']);
      this.kaca = susun(SUDUT_BIDANG, KACA, ['uLatar', 'uUkuran', 'uBidang', 'uS', 'uBevel', 'uLebur', 'uAdaLatar', 'uDenyut', 'uRingan', 'uJumlah', 'uKotak', 'uSifat', 'uMouse', 'uAksen', 'uDua']);
    } catch (e) { console.warn('kaca: ' + e.message); return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tekstur = (saring, ulang) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, saring); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, ulang); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, ulang); return t; };
    this.dasar = { t: tekstur(gl.LINEAR, gl.CLAMP_TO_EDGE) }; this.adegan = { t: tekstur(gl.LINEAR, gl.CLAMP_TO_EDGE) };
    this.latar = { t: tekstur(gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT), w: 0, h: 0, bingkai: gl.createFramebuffer() };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.adaLatar = false; this.siap = true;
  }

  /** @param {number} w lebar jendela @param {number} h tinggi jendela @param {number} dpr piksel layar per piksel CSS */
  ukur(w, h, dpr = 1) {
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    this.w = w; this.h = h; this.dpr = dpr;
    if (this.kanvas.width !== pw || this.kanvas.height !== ph) { this.kanvas.width = pw; this.kanvas.height = ph; }
  }

  #isi(tujuan, sumber, w, h) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, tujuan.t);
    if (tujuan.w !== w || tujuan.h !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sumber); tujuan.w = w; tujuan.h = h; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sumber);
  }

  /**
   * Menyalin latar yang baru saja digambar. Harus dipanggil di gambar yang sama, sebelum isi kanvasnya dikosongkan browser.
   * @param {{ dasar: HTMLCanvasElement | HTMLVideoElement, adegan: HTMLCanvasElement, gelap: number }} o
   */
  salinLatar({ dasar, adegan, gelap }) {
    if (!this.siap) return;
    const { gl, salin, latar } = this, bw = dasar.videoWidth || dasar.naturalWidth || dasar.width, bh = dasar.videoHeight || dasar.naturalHeight || dasar.height;
    if (dasar instanceof HTMLImageElement && !dasar.naturalWidth) return;
    if (!bw || !adegan.width) return;
    const w = Math.max(2, Math.round(this.kanvas.width / 2)), h = Math.max(2, Math.round(this.kanvas.height / 2));
    if (latar.w !== w || latar.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, latar.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); latar.w = w; latar.h = h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, latar.bingkai); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, latar.t, 0);
    }
    gl.activeTexture(gl.TEXTURE1); this.#isi(this.adegan, adegan, adegan.width, adegan.height);
    gl.activeTexture(gl.TEXTURE0);
    if (dasar instanceof HTMLImageElement && this.dasar.foto === dasar) gl.bindTexture(gl.TEXTURE_2D, this.dasar.t);
    else {
      this.#isi(this.dasar, dasar, bw, bh);
      this.dasar.foto = dasar instanceof HTMLImageElement ? dasar : null;
    }
    // Video dipotong memenuhi layar, sama seperti object-fit: cover.
    const layar = this.w / this.h, isi = bw / bh, px = Math.min(1, layar / isi), py = Math.min(1, isi / layar);
    gl.bindFramebuffer(gl.FRAMEBUFFER, latar.bingkai); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(salin.prog);
    gl.uniform1i(salin.u.uDasar, 0); gl.uniform1i(salin.u.uAdegan, 1); gl.uniform1f(salin.u.uGelap, gelap); gl.uniform3f(salin.u.uHitam, 0.043, 0.039, 0.035); gl.uniform4f(salin.u.uPotong, px, py, (1 - px) / 2, (1 - py) / 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindTexture(gl.TEXTURE_2D, latar.t); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.adaLatar = true;
  }

  /**
   * @param {Bentuk[]} bentuk @param {{ skala: number, denyut?: number, aksen: string, dua: string, lebur?: number }} o
   * lebur = sedekat apa (satuan rancangan) dua bentuk mulai menyatu
   */
  gambar(bentuk, { skala, denyut = 0, aksen, dua, lebur = 22 }) {
    if (!this.siap) return;
    const { gl, kaca: { prog, u }, dpr } = this, s = skala * dpr, W = this.kanvas.width, H = this.kanvas.height;
    const ada = bentuk.filter((b) => (b.tampak ?? 1) > 0.004 && b.w > 1 && b.h > 1);
    // Kanvas yang kosong disembunyikan, jadi tidak ikut disusun oleh kartu grafis.
    if (!ada.length) { if (this.terisi !== false) { this.terisi = false; this.kanvas.style.visibility = 'hidden'; } return; }
    if (this.terisi !== true) { this.terisi = true; this.kanvas.style.visibility = 'visible'; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.latar.t);
    gl.uniform1i(u.uLatar, 0); gl.uniform2f(u.uUkuran, W, H); gl.uniform1f(u.uS, s); gl.uniform1f(u.uLebur, lebur * s); gl.uniform1f(u.uAdaLatar, this.adaLatar ? 1 : 0);
    gl.uniform1f(u.uDenyut, denyut); gl.uniform1f(u.uRingan, this.ringan ? 1 : 0); gl.uniform3f(u.uMouse, this.mouse.x * dpr, this.mouse.y * dpr, this.mouse.kuat);
    gl.uniform3fv(u.uAksen, rgb(aksen)); gl.uniform3fv(u.uDua, rgb(dua));

    for (const kelompok of kelompokkan(ada, (lebur + 6) * skala)) {
      const isi = kelompok.slice(0, MAKS), kotak = new Float32Array(MAKS * 4), sifat = new Float32Array(MAKS * 4);
      let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9, tipis = 1e9;
      isi.forEach((b, i) => {
        kotak.set([(b.x + b.w / 2) * dpr, (b.y + b.h / 2) * dpr, (b.w / 2) * dpr, (b.h / 2) * dpr], i * 4);
        sifat.set([Math.min(b.r, b.w / 2, b.h / 2) * dpr, b.hitam ?? 0, b.tampak ?? 1, b.pekat ?? 0.42], i * 4);
        x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); tipis = Math.min(tipis, b.w, b.h);
      });
      const pinggir = 56 * skala;
      gl.uniform1i(u.uJumlah, isi.length); gl.uniform4fv(u.uKotak, kotak); gl.uniform4fv(u.uSifat, sifat); gl.uniform1f(u.uBevel, Math.min(24 * s, tipis * 0.46 * dpr));
      gl.uniform4f(u.uBidang, (x1 - pinggir) * dpr, (y1 - pinggir) * dpr, (x2 - x1 + pinggir * 2) * dpr, (y2 - y1 + pinggir * 2) * dpr);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}

/** Bentuk yang berdekatan dikumpulkan supaya bisa menyatu. Yang berjauhan digambar sendiri-sendiri, jadi bidang yang dihitung tetap kecil. */
export function kelompokkan(bentuk, dekat) {
  const kelompok = [];
  for (const b of bentuk) {
    const kena = kelompok.filter((k) => k.some((c) => b.x - dekat < c.x + c.w && b.x + b.w + dekat > c.x && b.y - dekat < c.y + c.h && b.y + b.h + dekat > c.y));
    const baru = [...kena.flat(), b];
    for (const k of kena) kelompok.splice(kelompok.indexOf(k), 1);
    kelompok.push(baru);
  }
  return kelompok;
}
