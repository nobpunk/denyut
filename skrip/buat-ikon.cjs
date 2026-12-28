// Membuat ikon aplikasi dan ikon tray dari gambar SVG buatan sendiri. Jalankan: npm run ikon
const { app, BrowserWindow } = require('electron');
const fs = require('fs'); const path = require('path');
const ASET = path.join(__dirname, '..', 'src', 'ui', 'aset');

// Ikon: layar gelap dengan cahaya yang menyala di tepi bawah, dan percikan ketukan.
const besar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2019"/><stop offset="1" stop-color="#0d0a08"/></linearGradient>
<radialGradient id="b" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb35a" stop-opacity=".95"/><stop offset=".35" stop-color="#ff8a3c" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a2e" stop-opacity="0"/></radialGradient>
<linearGradient id="c" x1="0" x2="1"><stop offset="0" stop-color="#ffb35a" stop-opacity="0"/><stop offset=".25" stop-color="#ffb35a"/><stop offset=".5" stop-color="#fff1dc"/><stop offset=".75" stop-color="#ffb35a"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></linearGradient>
<clipPath id="d"><rect x="8" y="8" width="240" height="240" rx="56"/></clipPath><clipPath id="e"><rect x="48" y="56" width="160" height="136" rx="24"/></clipPath></defs>
<g clip-path="url(#d)"><rect width="256" height="256" fill="url(#a)"/><ellipse cx="128" cy="196" rx="128" ry="84" fill="url(#b)" opacity=".55"/></g>
<g clip-path="url(#e)"><rect x="48" y="56" width="160" height="136" fill="#0b0a09"/><ellipse cx="128" cy="194" rx="92" ry="74" fill="url(#b)"/></g>
<rect x="48" y="56" width="160" height="136" rx="24" fill="none" stroke="#f3e9dc" stroke-width="9"/>
<rect x="40" y="184" width="176" height="15" rx="7.5" fill="url(#c)"/>
<g fill="#fff1dc"><circle cx="128" cy="112" r="8"/><circle cx="98" cy="138" r="5"/><circle cx="160" cy="130" r="5.500"/><circle cx="146" cy="90" r="3.500"/><circle cx="112" cy="92" r="3"/></g></svg>`;
const kecil = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1a1410"/>
<rect x="5" y="6" width="22" height="17" rx="4" fill="#0b0a09" stroke="#f3e9dc" stroke-width="2.600"/><rect x="4" y="21" width="24" height="5" rx="2.500" fill="#ffb35a"/><circle cx="16" cy="13.500" r="2.200" fill="#fff1dc"/></svg>`;

const kemas = (gambar) => { // berkas .ico: kepala, daftar isi, lalu PNG tiap ukuran
  const kepala = Buffer.alloc(6 + gambar.length * 16); kepala.writeUInt16LE(1, 2); kepala.writeUInt16LE(gambar.length, 4); let di = kepala.length;
  gambar.forEach(({ s, png }, i) => { const o = 6 + i * 16; kepala.writeUInt8(s >= 256 ? 0 : s, o); kepala.writeUInt8(s >= 256 ? 0 : s, o + 1); kepala.writeUInt16LE(1, o + 4); kepala.writeUInt16LE(32, o + 6); kepala.writeUInt32LE(png.length, o + 8); kepala.writeUInt32LE(di, o + 12); di += png.length; });
  return Buffer.concat([kepala, ...gambar.map((g) => g.png)]);
};

app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false }); await w.loadURL('data:text/html,<meta charset=utf-8>');
  const gambar = async (svg, s) => ({ s, png: Buffer.from((await w.webContents.executeJavaScript(`new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${s}; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, ${s}, ${s}); ok(c.toDataURL('image/png')); }; i.onerror = no; i.src = 'data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}'; })`)).split(',')[1], 'base64') });
  const ikon = []; for (const s of [16, 20, 24, 32, 40, 48, 64, 128, 256]) ikon.push(await gambar(s <= 32 ? kecil : besar, s));
  fs.writeFileSync(path.join(ASET, 'ikon.ico'), kemas(ikon));
  const tray = []; for (const s of [16, 20, 24, 28, 32, 40, 48, 64]) tray.push(await gambar(kecil, s)); fs.writeFileSync(path.join(ASET, 'ikon-tray.ico'), kemas(tray));
  fs.writeFileSync(path.join(ASET, 'ikon.png'), (await gambar(besar, 512)).png);
  if (process.argv[2]) { fs.writeFileSync(path.join(process.argv[2], 'tray32.png'), (await gambar(kecil, 128)).png); }
  app.quit();
});
