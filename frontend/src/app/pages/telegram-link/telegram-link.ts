import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { TelegramService } from '../../core/telegram.service';

@Component({
  selector: 'app-telegram-link',
  imports: [FormsModule],
  template: `
    <div class="auth-screen">
      <div class="auth-card">
        <div class="brand brand--lg">English<span>Trainer</span></div>
        <h1>Осталось привязать аккаунт</h1>

        <p class="lead">
          Этот Telegram ещё не связан с аккаунтом тренажёра, поэтому показать прогресс нечего.
          Откройте сайт в браузере, войдите в свой аккаунт и получите код привязки в профиле.
        </p>

        <div class="row" style="margin-bottom: 16px">
          <button type="button" class="btn btn--primary" (click)="openSite()">Открыть сайт</button>
          <button type="button" class="btn btn--ghost" [disabled]="busy()" (click)="retry()">
            {{ busy() ? 'Проверяем…' : 'Проверить снова' }}
          </button>
        </div>

        <form class="stack" (ngSubmit)="link()" novalidate>
          <div class="form-alert" role="alert" [hidden]="!error()">{{ error() }}</div>

          <label class="field">
            <span>Код привязки <em class="muted">— если уже получили его на сайте</em></span>
            <input
              type="text"
              name="code"
              autocomplete="off"
              placeholder="вставьте код из профиля"
              [(ngModel)]="code"
            >
          </label>

          <div class="row">
            <button type="submit" class="btn btn--ghost btn--wide" [disabled]="busy()">
              Привязать и войти
            </button>
          </div>
          <p class="hint">
            Если код ещё не получен: откройте сайт, войдите в аккаунт и нажмите
            «Привязать Telegram» в профиле.
          </p>
        </form>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TelegramLinkPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly telegram = inject(TelegramService);

  protected code = '';
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected openSite(): void {
    this.telegram.openExternal(location.origin);
  }

  protected async retry(): Promise<void> {
    if (this.busy()) {
      return;
    }

    this.busy.set(true);
    this.error.set('');

    try {
      await this.auth.signInWithTelegram();
      void this.router.navigateByUrl('/study');
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось войти через Telegram',
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected async link(): Promise<void> {
    if (this.busy()) {
      return;
    }

    const code = this.code.trim();
    this.error.set('');

    if (!code) {
      this.error.set('Вставьте код из профиля на сайте.');
      return;
    }

    this.busy.set(true);

    try {
      await this.auth.linkTelegramFromMiniApp(code);
      void this.router.navigateByUrl('/study');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Не удалось привязать Telegram');
    } finally {
      this.busy.set(false);
    }
  }
}
