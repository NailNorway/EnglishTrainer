using Microsoft.AspNetCore.Mvc;

namespace EnglishTrainer.Api.Endpoints;

/// <summary>
/// Адреса Angular-интерфейса. Собранная оболочка лежит в <c>wwwroot/index.html</c>
/// и отдаётся статикой с корня; здесь перечислены только внутренние маршруты,
/// которым нужен возврат оболочки при прямом заходе или обновлении страницы.
/// </summary>
/// <remarks>
/// <para>
/// Маршруты перечислены явно и совпадают с <c>frontend/src/app/app.routes.ts</c>,
/// а не заданы шаблоном-перехватчиком на любой путь. Перехватчик отвечал бы 200
/// на любой несуществующий адрес, и поисковик получил бы бесконечное число
/// «мягких» копий главной — это типовая причина потери позиций, которую потом
/// трудно заметить. Публичные SEO-страницы (<c>/decks</c>, <c>/grammar</c>, …)
/// остаются за Razor Pages и в этот список не входят.
/// </para>
/// <para>
/// Разделы закрыты входом, поэтому каждый ответ несёт <c>noindex</c>: в выдаче
/// им делать нечего, а без заголовка робот проиндексировал бы пустую оболочку
/// и счёл бы сайт набором страниц без содержания.
/// </para>
/// </remarks>
public static class SpaEndpoints
{
    private static readonly string[] Routes =
    [
        "/login",
        "/forgot",
        "/reset",
        "/updates",
        "/telegram",
        "/study",
        "/study/session",
        "/study/deck/{slug}",
        "/words",
        "/words/{scope}",
        "/favorites",
        "/friends",
        "/settings",
        "/profile",
        "/progress",
        "/user/{username}",
    ];

    public static IEndpointRouteBuilder MapSpaEndpoints(this IEndpointRouteBuilder app)
    {
        foreach (var route in Routes)
        {
            app.MapGet(route, (
                    HttpContext context,
                    [FromServices] IWebHostEnvironment environment) =>
                {
                    context.Response.Headers["X-Robots-Tag"] = "noindex, follow";

                    // Оболочка не кешируется: номер версии и состояние входа
                    // меняются, а браузер не должен показывать прошлую копию.
                    context.Response.Headers.CacheControl = "no-cache, must-revalidate";

                    var indexPath = Path.Combine(environment.WebRootPath, "index.html");

                    if (!File.Exists(indexPath))
                    {
                        // Честный отказ вместо пустой страницы: без Angular-сборки
                        // приложение не запустится, и это должно быть видно сразу.
                        return Results.NotFound("Angular-приложение не собрано.");
                    }

                    return Results.File(indexPath, "text/html; charset=utf-8");
                })
                .WithTags("Интерфейс")
                .AllowAnonymous();
        }

        // Старые адреса беты /app/... ведут на те же страницы с корня. Закладки
        // и ссылки из переписки продолжают работать после переключения адреса.
        app.MapGet("/app", (HttpContext context) =>
                Results.Redirect(
                    context.Request.QueryString.HasValue ? "/" + context.Request.QueryString.Value : "/",
                    permanent: true))
            .WithTags("Интерфейс")
            .AllowAnonymous();

        app.MapGet("/app/{**path}", (string? path, HttpContext context) =>
            {
                var target = "/" + (path ?? string.Empty).TrimStart('/');

                if (context.Request.QueryString.HasValue)
                {
                    target += context.Request.QueryString.Value;
                }

                return Results.Redirect(target, permanent: true);
            })
            .WithTags("Интерфейс")
            .AllowAnonymous();

        return app;
    }
}
