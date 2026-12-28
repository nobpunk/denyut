import test from 'node:test';
import assert from 'node:assert/strict';
import { rapikanSetelan } from '../../src/shared/setelan.js';
import { kodeHex, rapikanWarna, tema } from '../../src/shared/tema.js';

test('HEX menerima tiga atau enam digit dan menolak CSS bebas', () => {
  assert.equal(kodeHex(' AbF '), '#aabbff');
  assert.equal(kodeHex('#000000'), '#000000');
  for (const masukan of [null, 123, {}, '#1234', '#abcfff00', 'red', 'var(--aksen)', 'aabbcc;']) {
    assert.equal(kodeHex(masukan), null);
  }
  assert.deepEqual(rapikanWarna({ teks: '#f09', lain: '#fff' }), {
    jam: null, tanggal: null, teks: '#ff0099', lirik: null, aksen: null, tepi: null
  });
});

test('setelan lama tetap otomatis, warna pilihan tetap sama saat sampul berganti', () => {
  const setelan = rapikanSetelan({ mode: 'lirik', menepi: false });
  const rupa = { aksen: '#ff55aa', palet: ['#458890'] };
  assert.equal(tema({ setelan, rupa }).tanggal, rupa.aksen);
  setelan.warna.jam = '#001122';
  const baru = rapikanSetelan(JSON.parse(JSON.stringify(setelan)));
  assert.deepEqual(baru, setelan);
  rupa.aksen = '#009955';
  assert.equal(tema({ setelan: baru, rupa }).jam, '#001122');
  assert.equal(tema({ setelan: baru, rupa }).tanggal, '#009955');
});
