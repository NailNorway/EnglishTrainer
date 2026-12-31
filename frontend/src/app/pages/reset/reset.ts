import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'app-reset',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-screen">
      <div class="auth-card">
        <div class="brand brand--lg">English<span>Trainer</span></div>

        @if (done()) {
          <h1>Пароль изменён</h1>
          <p class="lead">Теперь можно войти с новым паролем.</p>
          <div class="row">
            <a class="btn btn--primary btn--wide" routerLink="/login">Войти</a>
          </div>
        } @else {
          <h1>Новый пароль</h1>
          <p class="lead">Придумайте новый пароль для входа. Он должен быть не короче 8 символов.</p>

          <form class="stack" (ngSubmit)="submit()" novalidate>
            <div class="form-alert" role="alert" [hidden]="!message()">{{ message() }}</div>

            <label class="field field--password">
              <span>Новый пароль</span>
              <input
                type="password"
                name="password"
                [(ngModel)]="password"
                required
                minlength="8"
                autocomplete="new-password"
                placeholder="не короче 8 символов"
              >
            </label>

            <label class="field field--password">
              <span>Повторите пароль</span>
              <input
                type="password"
                name="password2"
                [(ngModel)]="password2"
                required
                minlength="8"
                autocomplete="new-password"
                placeholder="ещё раз — чтобы не опечататься"
              >
            </label>

            <div class="row">
              <button type="submit" class="btn btn--primary btn--wide" [disabled]="busy() || !token()">
                {{ busy() ? '…' : 'Сохранить пароль' }}
              </button>
            </div>
            <p class="hint"><a routerLink="/login">Назад ко входу</a></p>
          </form>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly token = signal(this.readToken());
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly message = signal('');
  protected password = '';
  protected password2 = '';

  private readToken(): string {
    const fromQuery = this.route.snapshot.queryParamMap.get('token');

    if (fromQuery) {
      return fromQuery;
    }

    // Старые ссылки: /reset#token=… (фрагмент на сервер не уходит).
    const hash = window.location.hash || '';
    const match = /(?:^|[#&?])token=([^&]+)/.exec(hash);
    return match ? decodeURIComponent(match[1]) : '';
  }

  protected async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }

    const token = this.token();
    this.message.set('');

    if (!token) {
      this.message.set('Ссылка недействительна: в ней нет токена сброса.');
      return;
    }

    if (this.password.length < 8) {
      this.message.set('Пароль должен быть не короче 8 символов.');
      return;
    }

    if (this.password !== this.password2) {
      this.message.set('Пароли не совпадают.');
      return;
    }

    this.busy.set(true);

    try {
      await this.api.post(
        '/api/auth/reset-password',
        { token, newPassword: this.password },
        { anonymous: true },
      );
      this.done.set(true);
    } catch (error) {
      this.message.set(error instanceof Error ? error.message : 'Не удалось изменить пароль.');
    } finally {
      this.busy.set(false);
    }
  }
}
