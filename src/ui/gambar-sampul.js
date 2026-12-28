// Mengolah cover 300 x 300 dari Windows menjadi poster tegak 3:4 untuk kartu.
const alamat = (id) => `denyut://app/sampul/${id}.png`;
const simpan = { poster: new Map() };
const MAKS = 24;

export async function muatSampul(id) {
  const gambar = new Image();
  gambar.decoding = 'async';
  gambar.src = alamat(id);
  await gambar.decode();
  return gambar;
}

const kanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const jadikanAlamat = (c, jenis, mutu) => new Promise((selesai) => c.toBlob((b) => selesai(URL.createObjectURL(b)), jenis, mutu));

function ingat(peta, id, buat) {
  if (!id) return Promise.resolve(null);
  if (!peta.has(id)) {
    peta.set(id, buat().catch(() => { peta.delete(id); return null; }));
    if (peta.size > MAKS) { const [lama, janji] = peta.entries().next().value; peta.delete(lama); janji.then((u) => u && setTimeout(() => URL.revokeObjectURL(u), 5000)); }
  }
  return peta.get(id);
}

/**
 * Cover lagu selalu persegi, sedangkan kartunya tegak 3:4 seperti prototipe. Supaya gambarnya tidak terpotong di kiri dan kanan,
 * cover ditaruh utuh di tengah, lalu bagian atas dan bawah diisi pantulannya yang diburamkan.
 */
export const poster = (id) => ingat(simpan.poster, id, async () => {
  const gambar = await muatSampul(id), W = 540, H = 720, S = W, atas = (H - S) / 2;
  // Podcast dan sebagian lagu lokal punya gambar yang sudah tegak. Yang ini langsung dipakai.
  if (gambar.naturalWidth / gambar.naturalHeight < 0.86) return tegak(gambar, W, H);
  const c = kanvas(W, H), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#17120e'; g.fillRect(0, 0, W, H);

  const susun = kanvas(W + 80, H + 80), b = susun.getContext('2d');
  b.imageSmoothingQuality = 'high'; b.translate(40, 40);
  for (const [balik, y] of [[1, atas], [-1, atas], [-1, atas + S * 2]]) { b.save(); b.translate(-40, y); b.scale(1, balik); b.drawImage(gambar, 0, 0, S + 80, S); b.restore(); }
  g.filter = 'blur(9px)'; g.drawImage(susun, -40, -40); g.filter = 'none';

  // Tepi atas dan bawah cover dibuat menyatu dengan pantulannya.
  const m = kanvas(S, S), k = m.getContext('2d');
  k.imageSmoothingQuality = 'high'; k.drawImage(gambar, 0, 0, S, S);
  k.globalCompositeOperation = 'destination-in';
  const q = k.createLinearGradient(0, 0, 0, S);
  q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.035, '#000'); q.addColorStop(0.965, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)');
  k.fillStyle = q; k.fillRect(0, 0, S, S);
  g.drawImage(m, 0, atas);

  const gelap = g.createLinearGradient(0, 0, 0, H), tepi = atas / H;
  gelap.addColorStop(0, 'rgba(11,10,9,.42)'); gelap.addColorStop(tepi, 'rgba(11,10,9,0)'); gelap.addColorStop(1 - tepi, 'rgba(11,10,9,0)'); gelap.addColorStop(1, 'rgba(11,10,9,.5)');
  g.fillStyle = gelap; g.fillRect(0, 0, W, H);
  return jadikanAlamat(c, 'image/webp', 0.92);
});

function tegak(gambar, W, H) {
  const c = kanvas(W, H), g = c.getContext('2d'), s = Math.max(W / gambar.naturalWidth, H / gambar.naturalHeight), w = gambar.naturalWidth * s, h = gambar.naturalHeight * s;
  g.imageSmoothingQuality = 'high'; g.drawImage(gambar, (W - w) / 2, (H - h) / 2, w, h);
  return jadikanAlamat(c, 'image/webp', 0.92);
}
