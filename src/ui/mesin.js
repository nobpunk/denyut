// Mesin suara. Mendengar suara PC secara langsung, menghitung 48 pita frekuensi, ketukan, dan tempo, lalu mengirimnya ke jendela lain.
// Suara hanya lewat di memori: tidak direkam, tidak disimpan, tidak dikirim ke internet, dan tidak diputar ulang ke speaker.
import { PengolahPita, JUMLAH_PITA } from '../shared/pita.js';
import { PendeteksiKetukan } from '../shared/ketukan.js';
import { PembacaTempo, PengukurBunyiBaru } from '../shared/tempo.js';

const FFT = 2048, SELANG = 8; // ms antar hitungan
const pendengar = new Set();
let ac = null, an = null, aliran = null, detak = 0;
let pita = null, ketukan = null, bunyi = null, db = null;
const tempo = new PembacaTempo();
let mau = false, sedangMembuka = null, lalu = 0, hitungLagi = 0, genap = 0, kunciLagu = null, bpmTerkirim = 0;
let senyapSejak = 0, cobaLagi = 0, jedaCoba = 4000, keadaan = 'mati';

window.addEventListener('message', (e) => {
  if (e.source !== window || e.data?.jalur !== 'pendengar' || !e.ports[0]) return;
  const p = { jalur: e.ports[0], aktif: true };
  p.jalur.onmessage = ({ data }) => { p.aktif = data !== 'jeda'; };
  p.jalur.onclose = () => pendengar.delete(p); // jendelanya ditutup atau dimuat ulang
  pendengar.add(p);
});

const lapor = (isi) => denyut.perintah('mesin', isi);
function kabarkan(baru, sebab) { if (baru !== keadaan) { keadaan = baru; lapor({ suara: baru, sebab }); } }

async function bukaSuara() {
  // Chromium mewajibkan video. Proses utama memberi jendela kosong ini sendiri sebagai gambarnya, dan langsung dimatikan.
  const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  s.getVideoTracks().forEach((t) => { t.stop(); s.removeTrack(t); });
  const trek = s.getAudioTracks()[0];
  if (!trek) throw new Error('tidak ada jalur suara');
  if (!mau) { trek.stop(); return; }
  tutupSuara();
  aliran = s;
  trek.addEventListener('ended', () => { if (aliran === s && mau) mulaiUlang(500); });
  ac = new AudioContext({ latencyHint: 'interactive' });
  await ac.resume();
  an = ac.createAnalyser();
  an.fftSize = FFT; an.smoothingTimeConstant = 0; // perataan dihitung sendiri supaya tidak bergantung laju hitungan
  ac.createMediaStreamSource(s).connect(an); // tidak disambungkan ke speaker, jadi suaranya tidak dobel
  db = new Float32Array(an.frequencyBinCount);
  const lama = pita;
  pita = new PengolahPita(ac.sampleRate, FFT); pita.lanjutkan(lama);
  ketukan = new PendeteksiKetukan(ac.sampleRate, FFT);
  bunyi = new PengukurBunyiBaru();
  senyapSejak = 0; lalu = performance.now();
}

function tutupSuara() {
  aliran?.getTracks().forEach((t) => t.stop());
  ac?.close().catch(() => {});
  aliran = ac = an = null;
}

function buka() {
  sedangMembuka ??= bukaSuara().then(() => { kabarkan(mau ? 'jalan' : 'mati'); }, (e) => {
    kabarkan('gagal', `${e.name}: ${e.message}`);
    cobaLagi = performance.now() + (jedaCoba = Math.min(60000, jedaCoba * 1.6));
  }).finally(() => { sedangMembuka = null; });
  return sedangMembuka;
}

let tundaUlang = 0;
function mulaiUlang(ms) { clearTimeout(tundaUlang); tundaUlang = setTimeout(() => { if (mau) minta(); }, ms); }
/** Chromium hanya mau membuka suara setelah "sentuhan" pengguna, dan itu hanya bisa diberikan proses utama. */
const minta = () => lapor({ buka: true });

function hitung() {
  const t = performance.now(), dt = Math.min(0.1, (t - lalu) / 1000);
  if (!an || dt <= 0) { if (mau && !sedangMembuka && t > cobaLagi) { cobaLagi = t + jedaCoba; minta(); } return; }
  lalu = t;
  an.getFloatFrequencyData(db);
  pita.olah(db, dt);
  const kuat = ketukan.olah(db, t / 1000, dt);
  tempo.tambah(t / 1000, pita.hening ? 0 : bunyi.olah(pita.mentah, t / 1000));

  if (kuat) lapor({ ketuk: kuat }); // untuk ikon di dekat jam
  genap ^= 1;
  if (kuat || genap) {
    const data = new Float32Array(JUMLAH_PITA + 2);
    data.set(pita.nilai); data[JUMLAH_PITA] = kuat; data[JUMLAH_PITA + 1] = pita.bas();
    for (const p of pendengar) if (p.aktif) p.jalur.postMessage(data);
  }

  if (t >= hitungLagi) {
    hitungLagi = t + 1000;
    const bpm = pita.hening ? 0 : tempo.hitung();
    if (bpm && Math.abs(bpm - bpmTerkirim) >= 0.5) { bpmTerkirim = bpm; lapor({ bpm, kunci: kunciLagu }); }

    // Spotify memutar tapi tidak ada suara sama sekali: mungkin speaker utamanya baru diganti. Dibuka ulang dengan jeda yang memanjang.
    if (!pita.hening) { senyapSejak = 0; jedaCoba = 4000; if (keadaan === 'senyap') kabarkan('jalan'); }
    else if (!senyapSejak) senyapSejak = t;
    else if (t - senyapSejak > jedaCoba + 1500) { kabarkan('senyap'); senyapSejak = t; jedaCoba = Math.min(60000, jedaCoba * 1.8); minta(); }
  }
}

globalThis.mesin = {
  mulai() { mau = true; lalu = performance.now(); if (!detak) detak = setInterval(hitung, SELANG); if (!an) return buka(); },
  buka() { if (mau) return buka(); },
  /** Dijeda: berhenti menghitung, tapi jalur suaranya dibiarkan sebentar supaya cepat hidup lagi. */
  jeda() { mau = false; clearInterval(detak); detak = 0; },
  lepas() { if (!mau) { tutupSuara(); kabarkan('mati'); } },
  alatBerubah() { if (mau) { senyapSejak = 0; mulaiUlang(600); } else tutupSuara(); }
};

denyut.saat((b) => gantiLagu(b));
function gantiLagu(b) {
  if (!('lagu' in b) || b.lagu?.kunci === kunciLagu) return;
  kunciLagu = b.lagu?.kunci ?? null; bpmTerkirim = 0;
  tempo.kosongkan(); bunyi?.kosongkan();
}
gantiLagu(await denyut.keadaan());
globalThis.__denyut = { get keadaan() { return keadaan; }, get pita() { return pita; }, tempo, get ketukan() { return ketukan; }, get db() { return db; }, pendengar };
