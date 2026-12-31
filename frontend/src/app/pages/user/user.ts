import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { formatDate, plural } from '../../core/format';
import type { PublicProfile } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent } from '../../ui/avatar';
import { IconComponent } from '../../ui/icon';

@Component({
  selector: 'app-user',
  imports: [RouterLink, IconComponent, AvatarComponent],
  templateUrl: './user.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly profile = signal<PublicProfile | null>(null);

  protected readonly plural = plural;
  protected readonly formatDate = formatDate;

  private username = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.username = (params.get('username') ?? '').trim();
      void this.load();
    });
  }

  private async load(): Promise<void> {
    if (!this.username) {
      this.error.set('Не указан ник игрока.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.error.set('');

    try {
      const profile = await this.api.get<PublicProfile>(
        `/api/users/${encodeURIComponent(this.username)}/profile`,
      );
      this.profile.set(profile);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Профиль недоступен');
    } finally {
      this.loading.set(false);
    }
  }

  protected isMe(): boolean {
    return this.profile()?.friendsSince === null;
  }

  protected async removeFriend(): Promise<void> {
    const profile = this.profile();

    if (!profile || !window.confirm(`Убрать @${profile.username} из друзей?`)) {
      return;
    }

    try {
      await this.api.delete(`/api/friends/${encodeURIComponent(profile.username)}`);
      this.toast.show('Готово');
      void this.router.navigate(['/friends']);
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось убрать из друзей',
        'error',
      );
    }
  }
}
