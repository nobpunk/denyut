// Pulau: kapsul hitam yang berubah bentuk mengikuti lagu. Dipakai di desktop (jendela utama) dan melayang di atas aplikasi lain.
// Badannya digambar KacaCair. Di sini isinya: cover, gelombang suara, judul, lirik, pesan, dan semua tombol pemutar.
import { Pegaspegas } from '../shared/pegas.js';
import { keadaanPulau, ukuranPulau, MAKS_MELAYANG, TEPI } from '../shared/pulau.js';
import { barisAktif } from '../shared/lirik.js';
import { ambilPita } from '../shared/pita.js';
import { SUASANA } from '../shared/suasana.js';
import { ringkas, waktu } from '../shared/teks.js';
import { isiGeser } from './geser.js';

const garis = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const svg = (u, isi, kelas = '') => `<svg ${kelas && `class="${kelas}"`} aria-hidden="true" width="${u}" height="${u}" viewBox="0 0 24 24" ${isi}</svg>`;
export const IKON = {
  sebelum: svg(24, 'fill="currentColor"><path d="M20 6.200v11.600a.7.7 0 0 1-1.100.6L10.600 12.600a.7.7 0 0 1 0-1.200L18.900 5.600a.7.7 0 0 1 1.100.6Z"/><rect x="5" y="5" width="2.700" height="14" rx="1.300"/>'),
  berikut: svg(24, 'fill="currentColor"><path d="M4 6.200v11.600a.7.7 0 0 0 1.100.6l8.300-5.800a.7.7 0 0 0 0-1.200L5.100 5.600A.7.7 0 0 0 4 6.200Z"/><rect x="16.300" y="5" width="2.700" height="14" rx="1.300"/>'),
  putar: svg(32, 'fill="currentColor" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"><path class="kiri"/><path class="kanan"/>', 'p-ikon'),
  acak: svg(19, `${garis}><path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c1.800 0 3-1.300 4-3M13.500 10c1-1.700 2.200-3 4-3H21M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500"/>`),
  ulang: svg(19, `${garis}><path d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H20M17 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H4M7 21l-3-3 3-3"/>`) + '<b class="satu" aria-hidden="true">1</b>',
  volume: svg(18, `${garis}><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>`),
  lirik: svg(18, `${garis}><path d="M4 6h16M4 11h10M4 16h7M17.500 19v-6.500l3 1"/><circle cx="15.800" cy="19" r="1.700"/>`),
  layar: svg(18, `${garis}><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>`)
};
export const ULANG = { none: ['list', 'Ulangi daftar'], list: ['track', 'Ulangi lagu ini'], track: ['none', 'Matikan ulangi'] };
const SENI = 92; // sisi cover pada bentuk penuh. Di bentuk lain dikecilkan dari sini supaya selalu tajam
const PITA = [0.52, 0.16, 0.03, 0.09, 0.3, 0.74]; // bagian suara untuk tiap batang gelombang, bas di tengah
const JALUR = { w: 276, h: 26 };
const BERHENTI = 90, LEWAT = 420; // milidetik: berhenti selama ini berarti ingin membuka, dan selama ini masih dianggap lewat
const LAMA = { ganti: 4200, pesan: 7000, volume: 1500, jeda: 12000 }; // milidetik

const pena = document.createElement('canvas').getContext('2d');
const lebarTeks = (teks, huruf) => { pena.font = huruf; return pena.measureText(teks).width; };
const HURUF = 'Archivo, "Yu Gothic UI", "Malgun Gothic", "Segoe UI", sans-serif';

export class Pulau {
  /**
   * @param {HTMLElement} wadah @param {import('../shared/jam-lagu.js').JamLagu} jam
   * @param {{ melayang?: boolean, saatPerlu?: () => void, saatSentuh?: (ya: boolean) => void, saatSeret?: (tahap: string) => void }} o
   * saatPerlu dipanggil kalau pulau butuh digambar lagi padahal putaran gambar sedang berhenti
   */
  constructor(wadah, jam, { melayang = false, saatPerlu = () => {}, saatSentuh = () => {}, saatSeret = null } = {}) {
    Object.assign(this, { jam, melayang, saatPerlu, saatSentuh, saatSeret });
    wadah.insertAdjacentHTML('beforeend', `
      <section class="pulau" tabindex="0" role="group" aria-label="Pemutar">
        <span class="p-seni" aria-hidden="true"></span>
        <span class="p-gelombang" aria-hidden="true">${'<i></i>'.repeat(PITA.length)}</span>
        <div class="p-lapis p-lagu" aria-hidden="true"><b></b><small></small></div>
        <div class="p-lapis p-lirik" aria-hidden="true"></div>
        <div class="p-lapis p-pesan" role="status"><p></p></div>
        <div class="p-lapis p-penuh">
          <div class="p-nama"><h1></h1><p></p><small></small></div>
          <div class="p-sudut">
            <button type="button" class="ic bundar" data-a="lirikPulau" aria-label="Lirik di pulau saat memakai aplikasi lain" title="Lirik di pulau saat memakai aplikasi lain">${IKON.lirik}</button>
            ${melayang ? `<button type="button" class="ic bundar" data-a="layarPenuh" aria-label="Bawa Denyut ke depan" title="Bawa Denyut ke depan">${IKON.layar}</button>` : ''}
          </div>
          <div class="p-waktu"><span class="p-kini">0:00</span><div class="p-jalur"><canvas aria-hidden="true"></canvas><input class="seek" type="range" aria-label="Posisi lagu" min="0" max="1" step="0.1" value="0"></div><span class="p-total">0:00</span></div>
          <div class="p-tombol">
            <div class="p-sisi"><button type="button" class="ic bundar" data-a="acak" aria-label="Acak" hidden>${IKON.acak}</button><button type="button" class="ic bundar" data-a="ulang" aria-label="Ulangi" hidden>${IKON.ulang}</button></div>
            <div class="p-tengah"><button type="button" class="ic bundar" data-a="sebelum" aria-label="Lagu sebelumnya">${IKON.sebelum}</button><button type="button" class="ic bundar p-putar" data-a="putarJeda" aria-label="Putar">${IKON.putar}</button><button type="button" class="ic bundar" data-a="berikut" aria-label="Lagu berikutnya">${IKON.berikut}</button></div>
            <label class="p-sisi p-volume" hidden>${IKON.volume}<input type="range" aria-label="Volume Spotify" min="0" max="100" value="100"></label>
          </div>
        </div>
      </section>
      <div class="p-tetes" aria-hidden="true"><svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke-width="2.600" stroke-linecap="round"><circle cx="18" cy="18" r="13.500" stroke="rgba(243,233,220,.18)"/><circle class="p-isi" cx="18" cy="18" r="13.500" stroke="var(--aksen)" pathLength="100" transform="rotate(-90 18 18)"/></svg><b></b></div>`);
    const $ = (s) => wadah.querySelector(s);
    Object.assign(this, {
      el: $('.pulau'), tetes: $('.p-tetes'), seni: $('.p-seni'), gelombang: $('.p-gelombang'), batang: [...wadah.querySelectorAll('.p-gelombang i')], judulKecil: $('.p-lagu b'), artisKecil: $('.p-lagu small'), lirik: $('.p-lirik'), pesan: $('.p-pesan p'),
      judul: $('.p-nama h1'), artis: $('.p-nama p'), info: $('.p-nama small'), putar: $('.p-putar'), kini: $('.p-kini'), total: $('.p-total'), geser: $('.seek'), jalur: $('.p-jalur canvas'), acak: $('[data-a=acak]'), ulang: $('[data-a=ulang]'),
      tombolLirik: $('[data-a=lirikPulau]'), wadahVolume: $('.p-volume'), volume: $('.p-volume input'), isiTetes: $('.p-isi'), angkaTetes: $('.p-tetes b')
    });
    this.lapis = { penuh: $('.p-penuh'), pesan: $('.p-pesan'), lagu: $('.p-lagu'), lirik: this.lirik };

    this.k = null; this.nama = 'hilang'; this.skala = 1; this.lebar = innerWidth; this.tinggi = innerHeight; this.sisi = 'atas';
    this.pegas = new Pegaspegas({ ...ukuranPulau('hilang'), tetes: 0, tampak: 0, turun: 0, riak: 0 }, { kaku: 340, redam: 0.74, tetes: { kaku: 260, redam: 0.62, halus: 0.002 }, tampak: { kaku: 420, redam: 1, halus: 0.004 }, riak: { kaku: 90, redam: 1, halus: 0.02 } });
    this.fase = 0; this.detikWaktu = 0; this.barisKini = null; this.kata = [];
    this.sampai = { ganti: 0, pesan: 0, volume: 0 }; this.jedaSejak = 0;
    this.di = this.mengetuk = this.menggeser = this.menyeret = false;
    this.#pasangMasukan();
  }

  // ---------- masukan pengguna ----------

  #pasangMasukan() {
    const { el } = this;
    let tunda = 0, masukSejak = 0, letak = null;
    // Pulau terbuka kalau mouse berhenti di atasnya, bukan kalau hanya menyeberang. Di bawahnya bisa ada aplikasi lain yang mau diklik.
    const buka = () => { this.di = true; this.#tata(); }, tunggu = () => { clearTimeout(tunda); tunda = setTimeout(buka, BERHENTI); };
    el.addEventListener('pointerenter', (e) => { this.saatSentuh(true); masukSejak = performance.now(); letak = [e.screenX, e.screenY]; tunggu(); });
    el.addEventListener('pointermove', (e) => { if (this.di || !letak || Math.hypot(e.screenX - letak[0], e.screenY - letak[1]) < 4) return; letak = [e.screenX, e.screenY]; if (performance.now() - masukSejak < LEWAT) tunggu(); });
    const pergi = (e) => { if (e?.buttons) return; this.saatSentuh(false); clearTimeout(tunda); tunda = setTimeout(() => { this.di = false; if (!this.#pakaiKeyboard) document.activeElement?.closest?.('.pulau') && document.activeElement.blur(); this.#tata(); }, 260); };
    el.addEventListener('pointerleave', pergi);
    addEventListener('pointerup', (e) => { const r = el.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) pergi(); });
    addEventListener('mouseout', (e) => { if (!e.relatedTarget && !e.buttons) pergi(); });
    this.lepas = () => { clearTimeout(tunda); this.di = false; this.saatSentuh(false); this.#tata(); };
    el.addEventListener('focusin', () => this.#tata());
    el.addEventListener('focusout', () => setTimeout(() => this.#tata()));

    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a, { k } = this;
      if (!a || this.barusSeret) return;
      if (a === 'acak') denyut.perintah('acak', !k.putar.acak);
      else if (a === 'ulang') denyut.perintah('ulang', ULANG[k.putar.ulang ?? 'none'][0]);
      else if (a === 'lirikPulau') denyut.perintah('setelan', { pulau: { lirik: !k.setelan.pulau.lirik } });
      else if (a === 'layarPenuh') { if (k.mode === 'kerja') denyut.perintah('mode', this.modeTerakhir ?? 'cover'); denyut.perintah('depan', true); }
      else denyut.perintah(a);
    });
    el.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target === el) { e.preventDefault(); e.stopPropagation(); denyut.perintah('putarJeda'); } });

    // Selama digeser, angka dan garisnya mengikuti jari. Spotify baru diminta pindah saat dilepas.
    this.geser.addEventListener('input', () => { this.menggeser = true; this.#tulisWaktu(Number(this.geser.value)); this.saatPerlu(); });
    this.geser.addEventListener('change', () => { const p = Number(this.geser.value); this.tahan = { p, sampai: performance.now() + 700 }; this.menggeser = false; denyut.perintah('posisi', p); this.saatPerlu(); });

    let tundaVolume = 0;
    const kirim = (v) => { this.volumeTahan = performance.now() + 900; this.nilai = v; this.#tulisVolume(); clearTimeout(tundaVolume); tundaVolume = setTimeout(() => denyut.perintah('volume', v), 40); };
    this.volume.addEventListener('input', () => kirim(this.volume.value / 100));
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.k?.volume.ada || !e.deltaY) return; kirim(Math.max(0, Math.min(1, Math.round((this.nilai + (e.deltaY < 0 ? 0.04 : -0.04)) * 100) / 100))); this.#tunjukkanVolume(); }, { passive: false });

    if (!this.saatSeret) return;
    // Pulau yang melayang bisa diseret ke samping kalau menutupi tab atau tombol aplikasi lain.
    let x0 = null;
    el.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button, input')) { x0 = e.screenX; el.setPointerCapture(e.pointerId); } });
    el.addEventListener('pointermove', (e) => { if (x0 === null) return; if (!this.menyeret && Math.abs(e.screenX - x0) > 6) { this.menyeret = true; el.classList.add('diseret'); this.saatSeret('mulai'); this.#tata(); } else if (this.menyeret) this.saatSeret('jalan'); });
    const selesai = () => { x0 = null; if (!this.menyeret) return; this.menyeret = false; el.classList.remove('diseret'); this.barusSeret = true; setTimeout(() => { this.barusSeret = false; }, 60); this.saatSeret('selesai'); this.#tata(); };
    el.addEventListener('pointerup', selesai); el.addEventListener('pointercancel', selesai);
  }

  get #pakaiKeyboard() { return this.el.matches(':focus-visible') || !!this.el.querySelector(':focus-visible'); }
  get #disentuh() { return !this.menyeret && (this.di || this.menggeser || this.#pakaiKeyboard); }

  // ---------- keadaan ----------

  /** @param {object} k keadaan aplikasi @param {object|null} b bagian yang berubah, null = semuanya */
  perbarui(k, b = null) {
    const ada = (...n) => !b || n.some((x) => x in b), lama = this.k?.lagu;
    this.k = k;
    if (k.mode !== 'kerja') this.modeTerakhir = k.mode;
    const { lagu, putar } = k, main = putar.status === 'playing', kini = performance.now();
    if (ada('lagu') && lagu) {
      if (this.kunci !== lagu.kunci) {
        const pertama = !this.kunci; this.kunci = lagu.kunci;
        for (const [el, teks] of [[this.judul, lagu.judul], [this.artis, lagu.artis], [this.judulKecil, lagu.judul], [this.artisKecil, lagu.artis]]) { el.textContent = ringkas(teks, 120); el.title = teks; }
        this.lebarLagu = Math.max(lebarTeks(this.judulKecil.textContent, `650 15px ${HURUF}`), lebarTeks(this.artisKecil.textContent, `450 13px ${HURUF}`));
        this.barisKini = null;
        if (!pertama) this.#sampai('ganti', LAMA.ganti);
      }
      if (this.sampul !== lagu.sampul) { this.sampul = lagu.sampul; this.seni.style.backgroundImage = lagu.sampul ? `url(denyut://app/sampul/${lagu.sampul}.png)` : ''; }
    }
    if (ada('lagu', 'suasana', 'bpm')) this.info.textContent = [SUASANA[k.suasana.nomor].nama, k.bpm ? `${Math.round(k.bpm)} BPM` : ''].filter(Boolean).join('  ·  ');
    if (ada('putar', 'lagu')) {
      this.el.classList.toggle('main', main); this.putar.setAttribute('aria-label', main ? 'Jeda' : 'Putar');
      const bisa = putar.bisa || {};
      this.geser.disabled = !bisa.seek;
      this.putar.previousElementSibling.disabled = bisa.previous === false; this.putar.nextElementSibling.disabled = bisa.next === false;
      // Acak, ulangi, dan volume hanya ditampilkan kalau benar-benar bisa mengatur Spotify.
      this.acak.hidden = !bisa.shuffle || putar.acak === null; this.acak.setAttribute('aria-pressed', String(!!putar.acak));
      this.ulang.hidden = !bisa.repeat || putar.ulang === null; this.ulang.setAttribute('aria-pressed', String(!!putar.ulang && putar.ulang !== 'none'));
      this.ulang.classList.toggle('sekali', putar.ulang === 'track'); this.ulang.setAttribute('aria-label', ULANG[putar.ulang ?? 'none'][1]);
      if (main) this.jedaSejak = 0; else if (!this.jedaSejak) { this.jedaSejak = kini; clearTimeout(this.tundaJeda); this.tundaJeda = setTimeout(() => this.#tata(), LAMA.jeda + 50); }
    }
    if (ada('posisi', 'lagu')) { this.total.textContent = waktu(k.posisi.duration); this.geser.max = String(k.posisi.duration || 1); this.detikWaktu = 0; }
    if (ada('volume')) {
      const v = k.volume, nilai = v.bisu ? 0 : v.nilai;
      this.wadahVolume.hidden = !v.ada;
      if (!(this.volumeTahan > kini)) {
        // Volume yang diubah dari tempat lain juga ditunjukkan. Laporan pertama hanya dicatat.
        const berubah = this.nilai !== undefined && v.ada && Math.abs(nilai - this.nilai) > 0.012;
        this.nilai = nilai; this.#tulisVolume(); if (berubah && lama) this.#tunjukkanVolume();
      }
    }
    if (ada('setelan')) this.tombolLirik.setAttribute('aria-pressed', String(k.setelan.pulau.lirik));
    if (b && 'pesan' in b && k.pesan) this.beriTahu(k.pesan.teks);
    this.#tata();
  }

  beriTahu(teks, lama = LAMA.pesan) { this.teksPesan = teks; this.pesan.textContent = teks; this.#sampai('pesan', lama); this.#tata(); }
  #tunjukkanVolume() { if (this.nama !== 'penuh') this.#sampai('volume', LAMA.volume); this.#tata(); }
  #sampai(apa, ms) { this.sampai[apa] = performance.now() + ms; clearTimeout(this['tunda' + apa]); this['tunda' + apa] = setTimeout(() => this.#tata(), ms + 20); }

  /** Baris lirik yang sedang dinyanyikan, atau kosong kalau pulau tidak perlu menampilkannya. */
  get #baris() {
    const { k } = this;
    if (!k?.lagu || k.lirik?.keadaan !== 'waktu' || k.lirik.kunci !== k.lagu.kunci) return null;
    if (this.melayang ? !k.setelan.pulau.lirik : k.mode !== 'cover') return null;
    const i = barisAktif(k.lirik.baris, this.jam.detik() + k.geser);
    return i >= 0 && k.lirik.baris[i].teks ? k.lirik.baris[i] : null;
  }

  /** Memilih bentuk yang cocok dan mengarahkan semua pegas ke sana. */
  #tata() {
    const { k } = this, kini = performance.now();
    if (!k) return;
    const baris = this.#baris, main = k.putar.status === 'playing';
    const tanpaPulau = !k.setelan.pulauDesktop && k.mode !== 'kerja' && this.sampai.pesan <= kini;
    const nama = !this.melayang && (k.pulauMelayang || tanpaPulau) ? 'hilang' : keadaanPulau({ melayang: this.melayang, disentuh: this.#disentuh, adaLagu: !!k.lagu, pesan: this.sampai.pesan > kini ? this.teksPesan : '', baruGanti: this.sampai.ganti > kini, main, lamaJeda: this.jedaSejak > 0 && kini - this.jedaSejak >= LAMA.jeda, mode: k.mode, lirik: baris?.teks ?? '' });
    if (baris !== this.barisKini) { this.barisKini = baris; if (baris) this.#gantiLirik(baris); }
    let teks = {};
    if (nama === 'lagu') teks = { lebar: this.lebarLagu };
    else if (nama === 'lirik') teks = { lebar: this.lebarLirik };
    else if (nama === 'pesan') { const l = lebarTeks(this.teksPesan, `550 14.500px ${HURUF}`) + 2, muat = this.melayang ? MAKS_MELAYANG - 60 : 400, n = Math.ceil(l / muat); teks = { lebar: n > 1 ? Math.min(muat + 12, (l / n) * 1.14 + 24) : l, tinggi: n * 20 }; }
    if (this.melayang) teks.maks = MAKS_MELAYANG;
    this.pegas.menuju({ ...ukuranPulau(nama, teks), tampak: nama === 'hilang' ? 0 : 1, tetes: this.sampai.volume > kini && nama !== 'penuh' && nama !== 'hilang' ? 1 : 0, riak: main ? 1 : 0 });
    if (nama !== this.nama) {
      this.nama = nama; this.el.dataset.bentuk = nama; this.el.setAttribute('aria-expanded', String(nama === 'penuh'));
      for (const [n, el] of Object.entries(this.lapis)) el.classList.toggle('aktif', n === nama);
      this.detikWaktu = 0;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.pegas.langsung();
    this.belumDipasang = true;
    this.saatPerlu();
  }

  #gantiLirik(b) {
    const p = document.createElement('p'), jalan = document.createElement('span'), teks = b.teks; p.dir = 'auto'; jalan.className = 'jalan';
    this.kata = b.kata.map((x) => { const s = document.createElement('span'); s.textContent = x.teks + (x.spasi ? ' ' : ''); return { el: s, mulai: x.mulai }; });
    jalan.append(...this.kata.map((x) => x.el)); p.append(jalan);
    this.nyala = 0; this.jalan = jalan;
    for (const lama of this.lirik.children) if (!lama.classList.contains('pergi')) { lama.classList.add('pergi'); setTimeout(() => lama.remove(), 320); }
    this.lirik.append(p);
    this.lebarLirik = lebarTeks(teks, `600 14.500px ${HURUF}`) + 2;
    this.muatLirik = (this.melayang ? MAKS_MELAYANG : 600) - 92; p.classList.toggle('panjang', this.lebarLirik > this.muatLirik);
  }

  /** Baris yang tidak muat bergeser, supaya kata yang sedang dinyanyikan selalu kelihatan di tengah. */
  #ikutiKata(n) {
    const { jalan, muatLirik: muat } = this, lebih = jalan.offsetWidth - muat;
    if (lebih <= 0) return;
    const el = this.kata[Math.max(0, n - 1)].el, kanan = getComputedStyle(jalan).direction === 'rtl', tengah = el.offsetLeft + el.offsetWidth / 2, dari = kanan ? jalan.offsetWidth - tengah : tengah;
    const geser = Math.max(0, Math.min(lebih, dari - muat / 2));
    jalan.style.transform = `translateX(${(kanan ? geser : -geser).toFixed(1)}px)`;
  }

  // ---------- menggambar ----------

  /** Ukuran jendela tempat pulau berada, dalam piksel CSS. */
  letakkan({ skala, lebar, tinggi, sisi = 'atas' }) {
    Object.assign(this, { skala, lebar, tinggi, sisi });
    for (const el of [this.el, this.tetes]) el.style.zoom = skala;
    this.el.classList.toggle('di-bawah', sisi === 'bawah');
    const r = Math.min(2.5, (devicePixelRatio || 1) * skala); this.rJalur = r; this.jalur.width = Math.round(JALUR.w * r); this.jalur.height = Math.round(JALUR.h * r);
    this.belumDipasang = true;
  }

  /** Pulau yang melayang turun dari tepi layar saat baru muncul. */
  masuk() { this.pegas.menuju(ukuranPulau('kecil')); for (const [n, v] of Object.entries({ w: 52, h: 24, tampak: 0, turun: -46 })) this.pegas.isi[n].x = v; this.pegas.menuju({ turun: 0 }); this.sampai.ganti = 0; this.#tata(); }

  /** Satu gambar. Mengembalikan true selama pulau masih berubah bentuk. @param {import('./denyutan.js').Denyutan} suara */
  langkah(dt, suara) {
    const { k } = this;
    if (!k) return false;
    const baris = this.#baris;
    if (baris !== this.barisKini) this.#tata();
    if (this.nama === 'lirik' && this.kata.length) { const t = this.jam.detik() + k.geser; let n = 0; while (n < this.kata.length && this.kata[n].mulai <= t) n++; if (n !== this.nyala) { this.kata.forEach((x, i) => x.el.classList.toggle('sudah', i < n)); this.nyala = n; this.#ikutiKata(n); } }
    const gerak = this.pegas.langkah(dt);
    if (gerak || this.belumDipasang) this.#pasangBentuk();

    if (this.nama !== 'titik' && this.nama !== 'hilang' && this.nama !== 'pesan') this.batang.forEach((el, i) => {
      const v = suara.main || suara.laju > 0.01 ? Math.min(1, Math.pow(Math.max(0, ambilPita(suara.sm, PITA[i]) - 0.08) * 1.35, 0.85)) * suara.laju : 0;
      el.style.transform = `scaleY(${(0.17 + 0.83 * v).toFixed(3)})`;
    });
    if (this.nama === 'penuh') { this.#gambarWaktu(dt, suara); }
    return gerak;
  }

  #pasangBentuk() {
    this.belumDipasang = false;
    const { w, h, r, cx, cy, cs, cr, gx, gy, tetes, tampak, turun } = this.pegas.kini, g = this.el.style;
    g.width = `${w.toFixed(2)}px`; g.height = `${h.toFixed(2)}px`; g.borderRadius = `${Math.min(r, h / 2).toFixed(2)}px`; g.opacity = tampak.toFixed(3); g.visibility = tampak < 0.01 ? 'hidden' : 'visible';
    g.transform = `translate(-50%, ${((this.sisi === 'bawah' ? -turun : turun)).toFixed(2)}px)`;
    this.seni.style.transform = `translate(${cx.toFixed(2)}px, ${cy.toFixed(2)}px) scale(${(cs / SENI).toFixed(4)})`; this.seni.style.borderRadius = `${((cr * SENI) / cs).toFixed(2)}px`;
    this.gelombang.style.transform = `translate(${(-gx).toFixed(2)}px, ${gy.toFixed(2)}px) translateY(-50%)`;
    const t = Math.max(0, tetes), y = this.sisi === 'bawah' ? this.tinggi / this.skala - TEPI - h / 2 : TEPI + h / 2;
    this.tetes.style.opacity = Math.max(0, Math.min(1, t * 2.2 - 1.1)).toFixed(3);
    this.tetes.style.transform = `translate(${(this.lebar / this.skala / 2 + w / 2 + this.#jarakTetes(t) - 18).toFixed(2)}px, ${(y + turun - 18).toFixed(2)}px)`;
  }

  /** Tengah tetesan volume, dihitung dari sisi kanan pulau: dari dalam badannya sampai lepas di sebelahnya. */
  #jarakTetes(t) { return -22 + t * 48; }

  /** Bentuk untuk KacaCair, dalam piksel jendela. */
  get bentuk() {
    const { w, h, r, tetes, tampak, turun } = this.pegas.kini, s = this.skala, x = this.lebar / 2 - (w * s) / 2, y = (this.sisi === 'bawah' ? this.tinggi - (TEPI + h - turun) * s : (TEPI + turun) * s);
    const hasil = [{ x, y, w: w * s, h: h * s, r: r * s, hitam: 1, tampak, pekat: 0.5 }];
    if (tetes > 0.02) { const j = 17.5 * s * Math.min(1, 0.45 + tetes * 0.55); hasil.push({ x: x + (w + this.#jarakTetes(tetes)) * s - j, y: y + (h * s) / 2 - j, w: j * 2, h: j * 2, r: j, hitam: 1, tampak, pekat: 0.5 }); }
    return hasil;
  }

  #tulisVolume() {
    const n = Math.round((this.nilai ?? 0) * 100);
    if (document.activeElement !== this.volume || !this.volume.matches(':active')) { this.volume.value = String(n); isiGeser(this.volume); }
    this.angkaTetes.textContent = String(n); this.isiTetes.style.strokeDasharray = `${n} 200`; this.isiTetes.style.opacity = n ? 1 : 0;
  }

  #tulisWaktu(p) { this.posisiGambar = p; const t = waktu(p); if (this.kini.textContent !== t) this.kini.textContent = t; if (!this.menggeser) this.geser.value = String(p); }

  /** Garis waktu: bagian yang sudah lewat bergelombang mengikuti bas, dan mendatar saat dijeda. */
  #gambarWaktu(dt, suara) {
    if (!this.menggeser) {
      let p = this.jam.detik();
      if (this.tahan) { if (performance.now() < this.tahan.sampai) p = this.tahan.p; else this.tahan = null; }
      this.#tulisWaktu(p);
    }
    const g = this.jalur.getContext('2d'), { w: W, h: H } = JALUR, tengah = H / 2, x = Math.max(0, Math.min(1, this.posisiGambar / (this.jam.durasi || 1))) * (W - 6) + 3, riak = this.pegas.isi.riak.x;
    this.fase += dt * 3.2 * riak;
    g.setTransform(this.rJalur, 0, 0, this.rJalur, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 3.4;
    if (x < W - 12) { g.strokeStyle = 'rgba(243, 233, 220, .24)'; g.beginPath(); g.moveTo(x + 8, tengah); g.lineTo(W - 3, tengah); g.stroke(); }
    const tinggi = riak * (2 + Math.min(1, suara.bas * 1.4) * 2.6);
    g.strokeStyle = this.k.setelan.warna.aksen ?? this.k.rupa.aksen; g.beginPath(); g.moveTo(3, tengah);
    for (let i = 3; i <= x; i += 2) g.lineTo(i, tengah + Math.sin(i / 4.3 - this.fase) * tinggi * Math.min(1, (i - 3) / 14, (x - i) / 14));
    g.stroke();
    g.fillStyle = '#f3e9dc'; g.beginPath(); g.roundRect(x - 2.2, tengah - 8, 4.4, 16, 2.2); g.fill();
  }
}
