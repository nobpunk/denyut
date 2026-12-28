// Satu-satunya jalan antara halaman dan proses utama. Halaman tidak punya akses ke Node.js.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('denyut', {
  /** Keadaan lengkap saat ini. */
  keadaan: () => ipcRenderer.invoke('keadaan'),
  /** Perubahan keadaan berikutnya, hanya bagian yang berubah. */
  saat: (panggil) => { ipcRenderer.on('kabar', (_e, kabar) => panggil(kabar)); },
  /** Meminta sesuatu, misalnya perintah('mode', 'lirik'). */
  perintah: (nama, isi) => ipcRenderer.invoke('perintah', nama, isi),
  /** Letak berkas yang diseret pengguna ke jendela. */
  letakBerkas: (berkas) => webUtils.getPathForFile(berkas)
});

// Jalur langsung antar jendela untuk data suara, supaya tidak perlu lewat proses utama puluhan kali per detik.
ipcRenderer.on('jalur', (e, peran) => window.postMessage({ jalur: peran }, window.location.origin, e.ports));
