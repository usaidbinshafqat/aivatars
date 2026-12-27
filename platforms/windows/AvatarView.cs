// WPF. NuGet: Microsoft.Web.WebView2. Add dist/player.html as Content, copy if newer, in a "aivatars" folder.
using System;
using System.Globalization;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Aivatars;

public enum GazeMode { Cursor, Typing }

public sealed class AvatarView : WebView2
{
    private Task? _ready;
    public event EventHandler? Tapped;

    public AvatarView() => DefaultBackgroundColor = System.Drawing.Color.Transparent;

    // The control must be in a window before the first call: WebView2 needs a parent handle.
    private Task Ready() => _ready ??= InitAsync();

    private async Task InitAsync()
    {
        await EnsureCoreWebView2Async();
        CoreWebView2.SetVirtualHostNameToFolderMapping("aivatars.local", Path.Combine(AppContext.BaseDirectory, "aivatars"), CoreWebView2HostResourceAccessKind.DenyCors);
        var done = new TaskCompletionSource();
        CoreWebView2.WebMessageReceived += (_, e) => { if (e.TryGetWebMessageAsString().Contains("\"type\":\"tap\"")) Tapped?.Invoke(this, EventArgs.Empty); };
        NavigationCompleted += (_, e) => { if (e.IsSuccess) done.TrySetResult(); else done.TrySetException(new IOException($"player.html failed to load: {e.WebErrorStatus}")); };
        CoreWebView2.Navigate("https://aivatars.local/player.html");
        await done.Task;
    }

    public async Task LoadAsync(string specJson) { await Ready(); await ExecuteScriptAsync($"avatarHost.load({JsonSerializer.Serialize(specJson)})"); }
    public async Task LoadSeedAsync(int number) { await Ready(); await ExecuteScriptAsync($"avatarHost.seed({number})"); }
    public async Task SetStateAsync(string state) { await Ready(); await ExecuteScriptAsync($"avatarHost.setState({JsonSerializer.Serialize(state)})"); }
    public async Task LookAsync(double x, double y, GazeMode mode = GazeMode.Cursor, double head = 1.0)
    {
        await Ready();
        var gx = double.IsFinite(x) ? x : 0;
        var gy = double.IsFinite(y) ? y : 0;
        var gh = double.IsFinite(head) ? head : 1;
        var m = mode == GazeMode.Typing ? "typing" : "cursor";
        await ExecuteScriptAsync(string.Create(CultureInfo.InvariantCulture, $"avatarHost.look({gx}, {gy}, {{mode:\"{m}\", head:{gh}}})"));
    }
    public Task LookTypingAsync(double progress, double y = -0.45, double span = 0.85, double head = 1.0)
    {
        var p = Math.Clamp(double.IsFinite(progress) ? progress : 0, 0, 1);
        return LookAsync((p * 2 - 1) * span, y, GazeMode.Typing, head);
    }
    public async Task ClearLookAsync() { await Ready(); await ExecuteScriptAsync("avatarHost.look(null)"); }
}
