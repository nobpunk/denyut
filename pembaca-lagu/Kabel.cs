using System.Text;
using System.Text.Json;

namespace PembacaLagu;

/// <summary>
/// Jalur kirim ke aplikasi: satu objek JSON per baris lewat stdout.
/// Dipanggil dari beberapa thread sekaligus, jadi tiap baris ditulis utuh di dalam kunci.
/// </summary>
internal static class Kabel
{
    private static readonly Stream Keluar = Console.OpenStandardOutput();
    private static readonly Lock Kunci = new();

    public static void Kirim(string jenis, Action<Utf8JsonWriter>? isi = null)
    {
        using var memori = new MemoryStream(256);
        using (var tulis = new Utf8JsonWriter(memori))
        {
            tulis.WriteStartObject();
            tulis.WriteString("type", jenis);
            isi?.Invoke(tulis);
            tulis.WriteEndObject();
        }
        memori.WriteByte((byte)'\n');

        lock (Kunci)
        {
            try
            {
                Keluar.Write(memori.GetBuffer(), 0, (int)memori.Length);
                Keluar.Flush();
            }
            catch (IOException)
            {
                // Aplikasi induk sudah menutup pipa. Tidak ada lagi yang perlu dilayani.
                Environment.Exit(0);
            }
        }
    }

    public static void Galat(string tempat, Exception e) =>
        Kirim("error", w =>
        {
            w.WriteString("where", tempat);
            w.WriteString("message", e.GetType().Name + ": " + e.Message);
        });

    public static void Balas(long id, bool ok, string? pesan = null) =>
        Kirim("reply", w =>
        {
            w.WriteNumber("id", id);
            w.WriteBoolean("ok", ok);
            if (pesan is not null) w.WriteString("message", pesan);
        });

    public static StreamReader Masuk() => new(Console.OpenStandardInput(), new UTF8Encoding(false));

    public static double Milidetik(DateTimeOffset t) => (t.UtcDateTime - DateTime.UnixEpoch).TotalMilliseconds;
}
