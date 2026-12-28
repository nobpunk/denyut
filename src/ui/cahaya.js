// Cahaya tepi di jendelanya sendiri: selalu di atas aplikasi lain dan klik mouse tembus.
import { fit } from '../shared/ukuran.js';
import { CahayaTepi } from './cahaya-tepi.js';
import { Denyutan } from './denyutan.js';
import { Putaran } from './putaran.js';

const kanvas = document.getElementById('kanvas');
const gerakMinim = matchMedia('(prefers-reduced-motion: reduce)');
const suara = new Denyutan(), tepi = new CahayaTepi(kanvas, suara.sm), putaran = new Putaran(gambar);
putaran.saatBerubah = ukurKanvas;
let k = null, ukur = { w: 1, h: 1, r: 1 };

function ukurKanvas() {
  const skala = fit(innerWidth, innerHeight), r = Math.min(1.25, devicePixelRatio || 1) * putaran.kualitas;
  const w = Math.round(innerWidth * r), h = Math.round(innerHeight * r);
  if (kanvas.width !== w || kanvas.height !== h) { kanvas.width = w; kanvas.height = h; }
  ukur = { w: innerWidth / skala, h: innerHeight / skala, r: r * skala };
}

function lukis(hit, p, dt) {
  // Saat dijeda cahayanya ikut meredup, tidak dibiarkan menyala penuh di atas pekerjaan pengguna.
  const redup = gerakMinim.matches ? 0.8 : 0.4 + 0.6 * suara.laju;
  const kerja = k.mode === 'kerja' || (!k.depan && (k.tertutup || k.pulauMelayang));
  const terang = Math.min(k.setelan.cahaya, kerja ? k.setelan.cahayaKerja : 100);
  tepi.gambar({ w: ukur.w, h: ukur.h, piksel: ukur.r, t: suara.waktu, dt, p, palet: k.setelan.warna.tepi ? [k.setelan.warna.tepi] : k.rupa.palet, terang: (terang / 100) * redup, tebal: k.setelan.tebal, hit, laju: suara.laju });
}

function gambar(dt) {
  if (!k?.lagu) { putaran.henti(); tepi.bersihkan(); return; }
  const hit = suara.langkah(dt), kuat = k.setelan.beat;
  lukis(hit && kuat > 0, suara.denyut * kuat, dt * Math.max(0.15, suara.laju));
  if (suara.berhenti) { tepi.percik.length = 0; lukis(false, 0, 0); putaran.henti(); }
}

function atur() {
  if (!k) return;
  suara.main = !!k.lagu && k.putar.status === 'playing' && k.tampil;
  putaran.batas = k.baterai ? 30 : 60;
  if (!k.lagu) { putaran.henti(); tepi.bersihkan(); return; }
  if (gerakMinim.matches) { putaran.henti(); tepi.percik.length = 0; suara.laju = 0; lukis(false, 0, 0); return; }
  if (suara.main || !suara.berhenti) putaran.mulai();
  else if (!putaran.jalan) lukis(false, 0, 0);
}

addEventListener('resize', () => { ukurKanvas(); atur(); });
gerakMinim.addEventListener('change', atur);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ukurKanvas(); atur(); } });
const antre = [];
denyut.saat((b) => { if (!k) { antre.push(b); return; } Object.assign(k, b); if (['lagu', 'putar', 'rupa', 'setelan', 'baterai', 'tampil', 'mode', 'depan', 'tertutup', 'pulauMelayang'].some((n) => n in b)) atur(); });
ukurKanvas();
k = await denyut.keadaan();
for (const b of antre) Object.assign(k, b);
atur();
globalThis.__denyut = { putaran, suara, tepi, keadaan: () => k };
