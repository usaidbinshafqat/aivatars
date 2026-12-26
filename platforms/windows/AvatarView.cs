// WPF. NuGet: Microsoft.Web.WebView2. Add dist/player.html as Content, copy if newer, in a "aivatars" folder.
using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Aivatars;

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
}
