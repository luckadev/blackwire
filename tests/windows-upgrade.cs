// Run only on a clean GitHub-hosted Windows VM. No screenshots, keystrokes,
// media, existing accounts, browser debugging, DOM inspection or UI text dumps.
using System;
using System.Diagnostics;
using System.IO;
using Microsoft.Win32;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Automation;

internal static class WindowsUpgrade
{
    const string Guest = "Entrar como convidado";
    const string Confirm = "Criar acesso temporário";
    const string Dismiss = "Fechar";
    const string Warning = "O acesso fica neste dispositivo. Se sair ou apagar os dados do aplicativo, você perde o acesso à conta.";
    static string stage = "preflight";

    static void Silent(string binary, string arguments)
    {
        var info = new ProcessStartInfo(binary, arguments) {
            UseShellExecute = false, CreateNoWindow = true, WindowStyle = ProcessWindowStyle.Hidden
        };
        using (var p = Process.Start(info))
        {
            if (!p.WaitForExit(120000)) { p.Kill(); throw new TimeoutException(); }
            if (p.ExitCode != 0) throw new InvalidOperationException();
        }
    }

    static AutomationElement Find(AutomationElement root, string label, bool button)
    {
        Condition condition = new PropertyCondition(AutomationElement.NameProperty,
            label, PropertyConditionFlags.IgnoreCase);
        if (button)
            condition = new AndCondition(condition,
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button));
        return root.FindFirst(TreeScope.Descendants, condition);
    }

    static AutomationElement WaitFor(Process app, string label, bool button)
    {
        var timer = Stopwatch.StartNew();
        while (timer.Elapsed.TotalSeconds < 30)
        {
            app.Refresh();
            if (app.HasExited) throw new InvalidOperationException();
            try
            {
                if (app.MainWindowHandle != IntPtr.Zero)
                {
                    var root = AutomationElement.FromHandle(app.MainWindowHandle);
                    var control = Find(root, label, button);
                    if (control != null && (!button || control.Current.IsEnabled))
                        return control;
                }
            }
            catch (ElementNotAvailableException) { }
            catch (System.Runtime.InteropServices.COMException) { }
            Thread.Sleep(250);
        }
        throw new TimeoutException();
    }

    static void Press(Process app, string label)
    {
        if (label != Guest && label != Dismiss && label != Confirm && label != "Salvar perfil"
            && label != "Sair" && label != "Sair mesmo assim") throw new InvalidOperationException();
        // Do not retry an ambiguous registration, even if the UI becomes unresponsive.
        if (label == Confirm && Interlocked.Exchange(ref confirmed, 1) != 0)
            throw new InvalidOperationException();
        var target = WaitFor(app, label, true);
        var invoke = (InvokePattern)target.GetCurrentPattern(InvokePattern.Pattern);
        invoke.Invoke();
    }

    static void Login(Process app)
    {
        WaitFor(app, "Entre na conversa.", false);
        WaitFor(app, "Entrar", true);
        WaitFor(app, "Criar conta", true);
        WaitFor(app, Guest, true);
        var root = AutomationElement.FromHandle(app.MainWindowHandle);
        if (Find(root, Confirm, true) != null || Find(root, "Salvar perfil", true) != null)
            throw new InvalidOperationException();
    }

    static int confirmed = 0;

    static void SetDisplay(Process app)
    {
        WaitFor(app, "Como vão te encontrar?", false);
        WaitFor(app, "Salvar perfil", true);
        Thread.Sleep(350);
        var root = AutomationElement.FromHandle(app.MainWindowHandle);
        var fields = root.FindAll(TreeScope.Descendants,
            new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit));
        if (fields.Count != 1 || fields[0].Current.IsPassword || !fields[0].Current.IsEnabled)
            throw new InvalidOperationException();
        var value = (ValuePattern)fields[0].GetCurrentPattern(ValuePattern.Pattern);
        var synthetic = "Probe" + Guid.NewGuid().ToString("N").Substring(0, 12);
        value.SetValue(synthetic);
        for (int i = 0; i < 30 && value.Current.Value != synthetic; i++) Thread.Sleep(150);
        if (value.Current.Value != synthetic) throw new InvalidOperationException();
        Press(app, "Salvar perfil");
    }

    static string OnlineGuest(Process app)
    {
        WaitFor(app, "Seus contatos", false);
        WaitFor(app, "Online", false);
        Console.WriteLine("PASS: contacts visible and connection indicator Online.");
        // Realtime can subscribe before the initial REST profile snapshot finishes.
        // Wait separately for the UIA handle, including in a collapsed sidebar.
        string previous = stage;
        stage = previous + " / wait for guest handle";
        var timer = Stopwatch.StartNew();
        bool opened = false;
        while (timer.Elapsed.TotalSeconds < 30)
        {
            app.Refresh();
            if (app.HasExited) throw new InvalidOperationException();
            try
            {
                var root = AutomationElement.FromHandle(app.MainWindowHandle);
                if (!opened)
                {
                    var nav = Find(root, "Salas", true);
                    if (nav != null && !nav.Current.IsOffscreen && nav.Current.IsEnabled)
                    {
                        opened = true;
                        ((InvokePattern)nav.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
                        Thread.Sleep(400);
                    }
                }
                var labels = root.FindAll(TreeScope.Descendants,
                    new OrCondition(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
                        new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text)));
                foreach (AutomationElement b in labels)
                {
                    string name = (b.Current.Name ?? "").Trim();
                    if (System.Text.RegularExpressions.Regex.IsMatch(name, "^@guest_[a-f0-9]{16}$"))
                    {
                        Console.WriteLine("PASS: profile identifier loaded in the accessible interface.");
                        stage = previous;
                        return name;
                    }
                }
            }
            catch (ElementNotAvailableException) { }
            catch (System.Runtime.InteropServices.COMException) { }
            Thread.Sleep(350);
        }
        throw new TimeoutException();
    }

    static void CloseNormally(Process app)
    {
        if (app.HasExited) throw new InvalidOperationException();
        if (!app.CloseMainWindow() || !app.WaitForExit(15000))
        {
            // Cleanup only. Never advance to the upgrade after a forced exit.
            if (!app.HasExited) { app.Kill(); app.WaitForExit(5000); }
            throw new TimeoutException();
        }
        if (app.ExitCode != 0) throw new InvalidOperationException();
    }

    static void Logout(Process app)
    {
        Press(app, "Sair");
        Press(app, "Sair mesmo assim");
        Login(app);
        Thread.Sleep(1000);
        Login(app);
        Console.WriteLine("PASS: guest signed out and login restored.");
    }

    static void CheckConsent(Process app)
    {
        stage = "accessible login";
        Login(app);
        Console.WriteLine("PASS: installed normal application exposes the login heading, registration, password login and guest entry.");
        stage = "invoke guest entry";
        Press(app, Guest);
        stage = "guest notice heading";
        WaitFor(app, "Acesso de convidado", false);
        stage = "guest loss-of-access warning";
        WaitFor(app, Warning, false);
        stage = "confirmation button";
        WaitFor(app, Confirm, true);
        Console.WriteLine("PASS: guest consent dialog and loss-of-access warning before account creation.");
        stage = "dismiss";
        Press(app, Dismiss);
        stage = "login after dismissal";
        Login(app);
        Console.WriteLine("PASS: Fechar dismissed consent without requesting account creation.");
    }

    const string PreviousVersion = "0.1.0-alpha.4";
    const string UpgradeVersion = "0.1.0-alpha.5";
    const string PreviousDigest = "7eae29924d4ad58a00fe8bc638aaa20882527e4cd1d7ce69858a1c0859dfb74d";
    const string UpgradeDigest = "1c5bb1b36d23bd881a74c2f5fc2b0eed15ef06c7c854b41b64f90f05c9d8ca5f";
    const string Uninstall = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.luckadev.blackwire_is1";
    const string Options = "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART";

    static string Digest(string file)
    {
        using (var hash = SHA256.Create())
        using (var input = File.OpenRead(file))
            return BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "").ToLowerInvariant();
    }

    static void Install(string version, string expected)
    {
        stage = "verify and install " + version;
        var file = Path.Combine(Environment.GetEnvironmentVariable("RUNNER_TEMP"), "Blackwire-" + version + ".exe");
        if (Digest(file) != expected) throw new InvalidOperationException();
        // No /DIR. Both installers must resolve the same per-user destination.
        Silent(file, Options);
    }

    static string VersionInstalled(string folder, string version)
    {
        stage = "registered version " + version;
        using (var reg = Registry.CurrentUser.OpenSubKey(Uninstall))
        {
            if (reg == null || (string)reg.GetValue("DisplayVersion") != version)
                throw new InvalidOperationException();
        }
        stage = "installed code " + version;
        var library = Path.Combine(folder, "Blackwire.dll");
        var product = FileVersionInfo.GetVersionInfo(library).ProductVersion;
        if (String.IsNullOrEmpty(product) || product.Split('+')[0] != version ||
            !File.Exists(Path.Combine(folder, "Blackwire.exe")) ||
            !File.Exists(Path.Combine(folder, "web", "index.html")) ||
            !File.Exists(Path.Combine(folder, "unins000.exe")))
            throw new InvalidOperationException();
        var bundle = Path.Combine(folder, "web", "app.js");
        var script = File.ReadAllText(bundle);
        bool upgraded = version == UpgradeVersion;
        if (!upgraded && version != PreviousVersion) throw new InvalidOperationException();
        if (!script.Contains("Testar microfone") || !script.Contains("test-mic"))
            throw new InvalidOperationException();
        // Only inspect the shipped code. This job must not activate any sensor.
        stage = "shared camera controls " + version;
        foreach (string marker in new[] { "switch-camera", "flip-camera", "cancel-camera" })
            if (!script.Contains(marker)) throw new InvalidOperationException();
        stage = "shared alpha.4 and alpha.5 voice diagnostics " + version;
        foreach (string marker in new[] { "Amostras de voz", "Buffer de voz" })
            if (!script.Contains(marker)) throw new InvalidOperationException();
        stage = "version-specific capture profiles, voice discards and queue " + version;
        foreach (string marker in new[] { "bw-quality", "packetsDiscarded", "queueStatus" })
            if (script.Contains(marker) != upgraded) throw new InvalidOperationException();
        var digest = Digest(bundle);
        stage = "installed JavaScript digest " + version;
        var expected = upgraded
            ? "7becccc4382e140a5a32353414a131c99c6fd797007705af671c5261d553217a"
            : "f1a32e55197b49bbfe9b663d3b53361c5c2b18c6450a488bae898f42c6e08354";
        if (digest != expected) throw new InvalidOperationException();
        Console.WriteLine("PASS: {0} installed web/app.js matches pinned SHA-256.", version);
        Console.WriteLine("PASS: {0} registered, DLL version verified, microphone and camera code matches this release.", version);
        return digest;
    }

    static void Test(string folder, string profile)
    {
        var original = VersionInstalled(folder, PreviousVersion);
        var info = new ProcessStartInfo(Path.Combine(folder, "Blackwire.exe")) {
            UseShellExecute = false, WorkingDirectory = folder
        };
        info.EnvironmentVariables["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--force-renderer-accessibility";
        string first = null;
        using (var app = Process.Start(info))
        {
            try
            {
                CheckConsent(app);
                stage = "explicit single confirmation";
                Press(app, Guest);
                WaitFor(app, Warning, false);
                Press(app, Confirm);
                stage = "guest display name";
                SetDisplay(app);
                stage = "initial online state";
                first = OnlineGuest(app);
                Console.WriteLine("PASS: one synthetic guest profile saved and interface online.");
                Thread.Sleep(1800);
                stage = "normal exit before upgrade";
            }
            finally
            {
                try { if (confirmed == 1 && first == null && !app.HasExited) Logout(app); }
                finally { CloseNormally(app); }
            }
        }
        if (!Directory.Exists(profile)) throw new InvalidOperationException();
        Console.WriteLine("PASS: alpha.4 closed normally. Standard WebView2 profile present.");
        Thread.Sleep(2500);
        Install(UpgradeVersion, UpgradeDigest);
        if (original == VersionInstalled(folder, UpgradeVersion) || !Directory.Exists(profile))
            throw new InvalidOperationException();
        Console.WriteLine("PASS: alpha.5 replaced the installed code in place without uninstalling alpha.4.");

        stage = "reopen after upgrade";
        using (var app = Process.Start(info))
        {
            try
            {
                if (first != OnlineGuest(app) || confirmed != 1) throw new InvalidOperationException();
                Console.WriteLine("PASS: same guest online after upgrade, no second registration.");
                stage = "sign out after upgrade";
            }
            finally
            {
                try { Logout(app); }
                finally { CloseNormally(app); }
            }
        }
        Thread.Sleep(2500);
        stage = "verify persistent logout after relaunch";
        using (var app = Process.Start(info))
        {
            try
            {
                Login(app);
                Thread.Sleep(1200);
                CheckConsent(app);
                if (confirmed != 1) throw new InvalidOperationException();
                Console.WriteLine("PASS: alpha.5 stayed signed out after relaunch and consent cancellation.");
            }
            finally { CloseNormally(app); }
        }
    }

    static void Remove(string folder)
    {
        string saved = stage;
        stage = "uninstall";
        Silent(Path.Combine(folder, "unins000.exe"), Options);
        for (int i = 0; i < 40 && File.Exists(Path.Combine(folder, "Blackwire.exe")); i++)
            Thread.Sleep(250);
        if (File.Exists(Path.Combine(folder, "Blackwire.exe")) ||
            File.Exists(Path.Combine(folder, "Blackwire.dll")) ||
            File.Exists(Path.Combine(folder, "web", "app.js")) ||
            File.Exists(Path.Combine(folder, "web", "index.html")))
            throw new InvalidOperationException();
        using (var reg = Registry.CurrentUser.OpenSubKey(Uninstall))
        {
            if (reg != null) throw new InvalidOperationException();
        }
        Console.WriteLine("PASS: app, packaged code and per-user uninstall registration removed.");
        stage = saved;
    }

    [MTAThread]
    public static int Main(string[] args)
    {
        try
        {
            if (Environment.GetEnvironmentVariable("RUNNER_ENVIRONMENT") != "github-hosted" ||
                Environment.GetEnvironmentVariable("GITHUB_REPOSITORY") != "luckadev/blackwire" ||
                Environment.GetEnvironmentVariable("GITHUB_REF") != "refs/heads/qa/windows-upgrade-a5-check" ||
                Environment.GetEnvironmentVariable("GITHUB_RUN_ATTEMPT") != "1" ||
                Environment.GetEnvironmentVariable("GITHUB_ACTOR") != "luckadev" ||
                Environment.GetEnvironmentVariable("GITHUB_EVENT_NAME") != "push" ||
                Environment.GetEnvironmentVariable("PREVIOUS_COMMIT") != "d018804076d66c223086baf833d34c11ccf32c80" ||
                args.Length != 0) return 2;
            var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var folder = Path.Combine(local, "Programs", "Blackwire");
            var profile = Path.Combine(local, "Blackwire", "WebView2");
            if (String.IsNullOrEmpty(local) || Directory.Exists(folder) || Directory.Exists(profile) ||
                !String.IsNullOrEmpty(Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER")))
                throw new InvalidOperationException();
            using (var reg = Registry.CurrentUser.OpenSubKey(Uninstall))
            {
                if (reg != null) throw new InvalidOperationException();
            }
            Install(PreviousVersion, PreviousDigest);
            try { Test(folder, profile); }
            finally { Remove(folder); }
            return 0;
        }
        catch (Exception e)
        {
            Console.Error.WriteLine("FAIL: {0} ({1})", stage, e.GetType().Name);
            return 1;
        }
    }
}
