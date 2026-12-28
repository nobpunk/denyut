// Halaman aplikasi dibuka lewat alamat denyut://app/ yang hanya bisa membaca berkas aplikasi sendiri dan cover di folder data.
import { protocol } from 'electron';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import path from 'node:path';
import { catat } from './catatan.js';

const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const KEBIJAKAN = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' blob:; media-src 'self' blob:; base-uri 'none'; form-action 'none'";

export function daftarkanSkema() {
  protocol.registerSchemesAsPrivileged([{ scheme: 'denyut', privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } }]);
}

export const JENIS_VIDEO = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/mp4', '.mkv': 'video/x-matroska' };

/** Video dikirim sepotong-sepotong sesuai permintaan, supaya bisa dilompati ke posisi mana pun. */
async function kirimVideo(berkas, minta) {
  const { size } = await fs.stat(berkas), m = /bytes=(\d*)-(\d*)/.exec(minta.headers.get('range') || '');
  const dari = m?.[1] ? Number(m[1]) : m?.[2] ? Math.max(0, size - Number(m[2])) : 0, sampai = Math.min(size - 1, m?.[1] && m?.[2] ? Number(m[2]) : size - 1);
  if (dari >= size || dari > sampai) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const kepala = { 'Content-Type': JENIS_VIDEO[path.extname(berkas).toLowerCase()], 'Accept-Ranges': 'bytes', 'Content-Length': String(sampai - dari + 1) };
  if (m) kepala['Content-Range'] = `bytes ${dari}-${sampai}/${size}`;
  return new Response(Readable.toWeb(createReadStream(berkas, { start: dari, end: sampai })), { status: m ? 206 : 200, headers: kepala });
}

/** @param {{ sumber: string, sampul: string, video: (id: string) => string|null }} o video hanya memberi berkas yang dipilih sendiri oleh pengguna */
export function layani({ sumber, sampul, video }) {
  protocol.handle('denyut', async (minta) => {
    const { host, pathname } = new URL(minta.url);
    const bagian = decodeURIComponent(pathname).split('/').filter(Boolean);
    if (host === 'app' && bagian[0] === 'video') { const v = video(bagian[1]); try { return v ? await kirimVideo(v, minta) : new Response('tidak ada', { status: 404 }); } catch { return new Response('tidak ada', { status: 404 }); } }
    const [akar, sisa] = bagian[0] === 'sampul' ? [sampul, bagian.slice(1)] : [sumber, bagian];
    const berkas = path.join(akar, ...sisa), jenis = JENIS[path.extname(berkas)];
    // Alamat dengan ".." atau di luar kedua folder itu ditolak.
    if (host !== 'app' || !jenis || !['ui', 'shared', 'sampul'].includes(bagian[0]) || !berkas.startsWith(akar + path.sep)) return new Response('tidak ada', { status: 404 });
    try {
      const isi = await fs.readFile(berkas);
      const kepala = { 'Content-Type': jenis, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': bagian[0] === 'sampul' ? 'max-age=31536000, immutable' : 'no-cache' };
      if (jenis.startsWith('text/html')) kepala['Content-Security-Policy'] = KEBIJAKAN;
      return new Response(isi, { headers: kepala });
    } catch { catat('protokol', 'berkas tidak ada:', bagian.join('/')); return new Response('tidak ada', { status: 404 }); }
  });
}

export const alamatHalaman = (halaman) => `denyut://app/ui/${halaman}.html`;
export const alamatSampul = (id) => `denyut://app/sampul/${id}.png`;
