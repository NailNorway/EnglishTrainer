using System.Text.Encodings.Web;
using System.Globalization;
using System.Security.Claims;
using EnglishTrainer.Domain.Repositories;
using EnglishTrainer.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;

namespace EnglishTrainer.Api.Authentication;

/// <summary>
/// Аутентификация по токену в заголовке <c>Authorization: Bearer ...</c>.
/// </summary>
/// <remarks>
/// <para>
/// Обработчик встроен в стандартный конвейер аутентификации ASP.NET Core, поэтому
/// эндпоинты закрываются обычным <c>RequireAuthorization()</c>, а идентификатор
/// пользователя доступен через <c>HttpContext.User</c>. Ручная проверка заголовка
/// в каждом обработчике рано или поздно приводит к забытому эндпоинту без проверки.
/// </para>
/// <para>
/// Здесь же проходит граница между «токена нет» и «токен неверен»:
/// в первом случае возвращается <see cref="AuthenticateResult.NoResult"/> —
/// запрос может пройти дальше как анонимный, во втором — отказ.
/// </para>
/// </remarks>
public sealed class TokenAuthenticationHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    private const string BearerPrefix = "Bearer ";

    private readonly JwtTokenValidator _validator;
    private readonly IUserRepository _users;

    public TokenAuthenticationHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder,
        JwtTokenValidator validator,
        IUserRepository users)
        : base(options, logger, encoder)
    {
        _validator = validator;
        _users = users;
    }

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(HeaderNames.Authorization, out var headerValues))
            return AuthenticateResult.NoResult();

        var header = headerValues.ToString();

        if (!header.StartsWith(BearerPrefix, StringComparison.OrdinalIgnoreCase))
            return AuthenticateResult.NoResult();

        var validation = _validator.Validate(header[BearerPrefix.Length..].Trim());

        if (!validation.IsValid || validation.Principal is null)
        {
            // Причина отказа уходит в лог, но не в тело ответа: иначе клиент
            // получает подсказку, чем именно не устроен его токен.
            Logger.LogDebug("Токен отклонён: {Reason}", validation.Error);
            return AuthenticateResult.Fail(validation.Error ?? "Некорректный токен.");
        }

        var subject = validation.Principal.FindFirstValue(ClaimTypes.NameIdentifier);
        var version = validation.Principal.FindFirstValue("ver");

        if (!int.TryParse(subject, NumberStyles.Integer, CultureInfo.InvariantCulture, out var userId)
            || !int.TryParse(version, NumberStyles.None, CultureInfo.InvariantCulture, out var tokenVersion))
        {
            return AuthenticateResult.Fail("Некорректные данные токена.");
        }

        // Подписи и срока мало: после смены пароля версия в базе становится
        // больше и заранее выданный токен обязан перестать работать.
        var user = await _users.GetByIdAsync(userId, Context.RequestAborted);
        if (user is null || user.TokenVersion != tokenVersion)
        {
            Logger.LogDebug("Токен отклонён: пользователь не найден или токен отозван.");
            return AuthenticateResult.Fail("Токен отозван.");
        }

        return AuthenticateResult.Success(
            new AuthenticationTicket(validation.Principal, Scheme.Name));
    }
}
