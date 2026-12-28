// Angka jam tinggi dengan dua lapis garis agar tetap terlihat di atas wallpaper terang.
const angka = [
  'M5 24V19C5 0 31 0 31 19V171C31 190 5 190 5 171V24Z',
  'M4 21L18 5V185',
  'M5 52V19C5 0 31 0 31 19V32C31 58 5 141 5 174V185H32',
  'M5 44V19C5 0 31 0 31 19V73Q31 94 15 94Q31 94 31 114V171C31 190 5 190 5 171V144',
  'M29 189V5H26L4 132H37',
  'M32 5H6V84C9 67 31 68 31 87V171C31 190 5 190 5 171V145',
  'M31 43V19C31 0 5 0 5 19V171C5 190 31 190 31 171V98C31 79 5 79 5 98',
  'M3 5H32L9 189',
  'M18 92Q5 92 5 75V19C5 0 31 0 31 19V75Q31 92 18 92Q5 92 5 109V171C5 190 31 190 31 171V109Q31 92 18 92Z',
  'M5 147V171C5 190 31 190 31 171V19C31 0 5 0 5 19V94C5 113 31 113 31 94'
];

export function tulisJam(el, waktu) {
  if (el.dateTime === waktu) return;
  el.dateTime = waktu;
  el.setAttribute('aria-label', waktu);
  let x = 2;
  const bentuk = [...waktu].map((c) => {
    const titik = c === ':', letak = x;
    x += titik ? 21 : 45;
    const d = titik ? '<circle cx="6" cy="57" r="6"/><circle cx="6" cy="134" r="6"/>' : '<path d="' + angka[Number(c)] + '"/>';
    return '<g transform="translate(' + letak + ' 2)">' + d + '</g>';
  }).join('');
  el.innerHTML = '<svg aria-hidden="true" width="' + (x - 6) + '" height="194" viewBox="0 0 ' + (x - 6) + ' 194" stroke-linejoin="round">' + bentuk + '</svg>';
}
