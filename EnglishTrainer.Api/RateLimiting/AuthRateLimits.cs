using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EnglishTrainer.Api.RateLimiting;

/// <summary>
/// Ограничения частоты для небезопасных входов: подбора пароля, регистрации,
/// восстановления доступа и смены пароля.
/// </summary>
/// <remarks>
/// Лимиты хранятся в памяти процесса и считаются отдельно по IP и по имени
/// политики. Для одного экземпляра API за Caddy этого достаточно; при
/// горизонтальном масштабировании потребуется общий счётчик (например, Redis).
/// </remarks>
public static class AuthRateLimits
{
    public const string Register = "auth-register";
    public const string Login = "auth-login";
    public const string ForgotPassword = "auth-forgot-password";
    public const string ResetPassword = "auth-reset-password";
    public const string ResetMethod = "auth-reset-method";
    public const string TelegramSignIn = "auth-telegram-signin";
    public const string TelegramLink = "auth-telegram-link";
    public const string PasswordChange = "password-change";

    public static IServiceCollection AddAuthRateLimits(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.OnRejected = async (context, ct) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    var seconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
                    context.HttpContext.Response.Headers.RetryAfter =
                        seconds.ToString(CultureInfo.InvariantCulture);
                }

                context.HttpContext.Response.ContentType = "application/problem+json";
                await context.HttpContext.Response.WriteAsJsonAsync(new ProblemDetails
                {
                    Status = StatusCodes.Status429TooManyRequests,
                    Title = "Слишком много запросов",
                    Detail = "Слишком много попыток. Подождите и попробуйте снова.",
                    Instance = context.HttpContext.Request.Path
                }, ct);
            };

            // Порог рассчитан на небольшую веб-версию: обычный вход и пара
            // восстановлений не упираются в лимит, а перебор резко замедляется.
            options.AddPolicy(Register, context =>
                PerClientIp(context, Register, permitLimit: 10, TimeSpan.FromMinutes(10)));
            options.AddPolicy(Login, context =>
                PerClientIp(context, Login, permitLimit: 10, TimeSpan.FromMinutes(1)));
            options.AddPolicy(ForgotPassword, context =>
                PerClientIp(context, ForgotPassword, permitLimit: 5, TimeSpan.FromMinutes(15)));
            options.AddPolicy(ResetPassword, context =>
                PerClientIp(context, ResetPassword, permitLimit: 10, TimeSpan.FromMinutes(15)));
            options.AddPolicy(ResetMethod, context =>
                PerClientIp(context, ResetMethod, permitLimit: 60, TimeSpan.FromMinutes(1)));
            options.AddPolicy(TelegramSignIn, context =>
                PerClientIp(context, TelegramSignIn, permitLimit: 30, TimeSpan.FromMinutes(1)));
            options.AddPolicy(TelegramLink, context =>
                PerClientIp(context, TelegramLink, permitLimit: 10, TimeSpan.FromMinutes(1)));
            options.AddPolicy(PasswordChange, context =>
                PerClientIp(context, PasswordChange, permitLimit: 10, TimeSpan.FromMinutes(15)));
        });

        return services;
    }

    private static RateLimitPartition<string> PerClientIp(
        HttpContext context, string policy, int permitLimit, TimeSpan window)
    {
        var address = context.Connection.RemoteIpAddress;
        if (address is { IsIPv4MappedToIPv6: true })
            address = address.MapToIPv4();

        var client = address?.ToString() ?? "unknown";
        var options = new FixedWindowRateLimiterOptions
        {
            PermitLimit = permitLimit,
            Window = window,
            QueueLimit = 0,
            AutoReplenishment = true
        };

        return RateLimitPartition.GetFixedWindowLimiter($"{policy}:{client}", _ => options);
    }
}
