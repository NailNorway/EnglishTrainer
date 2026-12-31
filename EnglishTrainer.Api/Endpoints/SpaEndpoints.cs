using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.StaticFiles;

namespace EnglishTrainer.Api.Endpoints;

/// <summary>
/// Адреса интерфейса приложения.
/// </summary>
/// <remarks>
/// <para>
/// Оболочка приложения — один документ <c>index.html</c>, который сам решает,
/// что показать по адресу. Раньше адрес жил в хеше (<c>/#/friends</c>), и сервер
/// о разделах не знал вовсе. Теперь адреса обычные, поэтому каждый из них нужно
/// отдать серверу — иначе прямой заход на <c>/friends</c> или обновление
/// страницы (F5) вернуло бы 404.
/// </para>
/// <para>
/// Маршруты перечислены явно, а не шаблоном-перехватчиком на любой путь.
/// Перехватчик отвечал бы 200 на любой несуществующий адрес, и поисковик получил
/// бы бесконечное число «мягких» копий главной — это типовая причина потери
/// позиций, которую потом трудно заметить.
/// </para>
/// <para>
/// Разделы закрыты входом, поэтому каждый ответ несёт <c>noindex</c>: в выдаче
/// им делать нечего, а без заголовка робот проиндексировал бы пустую оболочку
/// и счёл бы сайт набором страниц без содержания.
/// </para>
/// </remarks>
public static class SpaEndpoints
{
    private static readonly FileExtensionContentTypeProvider ContentTypes = new();

    private static readonly string[] Routes =
    [
        "/study",
        "/favorites",
        "/friends",
        "/settings",
          "/profile",
          "/progress",
        "/updates",
        "/forgot",
        "/reset",
        "/words",
        "/words/{scope}",
        "/user/{username}"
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
                    return Results.File(indexPath, "text/html; charset=utf-8");
                })
                .WithTags("Интерфейс")
                .AllowAnonymous();
        }

        return app;
    }

    /// <summary>
    /// Бета-версия интерфейса на Angular: отдельный префикс <c>/app</c>.
    /// </summary>
    /// <remarks>
    /// <para>
    /// Основной интерфейс пока остаётся прежним: в Angular перенесена только
    /// часть разделов, и подменять им всю оболочку значило бы убрать у людей
    /// работающие «Друзья», «Настройки», «Профиль» и «Удержание».
    /// </para>
    /// <para>
    /// Angular собирается в <c>wwwroot/app</c> в образе (стадия frontend-build
    /// в Dockerfile). Статика отдаётся обычным UseStaticFiles,
    /// а на внутренние адреса Angular (например, <c>/app/study</c>) сервер
    /// отвечает его <c>index.html</c>, чтобы F5 и прямые ссылки не давали 404.
    /// </para>
    /// <para>
    /// Запрос несуществующего файла с расширением — честный 404, а не оболочка:
    /// иначе браузер получил бы HTML вместо скрипта и ошибка выглядела бы
    /// загадочной. Бета закрыта от индексации, чтобы не плодить дубли страниц.
    /// </para>
    /// </remarks>
    public static IEndpointRouteBuilder MapAngularApp(this IEndpointRouteBuilder app)
    {
        app.MapGet("/app/{**path}", (
                string? path,
                HttpContext context,
                [FromServices] IWebHostEnvironment environment) =>
            {
                // Маршрут /app/{**path} совпадает и с /app без косой черты.
                // Выравниваем адрес: базовый href у Angular — /app/, и без
                // завершающей косой черты относительные ссылки считались бы
                // от корня сайта. Проверяем именно путь запроса, иначе
                // безусловный Redirect("/app/") зацикливался бы сам на себя.
                if (context.Request.Path.Value == "/app")
                {
                    return Results.Redirect("/app/");
                }

                // Статика под /app/ отдаётся здесь же, а не только обычным
                // UseStaticFiles: маршрут-ловушка /app/{**path} успевает
                // сработать раньше, и без этого файлы main-*.js получали бы
                // 404, хотя лежат на диске.
                var root = Path.GetFullPath(Path.Combine(environment.WebRootPath, "app"));
                var relative = string.IsNullOrEmpty(path) ? "index.html" : path;
                var candidate = Path.GetFullPath(
                    Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar)));

                // Защита от выхода за пределы wwwroot/app через .. в адресе.
                if (!candidate.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal))
                {
                    return Results.NotFound();
                }

                if (File.Exists(candidate) && !relative.EndsWith(".html", StringComparison.OrdinalIgnoreCase))
                {
                    context.Response.Headers.CacheControl = "no-cache, must-revalidate";
                    var contentType = ContentTypes.TryGetContentType(candidate, out var known)
                        ? known
                        : "application/octet-stream";
                    return Results.File(candidate, contentType);
                }

                // Файл с расширением, которого нет на диске, — честный 404,
                // а не HTML-оболочка вместо скрипта.
                if (!string.IsNullOrEmpty(path) && Path.HasExtension(path))
                {
                    return Results.NotFound();
                }

                var indexPath = Path.Combine(root, "index.html");

                if (!File.Exists(indexPath))
                {
                    return Results.NotFound("Angular-приложение не собрано.");
                }

                context.Response.Headers["X-Robots-Tag"] = "noindex, nofollow";
                context.Response.Headers.CacheControl = "no-cache, must-revalidate";

                return Results.File(indexPath, "text/html; charset=utf-8");
            })
            .WithTags("Интерфейс")
            .AllowAnonymous();

        return app;
    }
}
