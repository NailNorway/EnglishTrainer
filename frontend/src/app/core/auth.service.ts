import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { TelegramService } from './telegram.service';
import { ToastService } from './toast.service';
import type { AuthResponse, RegisterRequest, User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly telegram = inject(TelegramService);

  private readonly userSignal = signal<User | null>(null);
  private readonly tokenSignal = signal<string | null>(this.api.getToken());

  readonly user = this.userSignal.asReadonly();
  readonly token = this.tokenSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenSignal()));

  constructor() {
    this.api.unauthorized$.subscribe(() => {
      this.clearSession();
      this.toast.show('Сеанс истёк — войдите заново.', 'error');
      void this.router.navigate(['/login']);
    });
  }

  async login(login: string, password: string): Promise<void> {
    const response = await this.api.post<AuthResponse>(
      '/api/auth/login',
      { login, password },
      { anonymous: true },
    );
    this.applyAuth(response);
  }

  async register(email: string, password: string, username?: string): Promise<void> {
    const body: RegisterRequest = {
      email,
      password,
      displayName: email.split('@')[0] ?? email,
      timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    if (username) {
      body.username = username;
    }

    const response = await this.api.post<AuthResponse>('/api/auth/register', body, {
      anonymous: true,
    });
    this.applyAuth(response);
  }

  /** Подтягивает профиль по токену (например, после перезагрузки страницы). */
  async loadUser(): Promise<User> {
    // /api/me отдаёт ProfileDto: { user, settings, прогресс… }.
    const profile = await this.api.get<{ user: User }>('/api/me');
    const user = profile.user;
    this.userSignal.set(user);
    return user;
  }

  /** Вход внутри Telegram по подписи initData. */
  async signInWithTelegram(): Promise<void> {
    const response = await this.api.post<AuthResponse>(
      '/api/auth/telegram',
      { initData: this.telegram.initData() },
      { anonymous: true },
    );
    this.applyAuth(response);
  }

  logout(): void {
    this.clearSession();
    void this.router.navigate(['/']);
  }

  /** Обновляет пользователя в оболочке после правок профиля/аватара. */
  setUser(user: User): void {
    this.userSignal.set(user);
  }

  /** Привязка Telegram из мини-аппа по коду из профиля на сайте. */
  async linkTelegramFromMiniApp(code: string): Promise<void> {
    const response = await this.api.post<AuthResponse>(
      '/api/auth/telegram/link',
      { initData: this.telegram.initData(), code },
      { anonymous: true },
    );
    this.applyAuth(response);
  }

  clearSession(): void {
    this.api.setToken(null);
    this.tokenSignal.set(null);
    this.userSignal.set(null);
  }

  private applyAuth(response: AuthResponse): void {
    this.api.setToken(response.accessToken);
    this.tokenSignal.set(response.accessToken);
    this.userSignal.set(response.user);
  }
}
