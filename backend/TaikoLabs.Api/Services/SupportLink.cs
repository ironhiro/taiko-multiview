namespace TaikoLabs.Api.Services;

/// <summary>
/// Settings for 후원하기, the credit line's link to wherever viewers can chip in for the
/// server. A setting rather than a constant because the service behind it may change (or turn
/// the account away) without the page changing, and because one image serves every environment.
/// Off unless <see cref="Url"/> is set; unset, the page has no such link at all.
/// </summary>
public sealed class SupportOptions
{
    public const string SectionName = "Support";

    /// <summary>The address the link opens: absolute, https.</summary>
    public string? Url { get; set; }
}

public static class SupportLink
{
    /// <summary>
    /// The address to hand the page, or null when there is none: nothing set (the usual case,
    /// said nothing about), or something that is not an https address (said with a warning, and
    /// the page goes without the link). It ends up as a link's href, so nothing but https gets
    /// through - no javascript:, and no relative path that would lead back into this site.
    /// </summary>
    public static string? Resolve(string? configured, ILogger logger)
    {
        if (string.IsNullOrWhiteSpace(configured))
        {
            return null;
        }

        var url = configured.Trim();

        // Uri alone would read "https:example.com" as an address too; the slashes are asked for
        // as written, since the text itself is what the browser gets.
        if (!url.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            || !Uri.TryCreate(url, UriKind.Absolute, out _))
        {
            // The value itself is not logged: it may be whatever was pasted by mistake.
            logger.LogWarning(
                "Support:Url is set but is not an absolute https:// address ({Length} characters); the support link is off",
                url.Length);
            return null;
        }

        return url;
    }
}
