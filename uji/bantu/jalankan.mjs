// Menjalankan aplikasi sungguhan untuk uji dan memberi akses ke tiap jendelanya.
import { _electron } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

export async function jalankan({ data = fs.mkdtempSync(path.join(os.tmpdir(), 'denyut-uji-')), layar, pembaca, lrclib, setelan, argumen = [], catat = false, diam = false } = {}) {
  if (setelan) { fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(path.join(data, 'pengaturan.json'), JSON.stringify({ sudahKenal: true, kenalPulau: true, ...setelan })); }
  const env = { ...process.env, DENYUT_DATA: data };
  if (layar) env.DENYUT_LAYAR = layar;
  if (pembaca) env.DENYUT_PEMBACA = JSON.stringify(pembaca);
  if (lrclib) env.DENYUT_LRCLIB = lrclib;
  if (catat) env.DENYUT_LOG = '1';
  if (diam) { env.DENYUT_DIAM = '1'; env.DENYUT_LAYAR = layar || '1920x1080'; argumen = ['--disable-features=CalculateNativeWinOcclusion', ...argumen]; }
  const app = await _electron.launch({ executablePath: path.join(AKAR, 'node_modules', 'electron', 'dist', 'electron.exe'), args: [...argumen, AKAR], env, timeout: 20000 });
  if (catat) app.process().stdout.on('data', (d) => process.stdout.write('  | ' + d));
  const galat = [];
  const pasang = (p) => { p.on('pageerror', (e) => galat.push(`${p.url().split('/').pop()}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') galat.push(`${p.url().split('/').pop()}: ${m.text()}`); }); };
  app.windows().forEach(pasang); app.on('window', pasang);
  const halaman = async (nama, ms = 10000) => { for (const t = Date.now(); Date.now() - t < ms; await tidur(50)) { const p = app.windows().find((w) => w.url().endsWith(`/${nama}.html`)); if (p) { await p.waitForFunction(() => globalThis.__denyut || location.pathname.includes('pengaturan') || location.pathname.includes('cari'), null, { timeout: ms }).catch(() => {}); return p; } } throw new Error('jendela tidak ada: ' + nama); };
  const utama = await halaman('utama');
  const k = () => app.evaluate(() => { const { k } = globalThis.__uji; return JSON.parse(JSON.stringify({ ...k, lirik: { ...k.lirik, baris: k.lirik.baris?.length } })); });
  const perintah = (nama, isi) => app.evaluate((_e, [n, i]) => globalThis.__uji.PERINTAH[n](i), [nama, isi]);
  const tunggu = async (uji, ms = 8000, pesan = 'waktu habis') => { for (const t = Date.now(); Date.now() - t < ms; await tidur(60)) { const s = await k(); if (uji(s)) return s; } throw new Error(pesan); };
  /** Gambar jendela dari Electron sendiri, tidak memotret layar pengguna. */
  const potret = async (nama, berkas) => { const b64 = await app.evaluate(async (_e, n) => { const { jendela } = globalThis.__uji; const w = n === 'cahaya' ? [...jendela.cahaya.values()][0] : jendela[n]; return (await w.webContents.capturePage()).toPNG().toString('base64'); }, nama); fs.writeFileSync(berkas, Buffer.from(b64, 'base64')); };
  return { app, utama, halaman, k, perintah, tunggu, potret, galat, data, tutup: async () => { await app.evaluate(({ app }) => app.quit()).catch(() => {}); await app.close().catch(() => {}); } };
}
