using EnglishTrainer.Api.Seo;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Options;

namespace EnglishTrainer.Api.Pages;

/// <summary>
/// Публичная страница грамматики: to be, Present Simple, Past Simple,
/// отрицания и вопросы.
/// </summary>
/// <remarks>
/// Материал рассчитан на начинающих и открыт без регистрации — как каталог
/// колод. Поэтому страница отдаётся готовым HTML: правила, таблицы и примеры
/// должны быть видны сразу, даже если JavaScript ещё не загрузился.
/// Озвучка примеров — прогрессивное улучшение: кнопки появляются только там,
/// где браузер умеет синтезировать речь.
/// </remarks>
public sealed class GrammarModel(IOptions<SeoOptions> options) : PageModel
{
    public void OnGet()
    {
        var baseUrl = options.Value.BaseUrl;
        var url = $"{baseUrl}/grammar";
        var title = "Грамматика английского для начинающих: to be, Present Simple и Past Simple";
        var description = "To be, Present Simple, Past Simple, отрицания и вопросы простыми словами: "
            + "формулы, таблицы, примеры с переводом и задания для самопроверки.";

        ViewData["Title"] = title;
        ViewData["Description"] = description;
        ViewData["Canonical"] = url;

        ViewData["JsonLd"] = StructuredData.Graph(
            StructuredData.Node(
                ("@type", "LearningResource"),
                ("name", title),
                ("description", description),
                ("url", url),
                ("inLanguage", "ru"),
                ("learningResourceType", "Справочник"),
                ("educationalLevel", "A1–A2"),
                ("teaches", new[] { "to be", "Present Simple", "Past Simple", "отрицания", "вопросы" }),
                ("isPartOf", StructuredData.WebSite(baseUrl))),
            StructuredData.Breadcrumbs(
                ("Главная", $"{baseUrl}/"),
                ("Грамматика английского", url)));
    }
}
