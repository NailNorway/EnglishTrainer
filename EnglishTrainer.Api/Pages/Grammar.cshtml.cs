using EnglishTrainer.Api.Content;
using EnglishTrainer.Api.Seo;
using EnglishTrainer.Application.Telegram;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Options;

namespace EnglishTrainer.Api.Pages;

/// <summary>
/// Хаб публичной грамматики: пять отдельных тем с примерами и упражнениями.
/// </summary>
/// <remarks>
/// Материал рассчитан на начинающих и открыт без регистрации — как каталог
/// колод. Поэтому страница отдаётся готовым HTML: правила, таблицы и примеры
/// должны быть видны сразу, даже если JavaScript ещё не загрузился.
/// Подробные правила вынесены на отдельные адреса, чтобы каждая страница
/// отвечала на свой запрос. Хаб помогает выбрать тему и связывает её с колодами.
/// </remarks>
public sealed class GrammarModel(IOptions<SeoOptions> options) : PageModel
{
    public IReadOnlyList<GrammarTopic> Topics => GrammarCatalog.Topics;

    public void OnGet()
    {
        var baseUrl = options.Value.BaseUrl;
        var url = $"{baseUrl}/grammar";
        var title = "Грамматика английского для начинающих: 5 тем с примерами и упражнениями";
        var description = "To be, Present Simple, Past Simple, вопросы и отрицания — отдельные "
            + "уроки с формулами, примерами с переводом, разбором ошибок и упражнениями. "
            + "Открыто без регистрации.";

        ViewData["Title"] = title;
        ViewData["Description"] = description;
        ViewData["Canonical"] = url;
        ViewData["ShareUrl"] = CampaignLinks.TryWithUtm(
            url, "telegram", "share", "grammar_hub");
        ViewData["ShareText"] = "Грамматика английского для начинающих: 5 уроков с примерами и упражнениями";

        ViewData["JsonLd"] = StructuredData.Graph(
            StructuredData.Node(
                ("@type", "CollectionPage"),
                ("name", title),
                ("description", description),
                ("url", url),
                ("inLanguage", "ru"),
                ("dateModified", EditorialInfo.UpdatedOn),
                ("isPartOf", StructuredData.WebSite(baseUrl))),
            StructuredData.Node(
                ("@type", "ItemList"),
                ("name", "Темы грамматики английского"),
                ("numberOfItems", Topics.Count),
                ("itemListElement", Topics.Select((topic, index) => StructuredData.Node(
                    ("@type", "ListItem"),
                    ("position", index + 1),
                    ("item", StructuredData.Node(
                        ("@type", "LearningResource"),
                        ("name", topic.PageTitle),
                        ("url", $"{baseUrl}{GrammarCatalog.Path(topic)}"))))).ToArray())),
            StructuredData.Breadcrumbs(
                ("Главная", $"{baseUrl}/"),
                ("Грамматика английского", url)));
    }
}
