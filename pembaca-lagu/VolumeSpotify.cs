using System.Diagnostics;
using System.Runtime.InteropServices;

namespace PembacaLagu;

/// <summary>
/// Mengatur kenyaringan Spotify lewat pengatur volume per aplikasi milik Windows (Volume Mixer).
/// Spotify sendiri tidak disentuh, ini sama dengan menggeser baris Spotify di Volume Mixer.
/// </summary>
internal sealed class VolumeSpotify(string namaProses)
{
    private string? _terakhir;
    private string? _alat;

    /// <summary>Memberi tahu kalau speaker utama Windows diganti, misalnya saat headphone dicolok.</summary>
    private void KirimAlat()
    {
        var daftar = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        var id = "";
        if (daftar.GetDefaultAudioEndpoint(0, 1, out var alat) == 0) alat.GetId(out id);
        if (_alat is not null && _alat != id) Kabel.Kirim("device");
        _alat = id;
    }

    public void KirimKalauBerubah()
    {
        try { KirimAlat(); } catch (COMException) { /* layanan suara Windows sedang dimulai ulang */ }
        float volume = 0; bool bisu = false, ada = false, diUtama = false;
        try
        {
            foreach (var (pengatur, _, utama) in Sesi())
            {
                pengatur.GetMasterVolume(out var v);
                pengatur.GetMute(out var m);
                if (!ada || v > volume) { volume = v; bisu = m; }
                ada = true;
                diUtama |= utama;
            }
        }
        catch (COMException) { return; }

        var sidik = $"{ada}|{volume:0.000}|{bisu}|{diUtama}";
        if (sidik == _terakhir) return;
        _terakhir = sidik;
        Kabel.Kirim("volume", w =>
        {
            w.WriteBoolean("available", ada);
            w.WriteNumber("volume", Math.Round(volume, 4));
            w.WriteBoolean("muted", bisu);
            w.WriteBoolean("onDefaultDevice", diUtama);
        });
    }

    public bool Atur(double nilai)
    {
        var kena = false;
        var kosong = Guid.Empty;
        foreach (var (pengatur, _, _) in Sesi())
        {
            kena |= pengatur.SetMasterVolume((float)Math.Clamp(nilai, 0, 1), ref kosong) == 0;
            if (nilai > 0) pengatur.SetMute(false, ref kosong);
        }
        KirimKalauBerubah();
        return kena;
    }

    private IEnumerable<(ISimpleAudioVolume Pengatur, int Keadaan, bool Utama)> Sesi()
    {
        var hasil = new List<(ISimpleAudioVolume, int, bool)>();
        var pid = new HashSet<uint>();
        foreach (var p in Process.GetProcessesByName(namaProses)) { pid.Add((uint)p.Id); p.Dispose(); }
        if (pid.Count == 0) return hasil;

        var daftar = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        string? idUtama = null;
        if (daftar.GetDefaultAudioEndpoint(0, 1, out var alatUtama) == 0) alatUtama.GetId(out idUtama);
        if (daftar.EnumAudioEndpoints(0, 1, out var kumpulan) != 0) return hasil;
        kumpulan.GetCount(out var jumlahAlat);

        for (uint a = 0; a < jumlahAlat; a++)
        {
            if (kumpulan.Item(a, out var alat) != 0) continue;
            alat.GetId(out var idAlat);
            var iid = typeof(IAudioSessionManager2).GUID;
            if (alat.Activate(ref iid, 23, IntPtr.Zero, out var objek) != 0) continue;
            if (((IAudioSessionManager2)objek).GetSessionEnumerator(out var pencacah) != 0) continue;
            pencacah.GetCount(out var jumlah);
            for (var i = 0; i < jumlah; i++)
            {
                if (pencacah.GetSession(i, out var sesi) != 0) continue;
                sesi.GetState(out var keadaan);
                if (keadaan == 2) continue; // sudah berakhir
                if (sesi.GetProcessId(out var milik) < 0 || !pid.Contains(milik)) continue;
                if (sesi is ISimpleAudioVolume v) hasil.Add((v, keadaan, idAlat == idUtama));
            }
        }
        return hasil;
    }

    // ---------- antarmuka Core Audio ----------

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumerator;

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int arah, int keadaan, out IMMDeviceCollection alat);
        [PreserveSig] int GetDefaultAudioEndpoint(int arah, int peran, out IMMDevice alat);
    }

    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceCollection
    {
        [PreserveSig] int GetCount(out uint jumlah);
        [PreserveSig] int Item(uint nomor, out IMMDevice alat);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, int konteks, IntPtr param, [MarshalAs(UnmanagedType.IUnknown)] out object objek);
        [PreserveSig] int OpenPropertyStore(int akses, out IntPtr simpanan);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    }

    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(IntPtr sesi, int bendera, out IntPtr kendali);
        [PreserveSig] int GetSimpleAudioVolume(IntPtr sesi, int bendera, out IntPtr volume);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator pencacah);
    }

    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioSessionEnumerator
    {
        [PreserveSig] int GetCount(out int jumlah);
        [PreserveSig] int GetSession(int nomor, out IAudioSessionControl2 sesi);
    }

    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioSessionControl2
    {
        [PreserveSig] int GetState(out int keadaan);
        [PreserveSig] int GetDisplayName(out IntPtr nama);
        [PreserveSig] int SetDisplayName(IntPtr nama, IntPtr konteks);
        [PreserveSig] int GetIconPath(out IntPtr jalur);
        [PreserveSig] int SetIconPath(IntPtr jalur, IntPtr konteks);
        [PreserveSig] int GetGroupingParam(out Guid kelompok);
        [PreserveSig] int SetGroupingParam(ref Guid kelompok, IntPtr konteks);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr penerima);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr penerima);
        [PreserveSig] int GetSessionIdentifier(out IntPtr id);
        [PreserveSig] int GetSessionInstanceIdentifier(out IntPtr id);
        [PreserveSig] int GetProcessId(out uint pid);
    }

    [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface ISimpleAudioVolume
    {
        [PreserveSig] int SetMasterVolume(float nilai, ref Guid konteks);
        [PreserveSig] int GetMasterVolume(out float nilai);
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bisu, ref Guid konteks);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool bisu);
    }
}
