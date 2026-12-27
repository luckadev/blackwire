using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Blackwire;

internal sealed class RoomWindow : Form
{
    private const string LocalHost = "blackwire.local";
    private const string StartPage = "https://blackwire.local/index.html";
    private readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
    private readonly bool smoke;
    private int result = 1;

    [STAThread]
    private static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        using var window = new RoomWindow(args.Length == 1 && args[0] == "--smoke-test");
        Application.Run(window);
        return window.result;
    }

    private RoomWindow(bool test)
    {
        smoke = test;
        Text = "BLACKWIRE Rooms";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.Black;
        ClientSize = new Size(1200, 780);
        MinimumSize = new Size(400, 500);
        StartPosition = FormStartPosition.CenterScreen;
        Controls.Add(view);
        Shown += Initialize;
    }

    private static bool AllowedOrigin(Uri uri) =>
        uri.Scheme == Uri.UriSchemeHttps && uri.IsDefaultPort && uri.UserInfo.Length == 0;

    private static bool Local(string? value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        AllowedOrigin(uri) && uri.IdnHost == LocalHost;

    private void OpenLink(string address, bool userInitiated)
    {
        if (smoke || !userInitiated || !Uri.TryCreate(address, UriKind.Absolute, out var uri)
            || !AllowedOrigin(uri) || uri.IdnHost is not ("open.spotify.com" or "www.youtube.com"))
            return;
        try
        {
            Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
        }
        catch (System.ComponentModel.Win32Exception)
        {
            BeginInvoke((Action)(() => MessageBox.Show(this, "Não foi possível abrir o navegador.", Text)));
        }
    }

    private async void Initialize(object? sender, EventArgs e)
    {
        try
        {
            var site = Path.Combine(AppContext.BaseDirectory, "web");
            if (!File.Exists(Path.Combine(site, "index.html"))) throw new FileNotFoundException();
            var profile = smoke
                ? Path.Combine(Path.GetTempPath(), "blackwire-test-" + Guid.NewGuid().ToString("N"))
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                               "Blackwire", "WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            await view.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.SetVirtualHostNameToFolderMapping(LocalHost, site, CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (_, nav) =>
            {
                if (Local(nav.Uri)) return;
                nav.Cancel = true;
                OpenLink(nav.Uri, nav.IsUserInitiated && !nav.IsRedirected);
            };
            core.NewWindowRequested += (_, popup) =>
            {
                popup.Handled = true;
                OpenLink(popup.Uri, popup.IsUserInitiated);
            };
            core.FrameNavigationStarting += (_, frame) => frame.Cancel = true;
            core.DownloadStarting += (_, download) => download.Cancel = true;
            core.PermissionRequested += (_, permission) =>
            {
                permission.SavesInProfile = false;
                var media = permission.PermissionKind is CoreWebView2PermissionKind.Microphone
                                                    or CoreWebView2PermissionKind.Camera;
                // Leave the user prompt to WebView2. Never auto-approve capture.
                permission.State = !smoke && media && Local(permission.Uri) && Local(core.Source)
                    ? CoreWebView2PermissionState.Default : CoreWebView2PermissionState.Deny;
            };
            // The WebView2 picker remains mandatory for getDisplayMedia().
            core.ScreenCaptureStarting += (_, capture) => capture.Cancel = smoke || !Local(core.Source);
            if (smoke) core.NavigationCompleted += VerifyPage;
            else result = 0;
            core.Navigate(StartPage);
        }
        catch (Exception ex)
        {
            if (IsDisposed) return;
            result = 2;
            if (!smoke) MessageBox.Show(this,
                "Não foi possível abrir o BLACKWIRE. Verifique a instalação e atualize o Microsoft Edge WebView2 Runtime.\n"
                + ex.GetType().Name, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private async void VerifyPage(object? sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        const string check = """
            location.origin === 'https://blackwire.local' && isSecureContext &&
            !!document.querySelector('main#root') && !!document.querySelector('#email') &&
            !!document.querySelector('#password') && typeof RTCPeerConnection === 'function' &&
            typeof navigator.mediaDevices?.getUserMedia === 'function' &&
            typeof navigator.mediaDevices?.getDisplayMedia === 'function'
            """;
        result = 3;
        try
        {
            for (int i = 0; e.IsSuccess && i < 50 && !IsDisposed; i++)
            {
                if (await view.ExecuteScriptAsync(check) == "true")
                {
                    result = 0;
                    break;
                }
                await Task.Delay(200);
            }
        }
        catch (Exception) { result = 4; }
        if (!IsDisposed) BeginInvoke((Action)Close);
    }
}
