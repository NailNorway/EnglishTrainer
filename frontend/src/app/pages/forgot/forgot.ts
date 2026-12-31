import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'app-forgot',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-screen">
      <div class="auth-card">
        <div class="brand brand--lg">English<span>Trainer</span></div>
        <h1>Восстановление пароля</h1>
        <p class="lead">
          Укажите email или ник, который использовали при регистрации, —
          на него придёт ссылка для сброса пароля.
        </p>

        <form class="stack" (ngSubmit)="submit()" novalidate>
          <div class="form-alert" [class.form-alert--ok]="done()" role="alert" [hidden]="!message()">
            {{ message() }}
          </div>

          <label class="field">
            <span>Email или ник</span>
            <input
              type="text"
              name="login"
              [(ngModel)]="login"
              required
              autocomplete="username"
              placeholder="you@example.com или ваш ник"
            >
          </label>

          <div class="row">
            <button type="submit" class="btn btn--primary btn--wide" [disabled]="busy()">
              {{ busy() ? '…' : 'Отправить ссылку' }}
            </button>
          </div>
          <p class="hint"><a routerLink="/login">Назад ко входу</a></p>
        </form>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPage {
  private readonly api = inject(ApiService);

  protected login = '';
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly message = signal('');
  private delivery: 'email' | 'log' | null = null;

  constructor() {
    this.api
      .get<{ delivery: string }>('/api/auth/password-reset-method', { anonymous: true, quiet: true })
      .then((result) => {
        this.delivery = result.delivery === 'email' ? 'email' : 'log';
      })
      .catch(() => {
        // Способ доставки не критичен для формы — покажем общий текст.
      });
  }

  protected async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }

    const login = this.login.trim().replace(/^@+/, '');
    this.done.set(false);
    this.message.set('');

    if (!login) {
      this.message.set('Укажите email или ник.');
      return;
    }

    this.busy.set(true);

    try {
      await this.api.post('/api/auth/forgot-password', { login }, { anonymous: true });
      this.done.set(true);
      this.message.set(
        this.delivery === 'log'
          ? 'Почта на сервере не настроена: ссылка записана в журнал сервера. Попросите администратора прислать её.'
          : 'Если такой аккаунт существует, на почту отправлена ссылка для сброса пароля.',
      );
    } catch (error) {
      this.message.set(error instanceof Error ? error.message : 'Не удалось отправить запрос.');
    } finally {
      this.busy.set(false);
    }
  }
}
