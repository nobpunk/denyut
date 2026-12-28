// Merapikan dan membandingkan judul lagu dan nama artis.

export const dua = (n) => String(n).padStart(2, '0');
export const waktu = (d) => { const s = Math.max(0, Math.floor(d || 0)); return s >= 3600 ? `${Math.floor(s / 3600)}:${dua(Math.floor((s % 3600) / 60))}:${dua(s % 60)}` : `${Math.floor(s / 60)}:${dua(s % 60)}`; };

/** Memotong teks yang terlalu panjang di batas kata. */
export function ringkas(teks, maks) {
  if (teks.length <= maks) return teks;
  const potong = teks.slice(0, maks), di = potong.lastIndexOf(' ');
  return (di > maks * 0.6 ? potong.slice(0, di) : potong).trimEnd() + '…';
}

/** Bentuk sederhana untuk dibandingkan: huruf kecil, tanpa aksen, tanpa tanda baca. Huruf Jepang, Korea, dan Arab tetap utuh. */
export function sederhana(teks) {
  return (teks || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC')
    .toLowerCase().replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}

const EMBEL = '(?:remaster(?:ed)?|remix(?:ed)?|mono|stereo|deluxe|bonus|live|acoustic|demo|version|versi|edit|mix|single|album|original|explicit|clean|anniversary|instrumental|karaoke|sped up|slowed|reprise|ost|soundtrack|session)';
const TAMU = /[([]\s*(?:feat|ft|featuring|with|dan|bersama)\b[^)\]]*[)\]]/giu;

/** Judul tanpa embel-embel seperti "(feat. X)", "- Remastered 2011", atau "- From ...". */
export function judulPokok(judul) {
  let j = (judul || '').replace(TAMU, ' ');
  j = j.replace(/\s+(?:feat|ft)\.?\s.+$/iu, ' ');
  j = j.replace(new RegExp(`\\s+[-–—]\\s+(?:[^-–—]*\\b${EMBEL}\\b[^-–—]*|(?:from|dari)\\s.+)$`, 'iu'), ' ');
  j = j.replace(new RegExp(`[(\\[][^()\\[\\]]*\\b(?:${EMBEL}|from|dari)\\b[^()\\[\\]]*[)\\]]`, 'giu'), ' ');
  j = j.replace(/\s+/g, ' ').trim();
  return j || (judul || '').trim();
}

/** "A, B & C feat. D" menjadi ["A", "B", "C", "D"]. */
export function daftarArtis(artis) {
  return (artis || '').split(/\s*(?:,|;|\/|&|\+|\bfeat\.?|\bft\.?|\bfeaturing\b|\s+x\s+|\s+and\s+|\s+dan\s+)\s*/iu).map((a) => a.trim()).filter(Boolean);
}

const kataUnik = (t) => new Set(sederhana(t).split(' ').filter(Boolean));

/** 0 sampai 1: seberapa mirip dua teks berdasarkan katanya. */
export function kemiripan(a, b) {
  const x = sederhana(a), y = sederhana(b);
  if (!x || !y) return 0;
  if (x === y || x.replace(/ /g, '') === y.replace(/ /g, '')) return 1;
  const p = kataUnik(a), q = kataUnik(b);
  let sama = 0;
  for (const k of p) if (q.has(k)) sama++;
  return sama / Math.max(p.size, q.size);
}

export function judulCocok(a, b) {
  return Math.max(kemiripan(a, b), kemiripan(judulPokok(a), judulPokok(b)));
}

export function artisCocok(a, b) {
  if (kemiripan(a, b) === 1) return 1;
  const p = daftarArtis(a).map(sederhana), q = daftarArtis(b).map(sederhana);
  if (p.some((x) => q.includes(x))) return 0.95;
  return Math.max(0, ...p.flatMap((x) => q.map((y) => kemiripan(x, y))));
}

/** Kunci tetap untuk satu lagu, dipakai menyimpan geseran lirik, suasana, dan tempo. */
export function kunciLagu({ title, artist, album }) {
  // Judul yang isinya tanda baca semua (ada!) dipakai apa adanya.
  return [artist, title, album].map((t) => sederhana(t) || (t || '').trim().toLowerCase()).join('|');
}

/** Yang diputar Spotify gratis di sela lagu, bukan lagu. */
export function iklan({ title, artist, album }) {
  const t = (title || '').trim().toLowerCase();
  if (/^(advertisement|iklan|spotify)$/.test(t)) return true;
  return !artist && !album && t === '';
}
