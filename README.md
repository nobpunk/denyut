# Denyut

Pemutar pendamping Spotify untuk Windows 10 dan 11 x64. Denyut menampilkan jam, sampul, lirik tersinkron, dan wallpaper yang mengikuti ketukan di desktop. Saat membuka aplikasi lain, kamu bisa mengontrol musik dari pemutar mini yang melayang.

[Unduh untuk Windows](https://github.com/nobpunk/denyut/releases/latest) · [Pengembangan](#untuk-mengembangkan) · [Laporkan masalah](https://github.com/nobpunk/denyut/issues)

![Denyut dalam mode Lirik dengan tema Kota Malam](docs/desktop.png)

_Gambar diambil dari aplikasi dengan lagu, sampul, dan teks contoh untuk pengujian._

## Memasang

1. Unduh dan jalankan [Pasang-Denyut-1.3.0.exe](https://github.com/nobpunk/denyut/releases/download/v1.3.0/Pasang-Denyut-1.3.0.exe). Pemasang ini belum ditandatangani secara digital.
2. Putar lagu apa saja di Spotify desktop.

Butuh Windows 10 versi 1809 ke atas atau Windows 11. Tidak perlu memasang .NET atau Node.js. Menghapusnya lewat Setelan > Aplikasi > Denyut.

## Memakai

Denyut tinggal di desktop. Aplikasi lain tetap di atasnya seperti biasa. Saat Spotify tertutup, jam dan riwayat terakhir tetap bisa dilihat. Sampul hanya muncul setelah ada riwayat di PC ini.

Tampilan baru mengikuti [demo pemutar iBaila](https://aestheticmac.com/ibaila). Jam berada di tengah atas. Di bawahnya ada lima sampul dari lagu yang pernah diputar, lalu bilah pemutar. Daftar di kiri berisi lagu saat ini dan riwayat hingga tujuh lagu. Di mode Lirik, teks muncul di sebelah sampul. Baris yang sangat panjang memakai lebar penuh.

| Mau apa | Caranya |
| --- | --- |
| Melihat desktop musiknya | `Win + D` |
| Membawa Denyut ke depan, atau menaruhnya lagi | `Ctrl + Alt + M`, atau klik ikon cover di dekat jam |
| Mengatur lagu | Pakai tombol di bilah bawah. Klik garis tipis di bawah judul untuk pindah posisi |
| Mengatur volume | Klik pengeras suara atau gulir di atas pemutar atau pulau |
| Membuka atau menyembunyikan Suasana | Ikon lingkaran konsentris di atas pemutar, tombol `S`, atau × di panelnya |
| Membuka daftar lagu dan playlist | Ikon daftar di sebelah ikon lirik, atau tombol `D`. Di tab **Playlist**, salin tautannya dari Spotify lalu tekan **+ Tambah** |
| Menelusuri sampul tanpa mengubah lagu | Klik titik di atas pemutar atau gulir di atas sampul. Klik judul di pemutar untuk kembali |
| Melihat lirik | Klik balon percakapan atau tekan `2`. Klik sekali lagi atau tekan `1` untuk kembali |
| Memakai video sendiri sebagai wallpaper | Tombol kamera di panel Suasana, atau seret berkas video ke layar |
| Lirik terasa lebih cepat atau lambat | **Waktu lirik** di panel Suasana, tersimpan per lagu |

Kalau `Ctrl + Alt + M` sudah dipakai aplikasi lain, Denyut memilih pengganti sendiri (biasanya `Ctrl + Alt + D`) dan memberi tahu. Bisa diganti di Pengaturan.

### Warna

Klik kanan ikon Denyut di dekat jam Windows, lalu buka **Pengaturan → Warna**. Klik lingkaran warna atau masukkan kode HEX seperti `#9CF` atau `#99CCFF`, lalu tekan Enter. Pilihan tersimpan di PC dan tetap berlaku saat lagu berganti.

Atur jam, hari dan tanggal, judul dan artis, lirik, aksen aktif, serta cahaya tepi secara terpisah. Aksen juga mewarnai kata yang sedang dinyanyikan. Pilih **Otomatis** untuk satu bagian atau **Pulihkan semua** untuk kembali ke tema bawaan tanpa mengubah pengaturan lain.

<details>
<summary>Lihat panel warna</summary>

![Enam pilihan warna di pengaturan](docs/warna.png)

</details>

### Pulau

Saat desktop tertutup aplikasi lain, pulau kecil menampilkan judul, lirik opsional, dan gelombang suara. Arahkan mouse ke atasnya untuk membuka semua kontrol. Seret ke samping jika pulau menutupi tombol lain.

Di Pengaturan, **Pulau di atas jam** menampilkan pulau juga di desktop. **Sembunyikan kendali saat mouse diam** membuat pemutar dan panel menepi setelah empat detik. **Batas cahaya saat bekerja** mengatur terang maksimum saat desktop tertutup atau mode Kerja aktif.

### Pintasan saat Denyut di depan

| Tombol | Fungsi |
| --- | --- |
| `Spasi` | Putar atau jeda |
| `←` `→` | Mundur atau maju 5 detik |
| `1` `2` `3` | Mode Cover, Lirik, Kerja |
| `S` | Buka atau tutup panel Suasana |
| `D` | Buka atau tutup daftar lagu |
| `/` | Cari lagu di Spotify |
| `Esc` | Taruh di desktop |

### Suasana

**Kota Malam** memakai gambar kota yang dibuat khusus untuk Denyut, dengan hujan dan pantulan cahaya mengikuti musik. Pada instalasi baru tema ini terkunci. Untuk menyimpan pilihan sendiri per lagu, matikan **Kunci suasana**. Memasang video untuk sebuah lagu juga membuka kunci ini.

**Auto** memilih suasana dari warna cover dan tempo lagu. Mengklik salah satu suasana berlaku untuk lagu itu dan diingat. **Kunci suasana** memakainya untuk semua lagu. **Cover Hidup** membuat wallpaper cair dari cover lagunya sendiri.

Video selalu tanpa suara. Kalau panjangnya hampir sama dengan lagunya, video disinkronkan dari awal sampai akhir. Yang pendek diulang.

## Privasi

Denyut membaca sesi media Windows tanpa mengubah Spotify, memakai Spotify Web API, atau meminta login tambahan. Analisis ketukan memakai audio keluaran PC secara langsung. Denyut tidak memakai mikrofon atau menyimpan rekaman audio.

Saat mencari lirik, Denyut mengirim judul, artis, album, dan durasi lagu ke [LRCLIB](https://lrclib.net). Kolom kontak opsional di Pengaturan ikut dikirim jika diisi. Riwayat, cache lirik, sampul, dan pengaturan disimpan di `%APPDATA%\Denyut`. Video latar dibaca dari berkas lokal.

## Batasan

- **Mengklik lagu tidak langsung memutarnya**, tetapi membuka pencariannya di Spotify. Spotify tidak membuka cara memutar lagu tertentu ke Windows.
- **Playlist, antrean, dan lagu yang disukai tidak terbaca otomatis.** Panel kiri bersumber dari riwayat lokal dan tautan yang kamu tambahkan.
- **Semua suara PC ikut terdengar**, jadi video atau game yang berbunyi bersamaan bisa ikut menggerakkan cahaya.

## Mencari masalah

| Gejala | Coba ini |
| --- | --- |
| Muncul "Buka Spotify" | Putar satu lagu di Spotify desktop. Spotify di browser tidak terbaca |
| Gerakannya diam padahal lagunya jalan | Pastikan Spotify keluar dari speaker utama Windows (Setelan > Sistem > Suara) |
| Lirik tidak muncul | Memang tidak ada di LRCLIB, atau internet mati. Yang pernah dibuka tetap tersimpan |
| Tampilannya terasa berat | Pakai mode Kerja. Denyut juga menurunkan mutu gambar sendiri kalau PC tidak sanggup |
| Cahaya muncul di atas game | Nyalakan **Sembunyikan saat ada layar penuh** di Pengaturan |

Catatan kejadian ada di `%APPDATA%\Denyut\catatan\denyut.log`. Judul lagu dan lirik tidak ditulis di sana. Semua data tersimpan di `%APPDATA%\Denyut`.

## Untuk mengembangkan

Gunakan Windows x64, Node.js 22.12 atau lebih baru, npm, dan .NET 10 SDK. Untuk uji aplikasi dan pratinjau, jalankan di sesi desktop Windows dengan FFmpeg tersedia di PATH.

```powershell
git clone https://github.com/nobpunk/denyut.git
cd denyut
npm ci
npm run pembaca       # membangun pembaca-lagu.exe
npm start             # menjalankan tanpa memasang
npm run uji           # uji logika
npm run uji:aplikasi  # uji aplikasi yang berjalan, dengan Spotify tiruan
node uji/pratinjau.mjs 2560x1440 2  # tangkap jendela uji, simpan ke hasil/pratinjau
npm run pemasang      # membuat berkas pemasang di folder hasil
```

| Folder | Isi |
| --- | --- |
| `pembaca-lagu/` | Penghubung ke Spotify (C#): lagu, posisi, kontrol, volume, letak jendela |
| `src/main/` | Proses utama Electron |
| `src/ui/` | Semua tampilan, wallpaper, kaca cair, pulau, dan cahaya tepi |
| `src/shared/` | Logika murni: lirik, warna, ketukan, tempo, suasana, bentuk pulau, gerak pegas |
| `uji/` | Uji unit, uji aplikasi, dan data contoh lokal |

## Lisensi

Kode Denyut tersedia di bawah [lisensi MIT](LICENSE). Huruf [Archivo](src/ui/aset/font/LISENSI-ARCHIVO.txt) memakai SIL Open Font License. Pemberitahuan untuk WindowsMediaController, YAML dan .NET tersedia di [licenses](licenses/). Electron dan Chromium menyertakan lisensinya sendiri.

Denyut merupakan proyek independen. Spotify, sampul, lirik, dan media milik pihak lain tetap menjadi hak pemiliknya.
