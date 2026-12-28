// Memilih monitor untuk tiap bagian. Kalau monitor pilihan sedang dicabut, kembali ke monitor utama.
export function layarUtama(setelan, daftar, idUtama) {
  return daftar.find((d) => String(d.id) === setelan.layar.utama) ?? daftar.find((d) => d.id === idUtama) ?? daftar[0];
}

export function layarCahaya(setelan, daftar, idUtama) {
  if (setelan.layar.cahaya === 'semua') return daftar;
  return [daftar.find((d) => String(d.id) === setelan.layar.cahaya) ?? layarUtama(setelan, daftar, idUtama)];
}

export function layarBar(setelan, daftar, idUtama) {
  return daftar.find((d) => String(d.id) === setelan.layar.bar) ?? layarUtama(setelan, daftar, idUtama);
}

/** Apakah aplikasi layar penuh menutupi monitor ini. Kedua kotak dalam piksel layar yang sebenarnya. */
export function tertutup(kotakPenuh, kotakLayar) {
  if (!kotakPenuh) return false;
  const x = Math.max(kotakPenuh.x, kotakLayar.x), y = Math.max(kotakPenuh.y, kotakLayar.y);
  const x2 = Math.min(kotakPenuh.x + kotakPenuh.width, kotakLayar.x + kotakLayar.width), y2 = Math.min(kotakPenuh.y + kotakPenuh.height, kotakLayar.y + kotakLayar.height);
  return x2 - x > kotakLayar.width * 0.9 && y2 - y > kotakLayar.height * 0.9;
}
