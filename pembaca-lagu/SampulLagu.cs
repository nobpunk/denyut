using System.Security.Cryptography;
using Windows.Graphics.Imaging;
using Windows.Storage.Streams;

namespace PembacaLagu;

/// <summary>Menyimpan cover lagu sebagai PNG. Nama file = sidik jari isinya, jadi cover yang sama hanya disimpan sekali.</summary>
internal sealed class SampulLagu(string folder)
{
    public sealed record Hasil(string Id, string Jalur, int Lebar, int Tinggi);

    private Hasil? _terakhir;

    public async Task<Hasil?> SimpanAsync(IRandomAccessStreamReference acuan)
    {
        byte[] asli;
        using (var aliran = await acuan.OpenReadAsync())
        {
            if (aliran.Size is 0 or > 32 * 1024 * 1024) return null;
            var ukuran = (uint)aliran.Size;
            asli = new byte[ukuran];
            using var baca = new DataReader(aliran);
            var dapat = await baca.LoadAsync(ukuran);
            if (dapat < ukuran) return null;
            baca.ReadBytes(asli);
        }

        var id = Convert.ToHexStringLower(SHA256.HashData(asli))[..24];
        if (_terakhir is { } t && t.Id == id && File.Exists(t.Jalur)) return t;

        var jalur = Path.Combine(folder, id + ".png");
        using var masuk = new InMemoryRandomAccessStream();
        await masuk.WriteAsync(asli.AsBufferLokal());
        masuk.Seek(0);
        var urai = await BitmapDecoder.CreateAsync(masuk);
        var data = await urai.GetPixelDataAsync(
            BitmapPixelFormat.Bgra8, BitmapAlphaMode.Straight, new BitmapTransform(),
            ExifOrientationMode.RespectExifOrientation, ColorManagementMode.ColorManageToSRgb);
        var piksel = data.DetachPixelData();
        int lebar = (int)urai.OrientedPixelWidth, tinggi = (int)urai.OrientedPixelHeight;

        var potong = BingkaiSpotify.Cari(piksel, lebar, tinggi);
        if (potong is { } p)
        {
            piksel = Gunting(piksel, lebar, p.X, p.Y, p.Lebar, p.Tinggi);
            lebar = p.Lebar;
            tinggi = p.Tinggi;
        }

        if (!File.Exists(jalur))
        {
            Directory.CreateDirectory(folder);
            using var keluar = new InMemoryRandomAccessStream();
            var susun = await BitmapEncoder.CreateAsync(BitmapEncoder.PngEncoderId, keluar);
            susun.SetPixelData(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Straight, (uint)lebar, (uint)tinggi, 96, 96, piksel);
            await susun.FlushAsync();

            keluar.Seek(0);
            var png = new byte[keluar.Size];
            using (var baca = new DataReader(keluar))
            {
                await baca.LoadAsync((uint)png.Length);
                baca.ReadBytes(png);
            }

            // Tulis dulu ke nama sementara lalu ganti nama, supaya aplikasi tidak pernah membaca file separuh jadi.
            var sementara = jalur + "." + Environment.ProcessId + ".tmp";
            await File.WriteAllBytesAsync(sementara, png);
            File.Move(sementara, jalur, overwrite: true);
        }

        return _terakhir = new Hasil(id, jalur, lebar, tinggi);
    }

    private static byte[] Gunting(byte[] sumber, int lebarSumber, int x, int y, int lebar, int tinggi)
    {
        var hasil = new byte[lebar * tinggi * 4];
        for (var b = 0; b < tinggi; b++)
            System.Buffer.BlockCopy(sumber, ((y + b) * lebarSumber + x) * 4, hasil, b * lebar * 4, lebar * 4);
        return hasil;
    }
}

/// <summary>
/// Sebagian versi Spotify mengirim cover yang ditempel di kanvas lebih besar dengan pita bertuliskan Spotify di bawah.
/// Kalau bingkai kosong itu ada, yang diambil hanya bagian covernya.
/// </summary>
internal static class BingkaiSpotify
{
    public readonly record struct Kotak(int X, int Y, int Lebar, int Tinggi);

    public static Kotak? Cari(byte[] bgra, int lebar, int tinggi)
    {
        if (lebar != tinggi || lebar < 100) return null;

        // Bingkai kosong = kolom paling kiri dan paling kanan tembus pandang seluruhnya.
        if (!KolomKosong(bgra, lebar, tinggi, 0) || !KolomKosong(bgra, lebar, tinggi, lebar - 1)) return null;

        int kiri = 0, kanan = lebar - 1;
        while (kiri < lebar / 2 && KolomKosong(bgra, lebar, tinggi, kiri)) kiri++;
        while (kanan > lebar / 2 && KolomKosong(bgra, lebar, tinggi, kanan)) kanan--;

        var atas = 0;
        while (atas < tinggi / 2 && BarisKosong(bgra, lebar, atas)) atas++;

        // Cover selalu persegi, jadi tingginya sama dengan lebarnya. Sisanya di bawah adalah pita tulisan.
        var sisi = kanan - kiri + 1;
        if (sisi < lebar / 2 || atas + sisi > tinggi) return null;
        return new Kotak(kiri, atas, sisi, sisi);
    }

    private static bool KolomKosong(byte[] p, int lebar, int tinggi, int x)
    {
        for (var y = 0; y < tinggi; y++) if (p[(y * lebar + x) * 4 + 3] > 8) return false;
        return true;
    }

    private static bool BarisKosong(byte[] p, int lebar, int y)
    {
        for (var x = 0; x < lebar; x++) if (p[(y * lebar + x) * 4 + 3] > 8) return false;
        return true;
    }
}

internal static class PenyanggaBantu
{
    public static IBuffer AsBufferLokal(this byte[] data)
    {
        using var tulis = new DataWriter();
        tulis.WriteBytes(data);
        return tulis.DetachBuffer();
    }
}
