namespace EnglishTrainer.Application.Telegram;

/// <summary>
/// Метки перехода для ссылок из Telegram и кнопок «поделиться».
/// </summary>
/// <remarks>
/// Источник, канал и кампания лежат в query-параметрах, а не в пути: canonical
/// страницы остаётся чистым, а Яндекс.Метрика раскладывает заходы по
/// utm_source / utm_medium / utm_campaign. robots.txt уже просит Яндексу
/// склеивать такие адреса с основным.
/// </remarks>
public static class CampaignLinks
{
    /// <summary>
    /// Добавляет utm-метки к абсолютному HTTP(S)-адресу. Для относительного,
    /// пустого или недопустимого адреса возвращает <c>null</c>: лучше отправить
    /// сообщение без кнопки, чем сломанную ссылку.
    /// </summary>
    public static string? TryWithUtm(
        string? url, string source, string medium, string campaign)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
        {
            return null;
        }

        var parts = new List<string>();

        if (!string.IsNullOrEmpty(uri.Query))
        {
            parts.Add(uri.Query.TrimStart('?'));
        }

        parts.Add("utm_source=" + Uri.EscapeDataString(source));
        parts.Add("utm_medium=" + Uri.EscapeDataString(medium));
        parts.Add("utm_campaign=" + Uri.EscapeDataString(campaign));

        var builder = new UriBuilder(uri) { Query = string.Join("&", parts) };
        return builder.Uri.AbsoluteUri;
    }

    /// <summary>Чистый адрес сайта без query — для текстов описания и подписи.</summary>
    public static string? SiteRoot(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
            ? uri.GetLeftPart(UriPartial.Authority)
            : null;
}
