using EnglishTrainer.Api.Content;
using EnglishTrainer.Api.Seo;
using EnglishTrainer.Application.Telegram;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Options;

namespace EnglishTrainer.Api.Pages;

/// <summary>Отдельный урок грамматики: /grammar/{slug}.</summary>
public sealed class GrammarTopicModel(IOptions<SeoOptions> options) : PageModel
{
    public GrammarTopic Article { get; private set; } = null!;

    public IReadOnlyList<GrammarTopic> RelatedTopics { get; private set; } = [];

    public IReadOnlyList<GrammarTopic> OtherTopics { get; private set; } = [];

    public IActionResult OnGet(string slug)
    {
        var topic = GrammarCatalog.Get(slug);

        if (topic is null)
            return NotFound();

        // Адрес в нижнем регистре — канонический. Старенее написание ведёт на него
        // постоянным редиректом, чтобы не плодить дубли в индексе.
        if (!string.Equals(slug, topic.Slug, StringComparison.Ordinal))
            return RedirectPermanent(GrammarCatalog.Path(topic));

        Article = topic;
        RelatedTopics = topic.RelatedTopics
            .Select(GrammarCatalog.Get)
            .OfType<GrammarTopic>()
            .ToList();
        OtherTopics = GrammarCatalog.Topics.Where(other => other.Slug != topic.Slug).ToList();

        var baseUrl = options.Value.BaseUrl;
        var url = $"{baseUrl}{GrammarCatalog.Path(topic)}";

        ViewData["Title"] = topic.MetaTitle;
        ViewData["Description"] = topic.Description;
        ViewData["Canonical"] = url;
        ViewData["OgType"] = "article";
        ViewData["ShareUrl"] = CampaignLinks.TryWithUtm(
            url, "telegram", "share", $"grammar_{topic.Slug}");
        ViewData["ShareText"] = $"{topic.NavLabel}: правило, примеры и упражнение — EnglishTrainer";

        ViewData["JsonLd"] = StructuredData.Graph(
            StructuredData.Node(
                ("@type", "LearningResource"),
                ("name", topic.PageTitle),
                ("description", topic.Description),
                ("url", url),
                ("inLanguage", "ru"),
                ("learningResourceType", "Учебная статья"),
                ("educationalLevel", topic.Level),
                ("teaches", new[] { topic.NavLabel }),
                ("dateModified", EditorialInfo.UpdatedOn),
                ("author", StructuredData.Organization(baseUrl)),
                ("publisher", StructuredData.Organization(baseUrl)),
                ("isPartOf", StructuredData.WebSite(baseUrl))),
            StructuredData.Breadcrumbs(
                ("Главная", $"{baseUrl}/"),
                ("Грамматика английского", $"{baseUrl}/grammar"),
                (topic.PageTitle, url)));

        return Page();
    }
}
