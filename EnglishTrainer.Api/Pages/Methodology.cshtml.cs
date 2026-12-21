using EnglishTrainer.Api.Content;
using EnglishTrainer.Api.Seo;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Options;

namespace EnglishTrainer.Api.Pages;

/// <summary>Как готовятся и проверяются публичные учебные материалы.</summary>
public sealed class MethodologyModel(IOptions<SeoOptions> options) : PageModel
{
    public void OnGet()
    {
        var baseUrl = options.Value.BaseUrl;
        var url = $"{baseUrl}/methodology";
        var title = "Как готовятся материалы EnglishTrainer: редакция и методика";
        var description = "Кто автор материалов EnglishTrainer, как подбираются слова и примеры, "
            + "как проверяются упражнения и что обновляется на страницах. Понятная методика "
            + "бесплатного словаря и уроков грамматики.";

        ViewData["Title"] = title;
        ViewData["Description"] = description;
        ViewData["Canonical"] = url;
        ViewData["ShareUrl"] = EnglishTrainer.Application.Telegram.CampaignLinks.TryWithUtm(
            url, "telegram", "share", "methodology");
        ViewData["ShareText"] = "Как EnglishTrainer готовит материалы: редакция и методика";
        ViewData["JsonLd"] = StructuredData.Graph(
            StructuredData.Node(
                ("@type", "AboutPage"),
                ("name", title),
                ("description", description),
                ("url", url),
                ("inLanguage", "ru"),
                ("dateModified", EditorialInfo.UpdatedOn),
                ("author", StructuredData.Organization(baseUrl)),
                ("publisher", StructuredData.Organization(baseUrl)),
                ("isPartOf", StructuredData.WebSite(baseUrl))),
            StructuredData.Breadcrumbs(
                ("Главная", $"{baseUrl}/"),
                ("Методика и редакция", url)));
    }
}
