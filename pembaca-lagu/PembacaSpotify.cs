using Windows.Media;
using Windows.Media.Control;
using WindowsMediaController;
using Sesi = Windows.Media.Control.GlobalSystemMediaTransportControlsSession;
using StatusPutar = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus;

namespace PembacaLagu;

/// <summary>
/// Membaca lagu dari sesi media Windows milik Spotify dan meneruskan perintah tombol putar.
/// Semua pembacaan lewat satu antrean, jadi kejadian yang datang bersamaan tidak pernah saling mendahului.
/// </summary>
internal sealed class PembacaSpotify(SampulLagu sampul, string awalanId) : IDisposable
{
    [Flags]
    private enum Tanda { Tidak = 0, Lagu = 1, Status = 2, Posisi = 4, Semua = 7 }

    private sealed record Lagu(string Judul, string Artis, string Album, string ArtisAlbum, int Nomor);

    private readonly MediaManager _pengelola = new();
    private readonly SemaphoreSlim _bangun = new(0);
    private int _tanda;

    private Sesi? _sesi;
    private bool? _adaSesi;
    private Lagu? _lagu;
    private string? _idSampul;
    private string? _idSampulLaguLalu;
    private string? _albumLaguLalu;
    private int _cobaSampul;
    private DateTime _cobaSampulLagi = DateTime.MaxValue;
    private string? _status;
    private string? _posisi;

    private bool MilikSpotify(string? id) => id is not null && id.StartsWith(awalanId, StringComparison.OrdinalIgnoreCase);

    public async Task JalanAsync(CancellationToken henti)
    {
        _pengelola.OnAnySessionOpened += s => { if (MilikSpotify(s.Id)) Tandai(Tanda.Semua); };
        _pengelola.OnAnySessionClosed += s => { if (MilikSpotify(s.Id)) Tandai(Tanda.Semua); };
        _pengelola.OnAnyMediaPropertyChanged += (s, _) => { if (MilikSpotify(s.Id)) Tandai(Tanda.Lagu | Tanda.Posisi); };
        _pengelola.OnAnyPlaybackStateChanged += (s, _) => { if (MilikSpotify(s.Id)) Tandai(Tanda.Status | Tanda.Posisi); };
        _pengelola.OnAnyTimelinePropertyChanged += (s, _) => { if (MilikSpotify(s.Id)) Tandai(Tanda.Posisi); };
        await _pengelola.StartAsync();
        Tandai(Tanda.Semua);

        while (!henti.IsCancellationRequested)
        {
            // Kejadian dari Windows langsung membangunkan putaran ini. Batas 1 detik hanya cadangan:
            // kejadian sesi media kadang berhenti datang setelah Spotify ditutup lalu dibuka lagi.
            var jeda = TimeSpan.FromSeconds(1);
            var sampaiSampul = _cobaSampulLagi - DateTime.UtcNow;
            if (sampaiSampul < jeda) jeda = sampaiSampul > TimeSpan.Zero ? sampaiSampul : TimeSpan.Zero;
            var dibangunkan = await _bangun.WaitAsync(jeda, henti);
            var tanda = (Tanda)Interlocked.Exchange(ref _tanda, 0);
            if (!dibangunkan) tanda = Tanda.Semua;

            try { await SegarkanAsync(tanda); }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                // Spotify sedang menutup atau baru membuka sesi. Putaran berikutnya membaca ulang.
                Kabel.Galat("sesi", e);
                await Task.Delay(300, henti);
            }
        }
    }

    private void Tandai(Tanda t)
    {
        Interlocked.Or(ref _tanda, (int)t);
        if (_bangun.CurrentCount == 0) _bangun.Release();
    }

    private Sesi? CariSesi()
    {
        Sesi? cadangan = null;
        foreach (var s in _pengelola.WindowsSessionManager.GetSessions())
        {
            if (!MilikSpotify(s.SourceAppUserModelId)) continue;
            if (s.GetPlaybackInfo()?.PlaybackStatus == StatusPutar.Playing) return s;
            cadangan ??= s;
        }
        return cadangan;
    }

    private async Task SegarkanAsync(Tanda tanda)
    {
        var sesi = _sesi = CariSesi();
        if (_adaSesi != (sesi is not null))
        {
            _adaSesi = sesi is not null;
            Kabel.Kirim("session", w => w.WriteBoolean("active", _adaSesi.Value));
            _lagu = null; _idSampul = null; _status = null; _posisi = null;
            _cobaSampulLagi = DateTime.MaxValue;
            tanda = Tanda.Semua;
        }
        if (sesi is null) return;

        // Urutannya penting: lagu dulu, baru status dan posisi, supaya posisi selalu milik lagu yang sudah dikirim.
        if (tanda.HasFlag(Tanda.Lagu)) await KirimLaguAsync(sesi);
        if (tanda.HasFlag(Tanda.Status)) KirimStatus(sesi);
        if (tanda.HasFlag(Tanda.Posisi)) KirimPosisi(sesi);
    }

    private async Task KirimLaguAsync(Sesi sesi)
    {
        var p = await sesi.TryGetMediaPropertiesAsync();
        if (p is null) return;
        var lagu = new Lagu(p.Title ?? "", p.Artist ?? "", p.AlbumTitle ?? "", p.AlbumArtist ?? "", p.TrackNumber);

        if (lagu != _lagu)
        {
            // Saat berganti lagu Spotify sempat mengirim judul kosong. Itu bukan lagu, jadi dilewati.
            if (lagu.Judul.Length == 0 && lagu.Artis.Length == 0) return;
            _idSampulLaguLalu = _idSampul;
            _albumLaguLalu = _lagu?.Album;
            _lagu = lagu;
            _idSampul = null;
            _cobaSampul = 0;
            KirimLagu(lagu, null);
        }
        else if (_idSampul is not null && DateTime.UtcNow < _cobaSampulLagi) return;

        SampulLagu.Hasil? hasil = null;
        if (p.Thumbnail is { } acuan)
        {
            try { hasil = await sampul.SimpanAsync(acuan); }
            catch (Exception e) { Kabel.Galat("cover", e); }
        }

        // Judul bisa datang sedikit lebih dulu daripada covernya. Kalau covernya belum ada, atau masih sama
        // dengan lagu sebelumnya padahal albumnya lain, dicoba lagi beberapa kali dengan jeda yang memanjang.
        var mencurigakan = hasil is null || (hasil.Id == _idSampulLaguLalu && lagu.Album != _albumLaguLalu);
        if (mencurigakan && _cobaSampul < 7)
        {
            _cobaSampulLagi = DateTime.UtcNow.AddMilliseconds(120 * Math.Pow(1.7, _cobaSampul++));
        }
        else _cobaSampulLagi = DateTime.MaxValue;

        if (hasil is not null && hasil.Id != _idSampul && (!mencurigakan || _cobaSampul >= 4))
        {
            _idSampul = hasil.Id;
            KirimLagu(lagu, hasil);
        }
    }

    private static void KirimLagu(Lagu lagu, SampulLagu.Hasil? sampul) => Kabel.Kirim("track", w =>
    {
        w.WriteString("title", lagu.Judul);
        w.WriteString("artist", lagu.Artis);
        w.WriteString("album", lagu.Album);
        w.WriteString("albumArtist", lagu.ArtisAlbum);
        w.WriteNumber("trackNumber", lagu.Nomor);
        if (sampul is null) w.WriteNull("cover");
        else
        {
            w.WriteStartObject("cover");
            w.WriteString("id", sampul.Id);
            w.WriteString("path", sampul.Jalur);
            w.WriteNumber("width", sampul.Lebar);
            w.WriteNumber("height", sampul.Tinggi);
            w.WriteEndObject();
        }
    });

    private void KirimStatus(Sesi sesi)
    {
        var i = sesi.GetPlaybackInfo();
        if (i is null) return;
        var status = i.PlaybackStatus switch
        {
            StatusPutar.Playing => "playing",
            StatusPutar.Paused => "paused",
            StatusPutar.Changing => "changing",
            _ => "stopped"
        };
        var ulang = i.AutoRepeatMode switch
        {
            MediaPlaybackAutoRepeatMode.Track => "track",
            MediaPlaybackAutoRepeatMode.List => "list",
            MediaPlaybackAutoRepeatMode.None => "none",
            _ => null
        };
        var k = i.Controls;
        var sidik = $"{status}|{i.IsShuffleActive}|{ulang}|{k.IsPlayEnabled}{k.IsPauseEnabled}{k.IsNextEnabled}{k.IsPreviousEnabled}{k.IsPlaybackPositionEnabled}{k.IsShuffleEnabled}{k.IsRepeatEnabled}";
        if (sidik == _status) return;
        _status = sidik;

        Kabel.Kirim("playback", w =>
        {
            w.WriteString("status", status);
            if (i.IsShuffleActive is { } acak) w.WriteBoolean("shuffle", acak); else w.WriteNull("shuffle");
            if (ulang is not null) w.WriteString("repeat", ulang); else w.WriteNull("repeat");
            w.WriteStartObject("can");
            w.WriteBoolean("play", k.IsPlayEnabled || k.IsPlayPauseToggleEnabled);
            w.WriteBoolean("pause", k.IsPauseEnabled || k.IsPlayPauseToggleEnabled);
            w.WriteBoolean("next", k.IsNextEnabled);
            w.WriteBoolean("previous", k.IsPreviousEnabled);
            w.WriteBoolean("seek", k.IsPlaybackPositionEnabled);
            w.WriteBoolean("shuffle", k.IsShuffleEnabled);
            w.WriteBoolean("repeat", k.IsRepeatEnabled);
            w.WriteEndObject();
        });
    }

    private void KirimPosisi(Sesi sesi)
    {
        var t = sesi.GetTimelineProperties();
        if (t is null) return;
        var sidik = $"{t.Position.Ticks}|{t.EndTime.Ticks}|{t.LastUpdatedTime.UtcTicks}";
        if (sidik == _posisi) return;
        _posisi = sidik;

        Kabel.Kirim("timeline", w =>
        {
            w.WriteNumber("position", Math.Round((t.Position - t.StartTime).TotalSeconds, 4));
            w.WriteNumber("duration", Math.Round((t.EndTime - t.StartTime).TotalSeconds, 4));
            w.WriteNumber("updatedAt", Math.Round(Kabel.Milidetik(t.LastUpdatedTime), 1));
            w.WriteNumber("seenAt", Math.Round(Kabel.Milidetik(DateTimeOffset.UtcNow), 1));
        });
    }

    // ---------- perintah ----------

    public async Task<bool> PerintahAsync(string nama, double angka, bool nyala, string? teks)
    {
        var s = _sesi ?? CariSesi();
        if (s is null) return false;
        var ok = nama switch
        {
            "play" => await s.TryPlayAsync(),
            "pause" => await s.TryPauseAsync(),
            "toggle" => await s.TryTogglePlayPauseAsync(),
            "next" => await s.TrySkipNextAsync(),
            "previous" => await s.TrySkipPreviousAsync(),
            "seek" => await s.TryChangePlaybackPositionAsync(TimeSpan.FromSeconds(Math.Max(0, angka)).Ticks),
            "shuffle" => await s.TryChangeShuffleActiveAsync(nyala),
            "repeat" => await s.TryChangeAutoRepeatModeAsync(teks switch
            {
                "track" => MediaPlaybackAutoRepeatMode.Track,
                "list" => MediaPlaybackAutoRepeatMode.List,
                _ => MediaPlaybackAutoRepeatMode.None
            }),
            _ => false
        };
        Tandai(Tanda.Semua);
        return ok;
    }

    public void SegarkanSekarang()
    {
        _lagu = null; _idSampul = null; _status = null; _posisi = null; _adaSesi = null;
        Tandai(Tanda.Semua);
    }

    public void Dispose()
    {
        try { _pengelola.Dispose(); } catch { /* sedang keluar */ }
        _bangun.Dispose();
    }
}
