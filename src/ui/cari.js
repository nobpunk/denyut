const kolom = document.getElementById('kolom'), wadah = document.querySelector('.cari');
const skala = (innerHeight - 80) / 38;
wadah.style.borderRadius = `${25 * skala}px`; wadah.style.paddingInline = `${18 * skala}px`; kolom.style.fontSize = `${16 * skala}px`;
const ikon = document.querySelector('svg'); ikon.setAttribute('width', 20 * skala); ikon.setAttribute('height', 20 * skala);
kolom.addEventListener('keydown', async (e) => {
  if (e.key === 'Escape') denyut.perintah('tutupCari');
  if (e.key === 'Enter' && !e.isComposing && kolom.value.trim()) { await denyut.perintah('cari', kolom.value); denyut.perintah('tutupCari'); }
});
kolom.focus();
addEventListener('focus', () => kolom.focus());
