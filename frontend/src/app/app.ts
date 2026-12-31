import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { ApiError, ApiService } from './core/api.service';
import { AuthService } from './core/auth.service';
import { LoaderService } from './core/loader.service';
import { TelegramService } from './core/telegram.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly toast = inject(ToastService);
  protected readonly loader = inject(LoaderService);

  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly telegram = inject(TelegramService);

  constructor() {
    const active = this.telegram.init();

    // Внутри Telegram пароля нет: если токена ещё нет, входим по подписи initData.
    if (active && !this.api.getToken()) {
      void this.auth
        .signInWithTelegram()
        .then(() => this.router.navigateByUrl('/study'))
        .catch((error: unknown) => {
          // 403 — Telegram ещё не привязан к аккаунту: показываем экран привязки.
          if (error instanceof ApiError && error.status === 403) {
            void this.router.navigate(['/telegram']);
            return;
          }

          this.toast.show(
            error instanceof Error ? error.message : 'Не удалось войти через Telegram',
            'error',
          );
        });
    }
  }
}
