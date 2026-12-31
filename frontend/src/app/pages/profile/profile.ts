import { ChangeDetectionStrategy, Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { formatDate, plural } from '../../core/format';
import type {
  Achievement,
  Achievements,
  Profile,
  TelegramLinkCode,
  User,
  VersionInfo,
} from '../../core/models';
import { TelegramService } from '../../core/telegram.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent } from '../../ui/avatar';
import { IconComponent } from '../../ui/icon';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent],
  templateUrl: './profile.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly avatarInput = viewChild<ElementRef<HTMLInputElement>>('avatarFile');

  protected readonly telegram = inject(TelegramService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly profile = signal<Profile | null>(null);
  protected readonly achievements = signal<Achievements | null>(null);
  protected readonly username = signal('');
  protected readonly displayName = signal('');
  protected readonly version = signal('');
  protected readonly saving = signal(false);
  protected readonly telegramBusy = signal(false);
  protected readonly linkCode = signal<TelegramLinkCode | null>(null);

  protected readonly plural = plural;
  protected readonly formatDate = formatDate;

  ngOnInit(): void {
    void this.load();
    void this.loadVersion();
  }

  private async loadVersion(): Promise<void> {
    try {
      const info = await this.api.get<VersionInfo>('/api/version', {
        anonymous: true,
        quiet: true,
      });

      if (info?.version) {
        this.version.set(`v${info.version}`);
      }
    } catch {
      // Без версии кнопка остаётся без номера.
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const [profile, achievements] = await Promise.all([
        this.api.get<Profile>('/api/me'),
        // Чтение достижений проверяет пороги и выдаёт заработанное.
        this.api.get<Achievements>('/api/achievements'),
      ]);

      this.profile.set(profile);
      this.achievements.set(achievements);
      this.username.set(profile.user.username);
      this.displayName.set(profile.user.displayName);
      this.auth.setUser(profile.user);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось загрузить профиль',
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected retry(): void {
    void this.load();
  }

  protected progressPercent(item: Achievement): number {
    return item.target > 0 ? Math.min(100, Math.round((item.progress / item.target) * 100)) : 100;
  }

  protected uploadAvatar(): void {
    this.avatarInput()?.nativeElement.click();
  }

  protected async onAvatarSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.toast.show('Нужен файл изображения.', 'error');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      this.toast.show('Файл больше 2 МиБ — выберите фото поменьше.', 'error');
      return;
    }

    const form = new FormData();
    form.append('file', file);

    try {
      const user = await this.api.upload<User>('/api/me/avatar', form);
      this.auth.setUser(user);
      this.toast.show('Аватар обновлён', 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось загрузить аватар',
        'error',
      );
    }
  }

  protected async removeAvatar(): Promise<void> {
    try {
      const user = await this.api.delete<User>('/api/me/avatar');
      this.auth.setUser(user);
      this.toast.show('Аватар удалён', 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось удалить аватар',
        'error',
      );
    }
  }

  protected async saveProfile(): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);

    try {
      const user = await this.api.put<User>('/api/me/profile', {
        username: this.username().trim(),
        displayName: this.displayName().trim(),
      });
      this.auth.setUser(user);
      this.toast.show('Профиль обновлён', 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось обновить профиль',
        'error',
      );
    } finally {
      this.saving.set(false);
    }
  }

  protected async requestTelegramLink(): Promise<void> {
    if (this.telegramBusy()) {
      return;
    }

    this.telegramBusy.set(true);

    try {
      const link = await this.api.post<TelegramLinkCode>('/api/me/telegram/link');
      this.linkCode.set(link);
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось получить код',
        'error',
      );
    } finally {
      this.telegramBusy.set(false);
    }
  }

  protected async unlinkTelegram(): Promise<void> {
    if (this.telegramBusy()) {
      return;
    }

    this.telegramBusy.set(true);

    try {
      await this.api.delete('/api/me/telegram');
      this.toast.show('Telegram отвязан', 'ok');
      this.linkCode.set(null);
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось отвязать Telegram',
        'error',
      );
    } finally {
      this.telegramBusy.set(false);
    }
  }

  protected logout(): void {
    this.auth.logout();
  }
}
