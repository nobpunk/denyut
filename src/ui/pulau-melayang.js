import { terapkanTema } from './tema.js';
// Pulau yang melayang di atas aplikasi lain, muncul saat pulau di desktop tertutup. Hanya badannya yang menerima klik,
// sisa jendelanya tembus ke aplikasi di bawahnya.
import { skalaJendela } from '../shared/pulau.js';
import { JamLagu } from '../shared/jam-lagu.js';
import { Denyutan } from './denyutan.js';
import { KacaCair } from './kaca-cair.js';
import { Pulau } from './pulau.js';
import { Putaran } from './putaran.js';

const jam = new JamLagu(), suara = new Denyutan(), kaca = new KacaCair(document.getElementById('kaca')), putaran = new Putaran(gambar);
const pulau = new Pulau(document.getElementById('wadah'), jam, { melayang: true, saatPerlu: () => atur(), saatSentuh: sentuh, saatSeret: (tahap) => denyut.perintah('seretPulau', tahap) });
let k = null, diAtas = false;

function sentuh(ya) { if (ya !== diAtas) { diAtas = ya; denyut.perintah('pulauDisentuh', ya); } }

function ukur() {
  pulau.letakkan({ skala: skalaJendela(innerWidth), lebar: innerWidth, tinggi: innerHeight, sisi: k?.setelan.pulau.letak ?? 'atas' });
  kaca.ukur(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  atur();
}

function gambar(dt) {
  if (!k?.lagu) { putaran.henti(); return; }
  suara.langkah(dt);
  const gerak = pulau.langkah(dt, suara), p = suara.denyut * k.setelan.beat;
  kaca.gambar(pulau.bentuk, { skala: pulau.skala, denyut: p * suara.laju, aksen: k.setelan.warna.aksen ?? k.rupa.aksen, dua: k.rupa.palet[1] });
  // Berubah bentuk digambar sehalus monitornya. Kalau hanya gelombang kecil yang bergerak, 30 gambar per detik sudah cukup.
  putaran.batas = k.baterai ? 30 : gerak || pulau.nama === 'penuh' ? 120 : 30;
  if (!gerak && !pulau.menggeser && suara.berhenti) putaran.henti();
}

function atur() {
  if (!k) return;
  const kelihatan = document.visibilityState === 'visible' && k.tampil && !!k.lagu;
  suara.main = kelihatan && k.putar.status === 'playing'; suara.butuh(suara.main);
  if (kelihatan) putaran.mulai(); else putaran.henti();
}

function terapkan(b) {
  if ('rupa' in b || 'setelan' in b) terapkanTema(k);
  if ('putar' in b) jam.ubahJalan(k.putar.status === 'playing', k.putar.sejak);
  if ('posisi' in b) jam.terima(k.posisi, k.putar.status !== 'playing');
  if ('depan' in b && k.depan) pulau.lepas();
  pulau.perbarui(k, b === k ? null : b);
  if ('setelan' in b) ukur(); else atur();
}

addEventListener('resize', ukur);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { pulau.lepas(); pulau.masuk(); } atur(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dragstart', (e) => e.preventDefault());
kaca.saatPulih = () => atur();
const antre = [];
denyut.saat((b) => { if (!k) { antre.push(b); return; } Object.assign(k, b); terapkan(b); });
await Promise.all([document.fonts.ready, document.fonts.load('600 15px Archivo')]);
k = await denyut.keadaan();
for (const b of antre) Object.assign(k, b);
ukur();
terapkan(k);
globalThis.__denyut = { pulau, jam, suara, putaran, kaca, keadaan: () => k };
