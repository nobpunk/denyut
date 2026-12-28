// Skala tampilan mengikuti ukuran layar. Rancangan aslinya 1440 x 800.
export function fit(lebar, tinggi) {
  if (!lebar || !tinggi) return 1;
  return Math.round(Math.max(0.78, Math.min(2.4, Math.min(lebar / 1440, tinggi / 800))) * 100) / 100;
}
