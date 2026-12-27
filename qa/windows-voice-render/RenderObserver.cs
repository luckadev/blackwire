using System.IO.Pipes;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace Blackwire;

internal static class RenderObserver
{
    internal static void Log(string s)
    {
        File.AppendAllText(Path.Combine(AppContext.BaseDirectory, "events.txt"), s + "\n");
    }

    internal static void Attach(CoreWebView2 core)
    {
        Log("created");
        core.IsDocumentPlayingAudioChanged += (_, _) =>
            Log(core.IsDocumentPlayingAudio && !core.IsMuted ? "playing" : "quiet");
        core.PermissionRequested += (_, _) => Log("permission");
        // Registered after the smoke host policy. Cancel synchronously, before
        // observation, even if the event log cannot be written.
        core.ScreenCaptureStarting += (_, capture) =>
        {
            capture.Cancel = true;
            Log("screen-denied");
        };
        core.NavigationCompleted += async (_, e) =>
        {
            if (!e.IsSuccess || core.Source != "https://blackwire.local/index.html")
            {
                Log("navigation-failed");
                return;
            }
            try { await Serve(core); }
            catch (Exception err) { Log("host-" + err.GetType().Name); }
        };
    }

    private static async Task Serve(CoreWebView2 core)
    {
        var id = Guid.Parse(Environment.GetEnvironmentVariable("BW_RENDER_PIPE")!);
        using var pipe = new NamedPipeServerStream("bw-render-" + id, PipeDirection.InOut, 1,
            PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
        Log("ready");
        await pipe.WaitForConnectionAsync();
        using var reader = new StreamReader(pipe, new UTF8Encoding(false));
        using var writer = new StreamWriter(pipe, new UTF8Encoding(false)) { AutoFlush = true };
        while (await reader.ReadLineAsync() is string line && line.Length < 65536)
        {
            var request = JsonSerializer.Deserialize<JsonElement>(line);
            var op = request.GetProperty("op").GetString();
            if (op is "watch" or "play" or "deafen" or "leave" or "voice" or "screen" or "fullscreen" or "receive-video" or "limit-video")
            {
                var target = await core.ExecuteScriptAsync("window.pointFor('" + op + "')");
                if (target != "null")
                {
                    var point = JsonSerializer.Deserialize<JsonElement>(target);
                    foreach (var type in new[] { "mousePressed", "mouseReleased" })
                    {
                        var input = new { type, x = point.GetProperty("x"), y = point.GetProperty("y"),
                            button = "left", clickCount = 1, buttons = type == "mousePressed" ? 1 : 0 };
                        await core.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", JsonSerializer.Serialize(input));
                    }
                }
                await writer.WriteLineAsync(target == "null" ? "false" : "true");
                continue;
            }
            if (op is not ("drain" or "receive" or "snapshot" or "status")) return;
            await core.ExecuteScriptAsync("window.requestLab(" + JsonSerializer.Serialize(request) + ")");
            for (int i = 0; i < 200; i++)
            {
                var result = await core.ExecuteScriptAsync("window.labReply");
                if (result != "null")
                {
                    await writer.WriteLineAsync(result);
                    break;
                }
                if (i == 199) throw new TimeoutException();
                await Task.Delay(25);
            }
        }
    }
}
