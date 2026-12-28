// Catatan kejadian untuk mencari masalah. Disimpan di folder data, paling banyak dua berkas @ 400 KB.
// Judul lagu dan lirik tidak pernah ditulis di sini.
import fs from 'node:fs';
import path from 'node:path';

const MAKS = 400 * 1024;
let berkas = null;

export function siapkanCatatan(folder) {
  try {
    fs.mkdirSync(folder, { recursive: true });
    berkas = path.join(folder, 'denyut.log');
    if (fs.existsSync(berkas) && fs.statSync(berkas).size > MAKS) fs.renameSync(berkas, path.join(folder, 'denyut-lama.log'));
  } catch { berkas = null; }
}

export function catat(bagian, ...isi) {
  const teks = isi.map((x) => (x instanceof Error ? `${x.name}: ${x.message}` : typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ');
  const baris = `${new Date().toISOString()} [${bagian}] ${teks}`;
  if (process.env.DENYUT_LOG) console.log(baris);
  if (berkas) fs.appendFile(berkas, baris + '\n', () => {});
}
