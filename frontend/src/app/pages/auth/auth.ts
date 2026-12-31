import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { IconComponent } from '../../ui/icon';

@Component({
  selector: 'app-auth',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './auth.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly isRegister = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly showPassword = signal(false);
  protected readonly showPassword2 = signal(false);

  protected email = '';
  protected password = '';
  protected password2 = '';
  protected username = '';

  constructor() {
    if (this.route.snapshot.queryParamMap.get('mode') === 'register') {
      this.isRegister.set(true);
    }
  }

  protected toggleMode(): void {
    this.isRegister.update((value) => !value);
    this.error.set('');
    this.password = '';
    this.password2 = '';
    this.username = '';
    this.showPassword.set(false);
    this.showPassword2.set(false);
  }

  protected async submit(): Promise<void> {
    if (this.busy()) {
      return;
    }

    const register = this.isRegister();
    // Ник часто копируют из профиля как @ivan — сервер ждёт без собачки.
    const identifier = this.email.trim().replace(/^@+/, '');
    const password = this.password;
    const username = register ? this.username.trim().replace(/^@+/, '') : '';

    this.error.set('');

    if (!identifier) {
      this.error.set(register ? 'Укажите email.' : 'Укажите email или ник.');
      return;
    }

    if (password.length < 8) {
      this.error.set('Пароль должен быть не короче 8 символов.');
      return;
    }

    if (register && password !== this.password2) {
      this.error.set('Пароли не совпадают.');
      return;
    }

    this.busy.set(true);

    try {
      if (register) {
        await this.auth.register(identifier, password, username || undefined);
      } else {
        await this.auth.login(identifier, password);
      }

      await this.router.navigateByUrl('/study');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось выполнить действие.';
      this.error.set(message);

      // При неверном пароле очищаем только его: email/ник обычно не переписывают.
      if (!register && error instanceof ApiError && error.status === 401) {
        this.password = '';
        this.showPassword.set(false);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
