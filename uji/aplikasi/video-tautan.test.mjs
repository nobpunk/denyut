// Video milik pengguna sebagai wallpaper, dan tautan playlist yang disimpan.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { jalankan, tidur } from '../bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from '../bantu/contoh.mjs';

const lagu = laguPrototipe(), map = fs.mkdtempSync(path.join(os.tmpdir(), 'denyut-video-')), pendek = path.join(map, 'pendek #1 & ulang.mp4'), penuh = path.join(map, 'video musik.mp4'), bukan = path.join(map, 'catatan.txt'); let d, lrc;
const buat = (ke, detik) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=640x360:r=30:d=${detik}`, '-pix_fmt', 'yuv420p', '-g', '30', ke]);
const v = () => d.utama.evaluate(() => { const e = document.getElementById('video'), j = __denyut.jam; return { t: e.currentTime, d: e.duration, jalan: !e.paused, tampak: e.classList.contains('ada'), bisu: e.muted, posisi: j.detik(), beda: __denyut.video.beda }; });
before(async () => { buat(pendek, 6); buat(penuh, 41); fs.writeFileSync(bukan, 'x'); lrc = await serverLirik(lagu); d = await jalankan({ ...siapkanPalsu(lagu, { i: 0, pos: 8 }), lrclib: lrc.asal, diam: true, layar: '1280x720', setelan: { mode: 'cover' } }); await d.app.evaluate(({ shell }) => { globalThis.__buka = []; shell.openExternal = async (u) => { globalThis.__buka.push(u); }; }); await d.tunggu((k) => k.lagu?.sampul); });
after(async () => { const g = (d?.galat ?? []).filter((x) => !x.includes('404')); // 404 di sini berasal dari uji berkas terlarang
  await d?.tutup(); lrc?.tutup(); fs.rmSync(map, { recursive: true, force: true }); assert.deepEqual(g, []); });

test('video musik sepanjang lagu: sinkron dengan posisi lagu dan tanpa suara', async () => {
  assert.equal(await d.perintah('video', penuh), true); await d.tunggu((k) => k.suasana.nomor === 8 && k.video); await tidur(2500); let x = await v(); assert.ok(x.tampak && x.jalan && x.bisu, JSON.stringify(x)); assert.ok(Math.abs(x.t - x.posisi) < 0.25, JSON.stringify(x));
  await d.perintah('posisi', 30); await tidur(1500); x = await v(); assert.ok(Math.abs(x.t - x.posisi) < 0.25 && x.t > 30, 'setelah digeser ' + JSON.stringify(x)); await d.perintah('putarJeda'); await tidur(400); x = await v(); assert.equal(x.jalan, false, 'ikut berhenti saat dijeda'); await d.perintah('putarJeda');
});
test('video pendek diulang terus', async () => { await d.perintah('posisi', 4); await d.perintah('video', pendek); await tidur(4500); const x = await v(); let beda = Math.abs(x.t - (x.posisi % x.d)); beda = Math.min(beda, x.d - beda); assert.ok(x.jalan && beda < 0.35, JSON.stringify(x)); });
test('video diingat per lagu, dan bisa dilepas', async () => {
  await d.perintah('berikut'); await d.tunggu((k) => k.lagu.judul === 'Kabut Jam Lima' && k.video === null && k.suasana.nomor !== 8); await tidur(150); assert.equal((await v()).tampak, false); await d.perintah('sebelum'); await d.tunggu((k) => k.lagu.judul === 'Tanah Merah' && k.video && k.suasana.nomor === 8);
  await d.perintah('video', 'lepas'); const k = await d.tunggu((s) => s.video === null); assert.equal(k.suasana.sumber, 'otomatis');
});
test('suasana Video yang dikunci memakai Cover Hidup untuk lagu tanpa video', async () => { await d.perintah('video', pendek); await d.perintah('kunciSuasana', true); await d.perintah('berikut'); await d.tunggu((k) => k.lagu.judul === 'Kabut Jam Lima' && k.suasana.nomor === 7 && k.suasana.sumber === 'kunci'); await d.perintah('kunciSuasana', false); });
test('berkas selain video ditolak dan tidak bisa dibaca halaman', async () => {
  assert.equal(await d.perintah('video', bukan), false); assert.equal(await d.perintah('video', 'relatif.mp4'), false); assert.equal(await d.perintah('video', path.join(map, 'hilang.mp4')), false);
  const s = await d.utama.evaluate(async () => Promise.all(['denyut://app/video/abc', 'denyut://app/video/..%2f..%2fpackage.json', 'denyut://app/main/main.js', 'denyut://app/ui/..%5c..%5cpackage.json', 'denyut://app/sampul/..%2fpengaturan.json'].map((u) => fetch(u).then((r) => r.status)))); assert.deepEqual(s, [404, 404, 404, 404, 404]);
});
test('playlist: tambah dari papan klip, ganti nama, buka, hapus', async () => {
  const id = 'DenyutUji0000000000001'; const salin = (t) => d.app.evaluate(({ clipboard }, x) => { clipboard.readText = () => x; }, t); // papan klip pengguna tidak disentuh
    await salin('bukan tautan'); assert.equal(await d.perintah('tambahTautan'), null); assert.match((await d.k()).pesan.teks, /Salin/);
    await salin(`https://open.spotify.com/playlist/${id}?si=x`); assert.equal(await d.perintah('tambahTautan'), id); await d.perintah('tambahTautan'); assert.equal((await d.k()).setelan.tautan.length, 1, 'tidak dobel');
  await d.perintah('namaiTautan', { id, nama: 'Malam Minggu' }); await d.utama.locator('[data-tab=tautan]').evaluate((e) => e.click()); await tidur(150); assert.equal(await d.utama.locator('#tautan b').textContent(), 'Malam Minggu'); if (process.env.POTRET) await d.potret('utama', path.join(process.env.POTRET, 'playlist.png'));
  await d.utama.locator('#tautan .baris').first().evaluate((e) => e.click()); await tidur(100); assert.equal((await d.app.evaluate(() => globalThis.__buka)).at(-1), `spotify:playlist:${id}`); await d.perintah('hapusTautan', id); assert.equal((await d.k()).setelan.tautan.length, 0);
});
