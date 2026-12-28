import { BAGIAN, kodeHex, rapikanWarna, tema } from '../shared/tema.js';
import { BATAS } from '../shared/setelan.js';
import { isiGeser } from './geser.js';

const $ = (id) => document.getElementById(id);
const persen = (v) => `${Math.round(v * 100)}%`;
const TULIS = { beat: persen, lirik: persen, gelap: persen, tebal: persen, cahayaKerja: Math.round, cahaya: (v) => String(Math.round(v)) };
let k = null;

const petunjuk = 'Klik lingkaran atau ketik kode HEX. Pilih Otomatis untuk kembali ke tema lagu.';
const pesan = $('petunjuk-warna');
pesan.textContent = petunjuk;
const pilihan = [];
const simpanWarna = warna => denyut.perintah('setelan', { warna });
for (const [id, nama] of Object.entries(BAGIAN)) {
  const el = $('pilihan-warna').content.firstElementChild.cloneNode(true);
  const [pilih, kode] = el.querySelectorAll('input'), reset = el.querySelector('button');
  pilih.id = 'warna-' + id;
  pilih.setAttribute('aria-label', 'Pilih warna ' + nama);
  kode.id = 'hex-' + id;
  kode.setAttribute('aria-label', 'HEX ' + nama);
  const label = el.querySelector('label');
  label.htmlFor = pilih.id;
  label.textContent = nama;
  reset.id = 'auto-' + id;
  reset.setAttribute('aria-label', 'Warna otomatis untuk ' + nama);
  pilih.addEventListener('input', () => simpanWarna({ [id]: pilih.value }));
  reset.addEventListener('click', () => simpanWarna({ [id]: null }));
  const tampilkan = () => {
    const nilai = tema(k)[id];
    if (pilih.value !== nilai) pilih.value = nilai;
    if (document.activeElement !== kode) kode.value = nilai.toUpperCase();
    reset.disabled = !k.setelan.warna[id];
  };
  kode.addEventListener('focus', () => kode.select());
  kode.addEventListener('input', () => {
    const salah = !kodeHex(kode.value);
    kode.setAttribute('aria-invalid', String(salah));
    pesan.textContent = salah ? 'Ketik 3 atau 6 digit HEX, misalnya #FA8 atau #FFAA88.' : petunjuk;
  });
  kode.addEventListener('keydown', e => {
    if (e.key === 'Escape') { kode.value = ''; kode.blur(); }
    if (e.key === 'Enter' && kodeHex(kode.value)) kode.blur();
  });
  kode.addEventListener('blur', () => {
    const nilai = kodeHex(kode.value);
    kode.removeAttribute('aria-invalid');
    pesan.textContent = petunjuk;
    if (nilai && nilai !== tema(k)[id]) {
      kode.value = nilai.toUpperCase();
      simpanWarna({ [id]: nilai });
    } else tampilkan();
  });
  pilihan.push(tampilkan);
  $('palet').append(el);
}
$('reset-warna').addEventListener('click', () => simpanWarna(rapikanWarna()));
function perbaruiWarna() {
  pilihan.forEach(tampilkan => tampilkan());
  $('reset-warna').disabled = !Object.values(k.setelan.warna).some(Boolean);
}

// ---------- penggeser ----------
for (const el of document.querySelectorAll('[data-s]')) {
  const nama = el.dataset.s, b = BATAS[nama];
  Object.assign(el, { min: b.min, max: b.maks, step: b.langkah });
  let tunda = 0;
  el.addEventListener('input', () => { el.nextElementSibling.textContent = TULIS[nama](Number(el.value)); clearTimeout(tunda); tunda = setTimeout(() => denyut.perintah('setelan', { [nama]: Number(el.value) }), 30); });
}

// ---------- saklar ----------
$('pulau-desktop').addEventListener('click', () => denyut.perintah('setelan', { pulauDesktop: !k.setelan.pulauDesktop }));
$('menepi').addEventListener('click', () => denyut.perintah('setelan', { menepi: !k.setelan.menepi }));
$('lirik-pulau').addEventListener('click', () => denyut.perintah('setelan', { pulau: { lirik: !k.setelan.pulau.lirik } }));
$('letak-pulau').addEventListener('click', (e) => { const l = e.target.closest('button')?.dataset.letak; if (l) denyut.perintah('setelan', { pulau: { letak: l } }); });
$('sembunyi').addEventListener('click', () => denyut.perintah('setelan', { sembunyiPenuh: !k.setelan.sembunyiPenuh }));
$('bar-kecil').addEventListener('click', () => denyut.perintah('setelan', { barKecil: !k.setelan.barKecil }));
$('ikon-hidup').addEventListener('click', () => denyut.perintah('setelan', { ikonHidup: !k.setelan.ikonHidup }));
$('otomatis').addEventListener('click', () => denyut.perintah('otomatis', !k.otomatis));

// ---------- pintasan ----------
const NAMA = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc', '+': 'Plus' };
const teksPintasan = (p) => p.replace('CommandOrControl', 'Ctrl').replaceAll('+', ' + ');
let merekam = false;
function rekam(nyala) {
  merekam = nyala;
  $('pintasan').classList.toggle('merekam', nyala);
  if (nyala) { $('pintasan').textContent = 'Tekan tombolnya'; $('ket-pintasan').textContent = 'Gabungkan dengan Ctrl, Alt, atau Shift. Esc untuk batal.'; $('ket-pintasan').className = ''; } else perbarui();
}
$('pintasan').addEventListener('click', () => rekam(!merekam));
$('pintasan').addEventListener('blur', () => merekam && rekam(false));
addEventListener('keydown', async (e) => {
  if (!merekam) { if (e.key === 'Escape' && e.target.tagName !== 'INPUT') close(); return; }
  e.preventDefault(); e.stopPropagation();
  if (e.key === 'Escape' && !e.ctrlKey && !e.altKey) return rekam(false);
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
  const tombol = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d{1,2}$/.test(e.key) ? e.key : NAMA[e.key];
  const bagian = [e.ctrlKey && 'CommandOrControl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!tombol || (!/^F\d/.test(tombol) && !(e.ctrlKey || e.altKey))) { $('ket-pintasan').textContent = 'Butuh Ctrl atau Alt ditambah satu huruf atau angka.'; $('ket-pintasan').className = 'peringatan'; return; }
  const baru = [...bagian, tombol].join('+');
  const ok = await denyut.perintah('pintasan', baru);
  rekam(false);
  if (!ok) { $('ket-pintasan').textContent = `${teksPintasan(baru)} sudah dipakai aplikasi lain. Pintasan lama tetap berlaku.`; $('ket-pintasan').className = 'peringatan'; }
}, true);

// ---------- monitor ----------
for (const el of document.querySelectorAll('[data-l]')) el.addEventListener('change', () => denyut.perintah('setelan', { layar: { [el.dataset.l]: el.value } }));
function perbaruiMonitor() {
  const TAMBAHAN = { utama: [['utama', 'Monitor utama Windows']], cahaya: [['ikut', 'Sama dengan layar utama'], ['semua', 'Semua monitor']], bar: [['ikut', 'Sama dengan layar utama']] };
  for (const el of document.querySelectorAll('[data-l]')) {
    const nama = el.dataset.l, isi = [...TAMBAHAN[nama], ...k.layar.map((l) => [l.id, l.nama])], nilai = k.setelan.layar[nama];
    if (!isi.some(([v]) => v === nilai)) isi.push([nilai, 'Monitor yang sedang dicabut']);
    el.replaceChildren(...isi.map(([v, t]) => new Option(t, v)));
    el.value = nilai; el.disabled = k.layar.length < 2;
  }
  $('ket-monitor').textContent = k.layar.length < 2 ? 'Hanya satu monitor yang tersambung. Pilihan ini terbuka begitu ada monitor kedua.' : '';
}

$('kontak').addEventListener('change', (e) => denyut.perintah('setelan', { kontak: e.target.value }));
$('folder').addEventListener('click', () => denyut.perintah('bukaFolderData'));

function perbarui() {
  perbaruiWarna();
  document.documentElement.style.setProperty('--aksen', k.rupa.aksen); document.documentElement.style.setProperty('--dua', k.rupa.palet[1]);
  for (const el of document.querySelectorAll('[data-s]')) if (document.activeElement !== el || !el.matches(':active')) { el.value = k.setelan[el.dataset.s]; isiGeser(el); el.nextElementSibling.textContent = TULIS[el.dataset.s](k.setelan[el.dataset.s]); }
  $('pulau-desktop').setAttribute('aria-checked', String(k.setelan.pulauDesktop));
  $('menepi').setAttribute('aria-checked', String(k.setelan.menepi));
  $('lirik-pulau').setAttribute('aria-checked', String(k.setelan.pulau.lirik)); $('lirik-pulau').disabled = !k.setelan.barKecil;
  for (const b of $('letak-pulau').children) b.setAttribute('aria-pressed', String(b.dataset.letak === k.setelan.pulau.letak));
  $('sembunyi').setAttribute('aria-checked', String(k.setelan.sembunyiPenuh));
  $('bar-kecil').setAttribute('aria-checked', String(k.setelan.barKecil));
  $('ikon-hidup').setAttribute('aria-checked', String(k.setelan.ikonHidup));
  $('otomatis').setAttribute('aria-checked', String(k.otomatis));
  if (!merekam) {
    $('pintasan').textContent = teksPintasan(k.setelan.pintasan);
    $('ket-pintasan').textContent = k.pintasanGagal ? 'Sedang dipakai aplikasi lain, jadi belum berfungsi. Klik untuk mengganti.' : 'Berlaku di mana saja. Klik untuk mengganti.';
    $('ket-pintasan').className = k.pintasanGagal ? 'peringatan' : '';
  }
  if (document.activeElement !== $('kontak')) $('kontak').value = k.setelan.kontak;
  $('versi').textContent = `Denyut ${k.versi}`;
  perbaruiMonitor();
}

document.addEventListener('contextmenu', (e) => e.preventDefault());
denyut.saat((b) => { if (!k) return; Object.assign(k, b); if (['setelan', 'otomatis', 'pintasanGagal', 'layar', 'rupa'].some((n) => n in b)) perbarui(); });
k = await denyut.keadaan();
perbarui();
