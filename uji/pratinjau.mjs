// Tangkap jendela uji saja, lalu gabungkan lapisan yang ditampilkan Windows.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { jalankan, tidur } from './bantu/jalankan.mjs';
import { laguPrototipe, serverLirik, siapkanPalsu } from './bantu/contoh.mjs';
const lagu = laguPrototipe(), lrc = await serverLirik(lagu);
const [layar = '1440x810', i = '0'] = process.argv.slice(2);
const dataUji = siapkanPalsu(lagu,{i:Number(i),pos:12},lagu.filter((_,j)=>j!==Number(i)));
const hasil = path.resolve('hasil','pratinjau');
fs.mkdirSync(hasil, {recursive:true});
let d;
try {
  d = await jalankan({...dataUji, diam:true, layar, lrclib:lrc.asal, setelan:{mode:'cover',panel:{daftar:true},pulauDesktop:false,menepi:false,kunci:{nyala:true,suasana:9},pintasan:'CommandOrControl+Alt+Shift+F9'}});
  await d.tunggu(k=>k.lagu?.sampul && k.lirik.keadaan==='waktu');
  const cahaya = await d.halaman('cahaya');
  const potret = async nama=>{
    const badan = path.join(d.data,'utama.png'), tepi = path.join(d.data,'tepi.png');
    await d.potret('utama',badan); await d.potret('cahaya',tepi);
    execFileSync('ffmpeg',['-loglevel','error','-y','-i',badan,'-i',tepi,'-filter_complex','[0][1]overlay=0:0:format=auto','-frames:v','1',path.join(hasil,nama+'-'+layar+'.png')],{windowsHide:true});
  };
  await tidur(2600);
  await potret('cover');
  for (const p of [d.utama,cahaya]) console.log(await p.evaluate(()=>[__denyut.putaran.ukur.fps,__denyut.putaran.kualitas]));
  await d.perintah('mode','lirik'); await tidur(850);
  // Tunggu animasi masuk kata selesai agar gambar diam tetap terbaca.
  await d.utama.waitForFunction(() => {
    const t = __denyut.tampilanLirik;
    return t.kata.length && t.masuk === t.kata.length &&
      !document.querySelector('#kini').getAnimations({subtree:true}).some(a => a.animationName === 'naik');
  },null,{timeout:4800}).catch(()=>{});
  await potret('lirik');
  await d.perintah('setelan',{panel:{suasana:true}}); await tidur(850); await potret('suasana');
  await d.app.evaluate(()=>globalThis.__uji.pembaca.perintah('uji',{isi:{jalan:false,sesi:false}}));
  await tidur(1250); await d.potret('utama',path.join(hasil,'diam-'+layar+'.png'));
  console.log(d.galat);
} finally {
  await d?.tutup(); lrc.tutup();
  fs.rmSync(dataUji.data,{recursive:true,force:true});
}
