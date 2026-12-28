// Membangun program pembaca lagu (C#) menjadi satu .exe yang membawa .NET sendiri. Butuh .NET 10 SDK. Jalankan: npm run pembaca
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const proyek = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pembaca-lagu'), hasil = path.join(proyek, 'terbit');
const punyaSdk = (p) => { try { return /^10\./m.test(execFileSync(p, ['--list-sdks'], { encoding: 'utf8', windowsHide: true })); } catch { return false; } };
const dotnet = ['dotnet', path.join(os.homedir(), '.dotnet', 'dotnet.exe')].find(punyaSdk);
if (!dotnet) { console.error('.NET 10 SDK tidak ditemukan. Pasang dari https://dotnet.microsoft.com/download/dotnet/10.0 lalu jalankan lagi.'); process.exit(1); }

const r = spawnSync(dotnet, ['publish', path.join(proyek, 'PembacaLagu.csproj'), '-c', 'Release', '-o', hasil, '-v', 'minimal'], { stdio: 'inherit', env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } });
if (r.status !== 0) process.exit(r.status ?? 1);
const exe = path.join(hasil, 'pembaca-lagu.exe');
console.log(`Selesai: ${exe} (${(fs.statSync(exe).size / 1048576).toFixed(1)} MB)`);
