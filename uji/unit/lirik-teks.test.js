import test from 'node:test';
import assert from 'node:assert/strict';
import YAML from 'yaml';
import { uraiLRC, uraiLyricsfile, susun, dariLRCLIB, pecahKata, barisAktif, bagiRata } from '../../src/shared/lirik.js';
import { judulPokok, daftarArtis, judulCocok, artisCocok, sederhana, waktu, kunciLagu, iklan } from '../../src/shared/teks.js';

// Semua baris di sini karangan sendiri untuk uji, bukan lirik lagu.
const LRC = '[ar:Penguji]\n[00:10.50]Jejak kaki di tanah merah\n[00:14.00]Debu menempel di nama kita\n[00:18.00]\n[00:30.25]Rumah jauh langkah dekat\n';

test('LRC biasa', () => {
  const h = susun(uraiLRC(LRC), 60);
  assert.equal(h.jenis, 'waktu'); assert.equal(h.perKata, false); assert.equal(h.baris.length, 4);
  assert.equal(h.baris[0].mulai, 10.5); assert.equal(h.baris[0].akhir, 14); assert.equal(h.baris[2].teks, '');
  assert.deepEqual(h.baris[0].kata.map((k) => k.teks), ['Jejak', 'kaki', 'di', 'tanah', 'merah']);
  assert.equal(h.baris[0].kata[0].mulai, 10.5);
  assert.ok(h.baris[0].kata.every((k, i, a) => i === 0 || k.mulai > a[i - 1].mulai)); assert.ok(h.baris[0].kata.at(-1).mulai < 14);
});

test('tanda waktu ganda, tiga angka, titik dua, dan offset', () => {
  const b = uraiLRC('[offset:+500]\n[00:01.00][00:05:50]Ulang lagi\n[1:02.345]Tiga angka');
  assert.deepEqual(b.map((x) => x.mulai), [0.5, 5, 61.845]);
  assert.equal(b[1].teks, 'Ulang lagi');
});

test('LRC dengan waktu per kata', () => {
  const h = susun(uraiLRC('[00:05.00]<00:05.00>Satu <00:05.40>dua <00:06.10>tiga\n[00:08.00]Empat'), 20);
  assert.equal(h.perKata, true); assert.deepEqual(h.baris[0].kata.map((k) => [k.teks, k.mulai, k.spasi]), [['Satu', 5, true], ['dua', 5.4, true], ['tiga', 6.1, false]]);
  assert.equal(h.baris[0].teks, 'Satu dua tiga');
});

test('Lyricsfile dengan waktu per kata', () => {
  const y = "version: '1.0'\nlines:\n  - text: 'Air pasang di bawah'\n    start_ms: 4200\n    end_ms: 6800\n    words:\n      - text: 'Air '\n        start_ms: 4200\n      - text: 'pasang '\n        start_ms: 4800\n      - text: 'di '\n        start_ms: 5400\n      - text: 'bawah'\n        start_ms: 5750\n  - text: 'Kayu tua'\n    start_ms: 9000\n";
  const h = dariLRCLIB({ hasWordSync: true, lyricsfile: y, duration: 30 }, YAML.parse);
  assert.equal(h.perKata, true); assert.deepEqual(h.baris[0].kata.map((k) => k.mulai), [4.2, 4.8, 5.4, 5.75]); assert.equal(h.baris[0].akhir, 6.8);
  assert.deepEqual(h.baris[1].kata.map((k) => k.teks), ['Kayu', 'tua']);
});

test('Lyricsfile rusak jatuh ke LRC biasa', () => {
  const h = dariLRCLIB({ hasWordSync: true, lyricsfile: 'lines: [ {{{', syncedLyrics: LRC, duration: 60 }, YAML.parse);
  assert.equal(h.jenis, 'waktu'); assert.equal(h.perKata, false);
  assert.deepEqual(uraiLyricsfile(null), []); assert.deepEqual(uraiLyricsfile({ lines: 'x' }), []);
});

test('polos, instrumental, dan kosong', () => {
  assert.deepEqual(dariLRCLIB({ plainLyrics: '\nBaris satu\n\n\nBaris dua\n' }).baris.map((b) => b.teks), ['Baris satu', '', 'Baris dua']);
  assert.equal(dariLRCLIB({ instrumental: true, plainLyrics: null, syncedLyrics: null }).jenis, 'instrumental');
  assert.equal(dariLRCLIB({}).jenis, 'kosong'); assert.equal(dariLRCLIB(null).jenis, 'kosong');
  assert.equal(dariLRCLIB({ syncedLyrics: '[00:01.00]\n[00:09.00] ' }).jenis, 'kosong');
});

test('kata Jepang dipisah, tanda baca menempel, dan spasi asli tetap', () => {
  const k = pecahKata('夜明けの海を、見ていた');
  assert.ok(k.length >= 4, k.map((x) => x.teks).join('|')); assert.equal(k.map((x) => x.teks).join(''), '夜明けの海を、見ていた');
  assert.ok(k.every((x) => !/^[、。]/.test(x.teks))); assert.ok(k.every((x) => !x.spasi));
  const c = pecahKata('Hello 「世界」 again'); assert.equal(c.map((x) => x.teks + (x.spasi ? ' ' : '')).join(''), 'Hello 「世界」 again');
  assert.ok(!c.some((x) => /^[「]$/.test(x.teks)));
});

test('Korea dan Arab dipisah menurut spasi dan hurufnya tidak rusak', () => {
  assert.deepEqual(pecahKata('새벽 바다 위로').map((k) => k.teks), ['새벽', '바다', '위로']);
  assert.deepEqual(pecahKata('البحر في الليل').map((k) => k.teks), ['البحر', 'في', 'الليل']);
});

test('jeda musik panjang tidak membuat kata muncul terlalu lambat', () => {
  const k = bagiRata(pecahKata('Pelan pelan saja'), 10, 60);
  assert.ok(k.at(-1).mulai < 13, String(k.at(-1).mulai));
});

test('baris aktif', () => {
  const b = susun(uraiLRC(LRC), 60).baris;
  assert.equal(barisAktif(b, 0), -1); assert.equal(barisAktif(b, 10.5), 0); assert.equal(barisAktif(b, 13.99), 0); assert.equal(barisAktif(b, 14), 1); assert.equal(barisAktif(b, 999), 3); assert.equal(barisAktif([], 5), -1);
});

test('judul dan artis dirapikan untuk dicocokkan', () => {
  assert.equal(judulPokok('Lagu Pagi - Remastered 2011'), 'Lagu Pagi'); assert.equal(judulPokok('Lagu Pagi (feat. Sari) [Live Session]'), 'Lagu Pagi');
  assert.equal(judulPokok('Lagu Pagi - From "Film Sore"'), 'Lagu Pagi'); assert.equal(judulPokok('Satu - Dua'), 'Satu - Dua'); assert.equal(judulPokok('(Live)'), '(Live)');
  assert.deepEqual(daftarArtis('Ayu, Budi & Citra feat. Dodi'), ['Ayu', 'Budi', 'Citra', 'Dodi']);
  assert.equal(judulCocok('LAGU PAGI', 'Lagu Pagi (Remastered)'), 1); assert.ok(judulCocok('Lagu Pagi', 'Malam Hari') < 0.5);
  assert.ok(artisCocok('Ayu, Budi', 'budi') > 0.9); assert.ok(artisCocok('Ayu', 'Citra') < 0.5);
  assert.equal(sederhana('Déjà Vu!'), 'deja vu'); assert.equal(sederhana('夜に駆ける'), '夜に駆ける'); assert.equal(sederhana('ガラス'), 'ガラス');
});

test('waktu, kunci lagu, dan iklan', () => {
  assert.equal(waktu(0), '0:00'); assert.equal(waktu(242.88), '4:02'); assert.equal(waktu(3725), '1:02:05'); assert.equal(waktu(-3), '0:00');
  assert.equal(kunciLagu({ title: 'A!', artist: 'B', album: 'C' }), kunciLagu({ title: 'a', artist: 'b', album: 'c' }));
  assert.equal(iklan({ title: 'Advertisement', artist: '', album: '' }), true); assert.equal(iklan({ title: 'Iklan Cinta', artist: 'X', album: 'Y' }), false);
});
