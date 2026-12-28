// Mengurai lirik dari LRCLIB menjadi baris dan kata yang punya waktu. Semua waktu dalam detik.
//
// Bentuk hasilnya:
//   { jenis: 'waktu', perKata: boolean, baris: [{ mulai, akhir, teks, kata: [{ teks, mulai, spasi }] }] }
//   { jenis: 'polos', baris: [{ teks }] }
//   { jenis: 'instrumental' } atau { jenis: 'kosong' }

const TANDA = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const TANDA_KATA = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g;
const detik = (m, s, p) => Number(m) * 60 + Number(s) + (p ? Number(p) / Math.pow(10, p.length) : 0);
const rapikan = (t) => (t || '').replace(/[\u200b-\u200d\u2060\ufeff](?![\p{L}\p{M}])/gu, '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);

const TANPA_SPASI = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}ー々〆]/u;
const BAHASA = [[/[\p{Script=Hiragana}\p{Script=Katakana}ー]/u, 'ja'], [/\p{Script=Thai}/u, 'th'], [/\p{Script=Khmer}/u, 'km'], [/\p{Script=Lao}/u, 'lo'], [/\p{Script=Myanmar}/u, 'my'], [/\p{Script=Han}/u, 'zh']];
const pemisah = new Map();
function segmen(teks, bahasa) {
  if (!pemisah.has(bahasa)) pemisah.set(bahasa, new Intl.Segmenter(bahasa, { granularity: 'word' }));
  return [...pemisah.get(bahasa).segment(teks)];
}

/**
 * Memecah satu baris menjadi kata. spasi: true kalau setelah kata itu ada spasi.
 * Bahasa yang ditulis tanpa spasi (Jepang, Mandarin, Thai) dipisah dengan Intl.Segmenter.
 */
export function pecahKata(teks, bahasaLagu) {
  const hasil = [];
  for (const potong of rapikan(teks).split(' ')) {
    if (!potong) continue;
    if (!TANPA_SPASI.test(potong)) { hasil.push({ teks: potong, spasi: true }); continue; }
    const bahasa = bahasaLagu || (BAHASA.find(([pola]) => pola.test(potong)) || [null, 'ja'])[1];
    let awal = hasil.length;
    for (const { segment, isWordLike } of segmen(potong, bahasa)) {
      // Tanda baca ditempel ke kata sebelumnya. Kurung buka menunggu kata berikutnya.
      const akhir = hasil[hasil.length - 1];
      if (!isWordLike && hasil.length > awal && !/^[\p{Ps}\p{Pi}]/u.test(segment)) akhir.teks += segment;
      else if (hasil.length > awal && /^[\p{Ps}\p{Pi}]+$/u.test(akhir.teks)) akhir.teks += segment;
      else hasil.push({ teks: segment, spasi: false });
    }
    if (hasil.length > awal) hasil[hasil.length - 1].spasi = true;
  }
  if (hasil.length) hasil[hasil.length - 1].spasi = false;
  return hasil;
}

/** Lagu berbahasa Jepang sering punya baris yang isinya kanji semua. Bahasa ditentukan dari seluruh lirik, bukan per baris. */
export function bahasaTanpaSpasi(teks) {
  if (!TANPA_SPASI.test(teks)) return null;
  return BAHASA.find(([pola]) => pola.test(teks))[1];
}

/** Lama bernyanyi yang wajar untuk satu baris, dipakai kalau setelah baris itu ada jeda musik yang panjang. */
const lamaWajar = (kata) => 0.9 + kata.reduce((a, k) => a + 0.24 + 0.055 * [...k.teks].length, 0) * 1.25;

/** Waktu per kata tidak tersedia: kata dibagi rata di dalam baris. Hasilnya perkiraan. */
export function bagiRata(kata, mulai, akhir) {
  const ruang = Math.max(0.2, Math.min((akhir - mulai) * 0.82, lamaWajar(kata)));
  kata.forEach((k, i) => { k.mulai = mulai + (ruang * i) / kata.length; });
  return kata;
}

export function uraiLRC(teks) {
  const baris = [];
  let geser = 0;
  for (const mentah of (teks || '').split(/\r?\n/)) {
    const g = mentah.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]/i);
    if (g) { geser = Number(g[1]) / 1000; continue; }
    TANDA.lastIndex = 0;
    const waktu = [];
    let sampai = 0, m;
    while ((m = TANDA.exec(mentah)) && mentah.slice(sampai, m.index).trim() === '') { waktu.push(detik(m[1], m[2], m[3])); sampai = TANDA.lastIndex; }
    if (!waktu.length) continue;
    const isi = mentah.slice(sampai);
    for (const mulai of waktu) baris.push({ mulai: Math.max(0, mulai - geser), ...uraiIsi(isi, mulai - geser, geser) });
  }
  return baris;
}

/** Sebagian LRC menaruh waktu tiap kata di antara tanda <mm:ss.xx>. */
function uraiIsi(isi, mulai, geser) {
  TANDA_KATA.lastIndex = 0;
  if (!TANDA_KATA.test(isi)) return { teks: rapikan(isi) };
  TANDA_KATA.lastIndex = 0;
  const kata = [];
  let m, di = mulai, sampai = 0;
  const tambah = (t) => { if (t.trim()) kata.push({ teks: rapikan(t), mulai: di, spasi: /\s$/.test(t) }); else if (t && kata.length) kata[kata.length - 1].spasi = true; };
  while ((m = TANDA_KATA.exec(isi))) { tambah(isi.slice(sampai, m.index)); di = detik(m[1], m[2], m[3]) - geser; sampai = TANDA_KATA.lastIndex; }
  tambah(isi.slice(sampai));
  return { teks: rapikan(isi.replace(TANDA_KATA, '')), kata };
}

/** @param {object} dok isi berkas Lyricsfile yang sudah diurai dari YAML */
export function uraiLyricsfile(dok) {
  if (!dok || typeof dok !== 'object' || !Array.isArray(dok.lines)) return [];
  const angka = (v) => (typeof v === 'number' && Number.isFinite(v) ? v / 1000 : null);
  const baris = [];
  for (const b of dok.lines) {
    const mulai = angka(b?.start_ms);
    if (mulai === null) continue;
    const hasil = { mulai, teks: rapikan(String(b.text ?? '')) };
    const akhir = angka(b.end_ms);
    if (akhir !== null && akhir > mulai) hasil.akhir = akhir;
    if (Array.isArray(b.words)) {
      const kata = [];
      for (const w of b.words) {
        const t = String(w?.text ?? ''), di = angka(w?.start_ms);
        if (di === null) { kata.length = 0; break; }
        if (!t.trim()) { if (kata.length) kata[kata.length - 1].spasi = true; continue; }
        if (/^\s/.test(t) && kata.length) kata[kata.length - 1].spasi = true;
        kata.push({ teks: rapikan(t), mulai: di, spasi: /\s$/.test(t) });
      }
      if (kata.length) hasil.kata = kata;
    }
    baris.push(hasil);
  }
  return baris;
}

/** Mengurutkan baris, menentukan akhir tiap baris, dan melengkapi waktu tiap kata. */
export function susun(baris, durasi = 0) {
  const urut = baris.filter((b) => Number.isFinite(b.mulai)).sort((a, b) => a.mulai - b.mulai);
  // Baris kosong berturut-turut cukup satu. Baris kosong menandai jeda musik.
  const bersih = urut.filter((b, i) => b.teks || (i > 0 && urut[i - 1].teks));
  if (!bersih.some((b) => b.teks)) return { jenis: 'kosong' };
  const bahasa = bahasaTanpaSpasi(bersih.map((b) => b.teks).join('\n'));
  let perKata = false;
  bersih.forEach((b, i) => {
    const berikut = bersih[i + 1]?.mulai ?? Math.max(durasi || 0, b.mulai + 6);
    const akhir = Math.max(b.mulai + 0.2, Math.min(berikut, b.akhir ?? berikut));
    if (b.kata?.length) {
      perKata = true;
      b.kata = b.kata.map((k) => ({ ...k, mulai: Math.max(b.mulai, Math.min(k.mulai, berikut)) }));
      b.kata[b.kata.length - 1].spasi = false;
    } else b.kata = bagiRata(pecahKata(b.teks, bahasa), b.mulai, akhir);
    b.akhir = akhir;
  });
  return { jenis: 'waktu', perKata, baris: bersih };
}

/** Memilih bentuk lirik terbaik dari satu hasil LRCLIB. @param {(teks: string) => object} uraiYaml */
export function dariLRCLIB(rekam, uraiYaml) {
  if (!rekam) return { jenis: 'kosong' };
  const durasi = Number(rekam.duration) || 0;
  if (rekam.hasWordSync && rekam.lyricsfile) {
    try {
      const h = susun(uraiLyricsfile(uraiYaml(rekam.lyricsfile)), durasi);
      if (h.jenis === 'waktu') return h;
    } catch { /* berkasnya rusak, pakai LRC biasa */ }
  }
  if (rekam.syncedLyrics) {
    const h = susun(uraiLRC(rekam.syncedLyrics), durasi);
    if (h.jenis === 'waktu') return h;
  }
  if (rekam.plainLyrics?.trim()) {
    const baris = rekam.plainLyrics.split(/\r?\n/).map((t) => ({ teks: rapikan(t) }));
    while (baris.length && !baris[0].teks) baris.shift();
    while (baris.length && !baris[baris.length - 1].teks) baris.pop();
    const rapat = baris.filter((b, i) => b.teks || baris[i - 1]?.teks);
    if (rapat.length) return { jenis: 'polos', baris: rapat };
  }
  return { jenis: rekam.instrumental ? 'instrumental' : 'kosong' };
}

/** Nomor baris yang sedang dinyanyikan, atau -1 sebelum baris pertama. */
export function barisAktif(baris, t) {
  let a = 0, b = baris.length - 1, hasil = -1;
  while (a <= b) { const m = (a + b) >> 1; if (baris[m].mulai <= t) { hasil = m; a = m + 1; } else b = m - 1; }
  return hasil;
}
