// Kendali di bawah sampul. Jam dan kemampuan Spotify sama dengan yang dipakai Pulau.
import { IKON, ULANG } from './pulau.js';
import { waktu } from '../shared/teks.js';
import { isiGeser } from './geser.js';

const $ = id => document.getElementById(id);
const tombol = Object.fromEntries([...document.querySelectorAll('[data-aksi]')].map(b => [b.dataset.aksi, b]));
const posisi = $('posisi-dok'), volume = $('volume-dok'), bunyi = $('bunyi'), tombolVolume = $('tombol-volume');
const ikon = d => '<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' + d + '</svg>';
const panah = ikon('<path d="M2 12L11.5 5.6V18.4ZM12 12L21.5 5.6V18.4Z"/>');
const jeda = ikon('<rect x="5.8" y="4.5" width="3.7" height="15" rx=".7"/><rect x="14.5" y="4.5" width="3.7" height="15" rx=".7"/>');
const putar = ikon('<path d="M6 4L20 12 6 20Z"/>');

export function pemutar(jam, keadaan) {
  let geser = false, tahan = 0, tunda, akhir = '', nilaiLama = 0.5;
  for (const [nama, b] of Object.entries(tombol)) {
    b.innerHTML = ['sebelum','berikut'].includes(nama) ? panah : IKON[nama] || putar;
    b.addEventListener('click', () => {
      const { putar } = keadaan();
      if (nama === 'acak') denyut.perintah('acak', !putar.acak);
      else if (nama === 'ulang') denyut.perintah('ulang', ULANG[putar.ulang ?? 'none'][0]);
      else denyut.perintah(nama);
    });
  }
  $('sumber').addEventListener('click', () => denyut.perintah('bukaSpotify'));
  const tutup = (ya = true) => {
    $('kontrol-volume').hidden = ya;
    tombolVolume.setAttribute('aria-expanded', String(!ya));
  };
  tombolVolume.innerHTML = IKON.volume;
  tombolVolume.addEventListener('click', () => tutup(!$('kontrol-volume').hidden));
  document.addEventListener('pointerdown', e => { if (!bunyi.contains(e.target)) tutup(); });
  bunyi.addEventListener('focusout', e => { if (!bunyi.contains(e.relatedTarget)) tutup(); });
  bunyi.addEventListener('keydown', e => {
    if (e.key === 'Escape') { tutup(); tombolVolume.focus(); e.stopPropagation(); }
  });
  function tulisVolume(v) {
    volume.value = v; isiGeser(volume);
    $('nilai-volume').textContent = volume.value + '%';
    tombolVolume.title = 'Volume Spotify · ' + volume.value + '%';
    tombolVolume.classList.toggle('bisu', v === 0);
  }
  function aturVolume(v) {
    tulisVolume(Math.max(0, Math.min(100, v)));
    tahan = performance.now() + 240;
    clearTimeout(tunda);
    tunda = setTimeout(() => denyut.perintah('volume', Number(volume.value) / 100), 30);
  }
  volume.addEventListener('input', () => aturVolume(Number(volume.value)));
  $('dok').addEventListener('wheel', e => {
    if (bunyi.hidden || !e.deltaY) return;
    e.preventDefault();
    aturVolume(Number(volume.value) + (e.deltaY < 0 ? 4 : -4));
  }, { passive: false });
  tombolVolume.addEventListener('dblclick', () => {
    const n = Number(volume.value);
    if (n) nilaiLama = n / 100;
    aturVolume(n ? 0 : nilaiLama * 100);
  });

  function waktuBaru() {
    const teks = waktu(Number(posisi.value)) + ' / ' + waktu(jam.durasi);
    if (teks !== akhir) { akhir = teks; $('waktu-dok').textContent = teks; posisi.setAttribute('aria-valuetext', teks); }
    isiGeser(posisi);
  }
  posisi.addEventListener('input', () => { geser = true; waktuBaru(); });
  posisi.addEventListener('change', () => {
    const tujuan = Number(posisi.value);
    denyut.perintah('posisi', tujuan).finally(() => { geser = false; });
  });
  posisi.addEventListener('pointercancel', () => { geser = false; });
  const maju = () => {
    if (geser || !jam.durasi) return;
    const nilai = jam.detik().toFixed(1);
    if (Number(nilai) === Number(posisi.value) && akhir) return;
    posisi.value = nilai; waktuBaru();
  };
  function perbarui(k,b) {
    const { lagu, putar: p, volume: v } = k;
    if ('lagu' in b) {
      geser = false; akhir = '';
      $('mini').style.backgroundImage = lagu?.sampul ? 'url(denyut://app/sampul/' + lagu.sampul + '.png)' : '';
      $('info-dok').title = lagu ? [lagu.judul, lagu.artis, lagu.album].filter(Boolean).join(' — ') : '';
    }
    if ('putar' in b || 'lagu' in b || 'posisi' in b) {
      const bisa = p.bisa || {}, main = p.status === 'playing';
      const { putarJeda, sebelum, berikut, acak, ulang } = tombol;
      if (putarJeda.title !== (main ? 'Jeda' : 'Putar') || !putarJeda.dataset.siap) {
        putarJeda.title = main ? 'Jeda' : 'Putar';
        putarJeda.setAttribute('aria-label', putarJeda.title);
        putarJeda.innerHTML = main ? jeda : putar; putarJeda.dataset.siap = '1';
      }
      sebelum.disabled = bisa.previous === false; berikut.disabled = bisa.next === false;
      acak.hidden = !bisa.shuffle || p.acak === null;
      ulang.hidden = !bisa.repeat || p.ulang === null;
      acak.setAttribute('aria-pressed', String(!!p.acak));
      ulang.setAttribute('aria-pressed', String(!!p.ulang && p.ulang !== 'none'));
      ulang.classList.toggle('sekali', p.ulang === 'track');
      ulang.title = ULANG[p.ulang ?? 'none'][1]; ulang.setAttribute('aria-label', ulang.title);
      posisi.disabled = !bisa.seek || !jam.durasi;
      if (Number(posisi.max) !== (jam.durasi || 1)) {
        posisi.max = jam.durasi || 1; akhir = ''; if (!jam.durasi) { posisi.value = 0; waktuBaru(); }
      }
      maju();
    }
    if ('volume' in b) {
      bunyi.hidden = !v.ada;
      if (!v.ada) tutup();
      if (performance.now() >= tahan || Math.abs(Number(volume.value) - v.nilai * 100) <= 1) tulisVolume(v.bisu ? 0 : Math.round(v.nilai * 100));
    }
  }
  return { perbarui, maju, tutup };
}
