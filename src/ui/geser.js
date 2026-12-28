/** Mengisi garis penggeser sampai pegangannya. Dipanggil setiap kali nilainya diubah dari kode, dan sendiri saat digeser pengguna. */
export function isiGeser(el) { const a = Number(el.min) || 0, b = Number(el.max) || 1; el.style.setProperty('--isi', `${(((Number(el.value) - a) / (b - a)) * 100).toFixed(1)}%`); }
addEventListener('input', (e) => { if (e.target.type === 'range') isiGeser(e.target); }, true);
