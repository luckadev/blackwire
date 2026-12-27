// Run only on a clean GitHub-hosted Windows VM. No screenshots, keystrokes,
// media, existing accounts, browser debugging, DOM inspection or UI text dumps.
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Automation;

internal static class WindowsPublished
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

    static void StopApp(Process app)
    {
        if (app.HasExited) return;
        app.CloseMainWindow();
        if (!app.WaitForExit(10000)) { app.Kill(); app.WaitForExit(5000); }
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

    static void Test(string folder)
    {
        string exe = Path.Combine(folder, "Blackwire.exe");
        var info = new ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = folder };
        info.EnvironmentVariables["WEBVIEW2_USER_DATA_FOLDER"] = folder + "-empty-profile";
        info.EnvironmentVariables["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--force-renderer-accessibility";
        string first = null;
        using (var app = Process.Start(info))
        {
            try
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
                Console.WriteLine("PASS: Fechar dismissed consent without an account.");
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
            }
            finally
            {
                try { if (confirmed == 1 && first == null && !app.HasExited) Logout(app); }
                finally { StopApp(app); }
            }
        }
        Thread.Sleep(2500);
        stage = "relaunch and session restoration";
        using (var app = Process.Start(info))
        {
            try
            {
                if (first != OnlineGuest(app)) throw new InvalidOperationException();
                Console.WriteLine("PASS: reopened installed EXE, same guest restored and online.");
                stage = "sign out";
            }
            finally
            {
                try { Logout(app); }
                finally { StopApp(app); }
            }
        }
    }

    [MTAThread]
    public static int Main(string[] args)
    {
        try
        {
            if (Environment.GetEnvironmentVariable("RUNNER_ENVIRONMENT") != "github-hosted" ||
                Environment.GetEnvironmentVariable("GITHUB_REPOSITORY") != "luckadev/blackwire" ||
                Environment.GetEnvironmentVariable("GITHUB_REF") != "refs/heads/qa/windows-offline" ||
                Environment.GetEnvironmentVariable("GITHUB_RUN_ATTEMPT") != "1" ||
                Environment.GetEnvironmentVariable("GITHUB_ACTOR") != "luckadev" ||
                Environment.GetEnvironmentVariable("GITHUB_EVENT_NAME") != "push" ||
                Environment.GetEnvironmentVariable("PREVIOUS_COMMIT") != "0e6f8a795efb590ac5b3ad720af4504889f19a46" ||
                args.Length != 1) return 2;
            string folder = Path.Combine(Environment.GetEnvironmentVariable("RUNNER_TEMP"),
                "Blackwire-UIA-" + Guid.NewGuid().ToString("N"));
            stage = "install";
            Silent(Path.GetFullPath(args[0]), "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR=\"" + folder + "\"");
            try { Test(folder); }
            finally
            {
                string saved = stage;
                stage = "uninstall";
                Silent(Path.Combine(folder, "unins000.exe"), "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART");
                for (int i = 0; i < 40 && File.Exists(Path.Combine(folder, "Blackwire.exe")); i++)
                    Thread.Sleep(250);
                if (File.Exists(Path.Combine(folder, "Blackwire.exe")) ||
                    File.Exists(Path.Combine(folder, "web", "index.html"))) throw new InvalidOperationException();
                Console.WriteLine("PASS: application uninstalled and packaged login files removed.");
                stage = saved;
            }
            return 0;
        }
        catch (Exception e)
        {
            Console.Error.WriteLine("FAIL: {0} ({1})", stage, e.GetType().Name);
            return 1;
        }
    }
}
