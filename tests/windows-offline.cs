// Run only on a clean GitHub-hosted Windows VM. No screenshots, keystrokes,
// media, stored accounts, browser debugging, DOM inspection or UI text dumps.
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Automation;

internal static class WindowsOffline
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
        // Only these two reviewed controls may be invoked. Never activate Confirm.
        if (label != Guest && label != Dismiss) throw new InvalidOperationException();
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

    static void Test(string folder)
    {
        string exe = Path.Combine(folder, "Blackwire.exe");
        var info = new ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = folder };
        info.EnvironmentVariables["WEBVIEW2_USER_DATA_FOLDER"] = folder + "-empty-profile";
        info.EnvironmentVariables["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] =
            "--force-renderer-accessibility --disable-background-networking --disable-quic " +
            "--proxy-server=http://127.0.0.1:9 --host-resolver-rules=\"MAP *.supabase.co ~NOTFOUND\"";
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
                Console.WriteLine("PASS: Fechar dismissed the dialog and returned to login. No affirmative control invoked.");
            }
            finally
            {
                if (!app.HasExited)
                {
                    app.CloseMainWindow();
                    if (!app.WaitForExit(10000)) { app.Kill(); app.WaitForExit(5000); }
                }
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
