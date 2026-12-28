using System.Runtime.InteropServices;
using System.Text;

namespace PembacaLagu;

/// <summary>
/// Dua urusan jendela yang tidak bisa dilakukan Electron sendiri:
/// tahu kapan ada game atau video layar penuh, dan menaruh jendela di belakang semua aplikasi lain.
/// </summary>
internal sealed class PengamatLayar(uint pidAplikasi)
{
    private string? _terakhir;

    // Bagian dari Windows sendiri yang ukurannya selayar tetapi bukan game atau video.
    private static readonly HashSet<string> KelasWindows = new(StringComparer.OrdinalIgnoreCase)
    {
        "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "XamlExplorerHostIslandWindow",
        "MultitaskingViewFrame", "ForegroundStaging", "TaskListThumbnailWnd", "LockScreenBackstopFrame",
        "Windows.UI.Core.CoreWindow", "ApplicationManager_DesktopShellWindow", "Shell_InputSwitchTopLevelWindow",
        "SysShadow", "EdgeUiInputTopWndClass", "TopLevelWindowForOverflowXamlIsland"
    };

    public void KirimKalauBerubah()
    {
        var penuh = Periksa(out var m);
        var sidik = penuh ? $"{m.Left},{m.Top},{m.Right},{m.Bottom}" : "";
        if (sidik == _terakhir) return;
        _terakhir = sidik;
        Kabel.Kirim("fullscreen", w =>
        {
            w.WriteBoolean("active", penuh);
            if (!penuh) return;
            w.WriteNumber("x", m.Left);
            w.WriteNumber("y", m.Top);
            w.WriteNumber("width", m.Right - m.Left);
            w.WriteNumber("height", m.Bottom - m.Top);
        });
    }

    private bool Periksa(out Kotak monitor)
    {
        monitor = default;
        var jendela = GetForegroundWindow();
        if (jendela == IntPtr.Zero || !IsWindowVisible(jendela) || IsIconic(jendela)) return false;
        GetWindowThreadProcessId(jendela, out var pid);
        if (pid == pidAplikasi) return false;

        var kelas = new StringBuilder(128);
        GetClassName(jendela, kelas, kelas.Capacity);
        if (KelasWindows.Contains(kelas.ToString())) return false;

        if (!GetWindowRect(jendela, out var r)) return false;
        var info = new InfoMonitor { Ukuran = Marshal.SizeOf<InfoMonitor>() };
        if (!GetMonitorInfo(MonitorFromWindow(jendela, 2), ref info)) return false;
        monitor = info.Layar;
        if (r.Left > monitor.Left || r.Top > monitor.Top || r.Right < monitor.Right || r.Bottom < monitor.Bottom) return false;

        // Jendela biasa yang dimaksimalkan juga bisa menutup seluruh layar, terutama kalau taskbar disembunyikan otomatis.
        // Bedanya, jendela seperti itu masih punya bingkai atau ditandai "maximized" oleh Windows.
        var gaya = GetWindowLongPtr(jendela, -16).ToInt64();
        const long Bingkai = 0x00C00000, UbahUkuran = 0x00040000, Maksimal = 0x01000000;
        var adaBingkai = (gaya & Bingkai) == Bingkai || (gaya & UbahUkuran) != 0;
        return !(adaBingkai || (gaya & Maksimal) != 0) || SedangGameEksklusif();
    }

    private static bool SedangGameEksklusif() => SHQueryUserNotificationState(out var keadaan) == 0 && keadaan == 3;

    // ---------- desktop ----------

    private IntPtr _utama;
    private (int X, int Y)[] _titik = [];
    private (int X, int Y)[] _petak = [];
    private string? _tampak;
    private bool? _desktop;
    private KaitJendela? _kait; // disimpan supaya tidak dibuang pembersih memori selama dipakai Windows

    /// <summary>Jendela utama dan titik-titik di atasnya (letak bar pemutar) yang diawasi: masih kelihatan, atau sudah tertutup aplikasi lain?</summary>
    public void Awasi(long jendela, (int, int)[] titik, (int, int)[] petak) { _utama = new IntPtr(jendela); _titik = titik; _petak = petak; _tampak = null; }

    public void KirimTampak()
    {
        if (_utama == IntPtr.Zero || _titik.Length == 0) return;
        var bar = Hitung(_titik);
        if (bar is null) return;
        // Petak = titik di seluruh layar. Kalau tidak satu pun kelihatan, menggambar hanya membuang tenaga.
        var ada = bar.Value || Array.Exists(_petak, t => Milik(t) == true);
        var sidik = $"{bar}{ada}";
        if (sidik == _tampak) return;
        _tampak = sidik;
        Kabel.Kirim("exposed", w => { w.WriteBoolean("visible", bar.Value); w.WriteBoolean("any", ada); });
    }

    /// <summary>true = titik itu memperlihatkan jendela utama, false = tertutup aplikasi lain, null = tertutup jendela kecil milik sendiri.</summary>
    private bool? Milik((int X, int Y) t)
    {
        var h = GetAncestor(WindowFromPoint(new Titik { X = t.X, Y = t.Y }), 2);
        if (h == _utama) return true;
        GetWindowThreadProcessId(h, out var pid);
        return pid == pidAplikasi ? null : false;
    }

    private bool? Hitung((int, int)[] titik)
    {
        bool? hasil = null;
        foreach (var t in titik) { var m = Milik(t); if (m == false) return false; hasil ??= m; }
        return hasil;
    }

    /// <summary>Memberi tahu saat pengguna memperlihatkan desktop (Win+D), dan saat aplikasi lain dipakai lagi.</summary>
    public void MulaiMengawasiDesktop()
    {
        new Thread(() =>
        {
            _kait = (_, _, jendela, _, _, _, _) => PeriksaDesktop(jendela);
            SetWinEventHook(3, 3, IntPtr.Zero, _kait, 0, 0, 0);
            while (GetMessage(out var pesan, IntPtr.Zero, 0, 0) > 0) DispatchMessage(ref pesan);
        }) { IsBackground = true, Name = "desktop" }.Start();
    }

    private void PeriksaDesktop(IntPtr jendela)
    {
        GetWindowThreadProcessId(jendela, out var pid);
        if (pid == pidAplikasi) return;
        var kelas = new StringBuilder(64);
        GetClassName(jendela, kelas, kelas.Capacity);
        var desktop = kelas.ToString() is "Progman" or "WorkerW";
        if (desktop == _desktop) return;
        _desktop = desktop;
        Kabel.Kirim("desktop", w => w.WriteBoolean("shown", desktop));
    }

    /// <summary>
    /// Saat Win+D ditekan, Windows menaikkan desktop ke atas semua jendela biasa. Jendela utama ditaruh tepat di atasnya,
    /// tetapi tetap di bawah jendela yang "selalu di atas" seperti taskbar.
    /// </summary>
    public static bool KeAtasDesktop(long jendela)
    {
        var sasaran = new IntPtr(jendela);
        var terakhir = IntPtr.Zero;
        EnumWindows((h, _) =>
        {
            if (h != sasaran && IsWindowVisible(h) && (GetWindowLongPtr(h, -20).ToInt64() & 8) != 0) terakhir = h;
            return true;
        }, IntPtr.Zero);
        return SetWindowPos(sasaran, terakhir, 0, 0, 0, 0, 0x1 | 0x2 | 0x10 | 0x200);
    }

    /// <summary>Menaruh jendela paling belakang tanpa mengaktifkannya dan tanpa mengubah ukurannya.</summary>
    public static bool KeBelakang(long jendela)
    {
        const uint TanpaUbahUkuran = 0x1, TanpaPindah = 0x2, TanpaAktif = 0x10, TanpaPemilik = 0x200, TanpaPesan = 0x400;
        return SetWindowPos(new IntPtr(jendela), new IntPtr(1), 0, 0, 0, 0,
            TanpaUbahUkuran | TanpaPindah | TanpaAktif | TanpaPemilik | TanpaPesan);
    }

    /// <summary>Tanpa ini, ukuran jendela di monitor dengan skala 125% atau 150% dilaporkan dalam angka yang sudah diubah Windows.</summary>
    public static void PakaiPikselAsli() => SetProcessDpiAwarenessContext(new IntPtr(-4));

    [StructLayout(LayoutKind.Sequential)]
    private struct Kotak { public int Left, Top, Right, Bottom; }

    [StructLayout(LayoutKind.Sequential)]
    private struct InfoMonitor { public int Ukuran; public Kotak Layar; public Kotak AreaKerja; public uint Bendera; }

    [StructLayout(LayoutKind.Sequential)]
    private struct Titik { public int X, Y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct Pesan { public IntPtr Jendela; public uint Jenis; public IntPtr W, L; public uint Waktu; public Titik Di; }

    private delegate void KaitJendela(IntPtr kait, uint kejadian, IntPtr jendela, int objek, int anak, uint utas, uint waktu);
    private delegate bool Pencacah(IntPtr h, IntPtr l);

    [DllImport("user32.dll")] private static extern IntPtr SetWinEventHook(uint dari, uint sampai, IntPtr modul, KaitJendela kait, uint proses, uint utas, uint bendera);
    [DllImport("user32.dll", EntryPoint = "GetMessageW")] private static extern int GetMessage(out Pesan p, IntPtr h, uint a, uint b);
    [DllImport("user32.dll", EntryPoint = "DispatchMessageW")] private static extern IntPtr DispatchMessage(ref Pesan p);
    [DllImport("user32.dll")] private static extern IntPtr WindowFromPoint(Titik t);
    [DllImport("user32.dll")] private static extern IntPtr GetAncestor(IntPtr h, uint f);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Pencacah p, IntPtr l);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "GetClassNameW")] private static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr h, out Kotak r);
    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
    [DllImport("user32.dll", EntryPoint = "GetMonitorInfoW")] private static extern bool GetMonitorInfo(IntPtr m, ref InfoMonitor i);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] private static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll", SetLastError = true)] private static extern bool SetWindowPos(IntPtr h, IntPtr di, int x, int y, int cx, int cy, uint f);
    [DllImport("user32.dll")] private static extern bool SetProcessDpiAwarenessContext(IntPtr konteks);
    [DllImport("shell32.dll")] private static extern int SHQueryUserNotificationState(out int s);
}
