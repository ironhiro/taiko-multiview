using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace TaikoLabs.Api.Tests;

/// <summary>
/// 후원하기 is switched on by one setting, its address, handed to the page with the venue list.
/// Off - unset, or set to something that is not an https address - the answer is what it was
/// before the setting existed, and the server starts all the same.
/// </summary>
public class SupportLinkTests
{
    private const string Address = "https://example.com/support";

    [Theory]
    [InlineData(Address, Address)]
    // Pasted with a stray space or newline around it.
    [InlineData("  https://example.com/support\n", Address)]
    [InlineData("HTTPS://example.com/support?amount=1&memo=a%20b", "HTTPS://example.com/support?amount=1&memo=a%20b")]
    public async Task An_https_address_goes_out_with_the_venue_list(string configured, string expected)
    {
        await using var app = new App(configured);

        var venues = await VenuesOf(app);

        Assert.Equal(expected, venues.GetProperty("supportUrl").GetString());
        Assert.NotEqual(0, venues.GetProperty("venues").GetArrayLength());
        Assert.DoesNotContain(app.Logs.All, entry => entry.Level == LogLevel.Warning && entry.Text.Contains("Support:Url"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task With_nothing_set_the_venue_list_has_no_such_field_and_nothing_is_said(string? configured)
    {
        await using var app = new App(configured);

        var venues = await VenuesOf(app);

        Assert.False(venues.TryGetProperty("supportUrl", out _));
        Assert.DoesNotContain(app.Logs.All, entry => entry.Text.Contains("Support:Url"));
    }

    [Theory]
    [InlineData("http://example.com/support")]
    [InlineData("javascript:alert(1)")]
    [InlineData("data:text/html,hello")]
    [InlineData("/support")]
    [InlineData("support")]
    [InlineData("//example.com/support")]
    [InlineData("example.com/support")]
    [InlineData("https:example.com/support")]
    [InlineData("https:///")]
    [InlineData("https://")]
    public async Task Anything_else_leaves_the_link_off_and_is_warned_about_without_being_repeated(string configured)
    {
        await using var app = new App(configured);

        var venues = await VenuesOf(app);

        Assert.False(venues.TryGetProperty("supportUrl", out _));
        Assert.NotEqual(0, venues.GetProperty("venues").GetArrayLength());
        var warning = Assert.Single(app.Logs.All, entry => entry.Text.Contains("Support:Url"));
        Assert.Equal(LogLevel.Warning, warning.Level);
        Assert.DoesNotContain(warning.Properties.Values, value => configured.Equals(value as string));
    }

    private static async Task<JsonElement> VenuesOf(App app)
    {
        using var client = app.CreateClient();
        var response = await client.GetAsync("/api/venues");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
    }

    private sealed class App(string? url) : WebApplicationFactory<Program>
    {
        private readonly string _scratch = Path.Combine(Path.GetTempPath(), $"taiko-support-test-{Guid.NewGuid():N}");

        public ClientDiagnosticsTests.CapturedLogs Logs { get; } = new();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Production");
            builder.UseSetting("YouTube:Mode", "Mock");
            builder.UseSetting("YouTube:ApiKey", "");
            builder.UseSetting("Venues:ClosureCachePath", Path.Combine(_scratch, "closures.json"));
            builder.UseSetting("Venues:LiveCachePath", Path.Combine(_scratch, "live.json"));
            if (url is not null)
            {
                builder.UseSetting("Support:Url", url);
            }

            builder.ConfigureLogging(logging => logging.AddProvider(Logs));
            // No polling of YouTube or the closure feed while testing a setting.
            builder.ConfigureTestServices(services => services.RemoveAll<IHostedService>());
        }
    }
}
