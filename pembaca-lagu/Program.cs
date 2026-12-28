using System.Diagnostics;
using System.Text.Json;
using PembacaLagu;

// Pembaca lagu untuk Denyut.
// Keluar (stdout): satu JSON per baris berisi kabar lagu, status, posisi, volume, dan layar penuh.
// Masuk (stdin): satu JSON per baris berisi perintah, misalnya {"id":1,"cmd":"pause"}.
// Program ini berhenti sendiri kalau stdin ditutup, jadi tidak pernah tertinggal saat aplikasi keluar.

PengamatLayar.PakaiPikselAsli();

string Pilihan(string nama, string bawaan)
{
    var i = Array.IndexOf(args, nama);
    return i >= 0 && i + 1 < args.Length ? args[i + 1] : bawaan;
}

var folderSampul = Pilihan("--covers", Path.Combine(Path.GetTempPath(), "denyut-cover"));
var namaProses = Pilihan("--process", "Spotify");
var awalanId = Pilihan("--session", "Spotify");
uint.TryParse(Pilihan("--owner", "0"), out var pidAplikasi);

using var henti = new CancellationTokenSource();
using var pembaca = new PembacaSpotify(new SampulLagu(folderSampul), awalanId);
var volume = new VolumeSpotify(namaProses);
var layar = new PengamatLayar(pidAplikasi);

layar.MulaiMengawasiDesktop();

Kabel.Kirim("ready", w =>
{
    w.WriteString("version", typeof(Kabel).Assembly.GetName().Version?.ToString(3) ?? "0");
    w.WriteNumber("pid", Environment.ProcessId);
});

var tugasPembaca = Task.Run(async () =>
{
    while (!henti.IsCancellationRequested)
    {
        try { await pembaca.JalanAsync(henti.Token); }
        catch (OperationCanceledException) { return; }
        catch (Exception e)
        {
            Kabel.Galat("start", e);
            await Task.Delay(3000, henti.Token).ContinueWith(_ => { });
        }
    }
});

var tugasPengamat = Task.Run(async () =>
{
    bool? jalan = null;
    using var detak = new PeriodicTimer(TimeSpan.FromMilliseconds(350));
    for (var n = 0; !henti.IsCancellationRequested; n++)
    {
        try
        {
            layar.KirimKalauBerubah();
            layar.KirimTampak();
            if (n % 3 == 0)
            {
                var daftar = Process.GetProcessesByName(namaProses);
                var sekarang = daftar.Length > 0;
                foreach (var p in daftar) p.Dispose();
                if (sekarang != jalan)
                {
                    jalan = sekarang;
                    Kabel.Kirim("app", w => w.WriteBoolean("running", sekarang));
                }
                volume.KirimKalauBerubah();
            }
        }
        catch (Exception e) { Kabel.Galat("watch", e); }
        try { await detak.WaitForNextTickAsync(henti.Token); } catch (OperationCanceledException) { return; }
    }
});

using var masuk = Kabel.Masuk();
while (await masuk.ReadLineAsync() is { } baris)
{
    if (string.IsNullOrWhiteSpace(baris)) continue;
    long id = 0;
    try
    {
        using var dok = JsonDocument.Parse(baris);
        var akar = dok.RootElement;
        id = akar.TryGetProperty("id", out var i) ? i.GetInt64() : 0;
        var cmd = akar.GetProperty("cmd").GetString() ?? "";
        double Angka(string n) => akar.TryGetProperty(n, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;
        bool Nyala(string n) => akar.TryGetProperty(n, out var v) && v.ValueKind == JsonValueKind.True;
        string? Teks(string n) => akar.TryGetProperty(n, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

        if (cmd == "quit") break;
        var ok = cmd switch
        {
            "volume" => volume.Atur(Angka("value")),
            "bottom" => long.TryParse(Teks("hwnd"), out var h) && PengamatLayar.KeBelakang(h),
            "overDesktop" => long.TryParse(Teks("hwnd"), out var d) && PengamatLayar.KeAtasDesktop(d),
            "watch" => Awasi(akar),
            "refresh" => Segarkan(),
            _ => await pembaca.PerintahAsync(cmd, Angka("position"), Nyala("on"), Teks("mode"))
        };
        Kabel.Balas(id, ok);
    }
    catch (Exception e) { Kabel.Balas(id, false, e.GetType().Name + ": " + e.Message); }
}

henti.Cancel();
await Task.WhenAny(Task.WhenAll(tugasPembaca, tugasPengamat), Task.Delay(1000));
return 0;

bool Segarkan() { pembaca.SegarkanSekarang(); return true; }

bool Awasi(JsonElement akar)
{
    if (!long.TryParse(akar.GetProperty("hwnd").GetString(), out var jendela)) return false;
    (int, int)[] Titik(string n) => [.. akar.GetProperty(n).EnumerateArray().Select(t => (t[0].GetInt32(), t[1].GetInt32()))];
    layar.Awasi(jendela, Titik("points"), Titik("grid"));
    return true;
}
