import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { FavoritesService } from '../core/favorites.service';
import { FriendsService } from '../core/friends.service';
import type { VersionInfo } from '../core/models';
import { TelegramService } from '../core/telegram.service';
import { ThemeService } from '../core/theme.service';
import { AvatarComponent } from '../ui/avatar';
import { IconComponent } from '../ui/icon';

interface NavItem {
  path: string;
  title: string;
  icon: string;
  badge?: 'favorites' | 'friends';
}

/** Оболочка приложения: боковое меню, шапка и контейнер страницы. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, IconComponent, AvatarComponent],
  templateUrl: './shell.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly favorites = inject(FavoritesService);
  private readonly friendsService = inject(FriendsService);

  protected readonly theme = inject(ThemeService);
  protected readonly telegram = inject(TelegramService);

  protected readonly user = this.auth.user;
  protected readonly favoritesCount = this.favorites.count;
  protected readonly friendsCount = this.friendsService.incomingCount;
  protected readonly version = signal('');

  protected readonly navItems: readonly NavItem[] = [
    { path: '/study', title: 'Тренировка', icon: 'book' },
    { path: '/favorites', title: 'Избранное', icon: 'star', badge: 'favorites' },
    { path: '/friends', title: 'Друзья', icon: 'users', badge: 'friends' },
    { path: '/settings', title: 'Настройки', icon: 'settings' },
    { path: '/profile', title: 'Профиль', icon: 'user' },
  ];

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Какой пункт меню подсвечивать: /words относится к «Тренировке», /progress — к «Профилю». */
  protected readonly activeSection = computed(() => {
    const path = this.url().split('?')[0] ?? '';

    if (path.startsWith('/study') || path.startsWith('/words')) return 'study';
    if (path.startsWith('/favorites')) return 'favorites';
    if (path.startsWith('/friends') || path.startsWith('/user')) return 'friends';
    if (path.startsWith('/settings')) return 'settings';
    if (path.startsWith('/profile') || path.startsWith('/progress') || path.startsWith('/updates')) {
      return 'profile';
    }

    return 'study';
  });

  protected readonly pageTitle = computed(() => {
    const path = this.url().split('?')[0] ?? '';

    if (path.startsWith('/user')) return 'Профиль игрока';
    if (path.startsWith('/words')) return 'Слова';
    if (path.startsWith('/progress')) return 'Удержание';
    if (path.startsWith('/updates')) return 'Что нового';
    if (path.startsWith('/study')) return 'Тренировка';
    if (path.startsWith('/favorites')) return 'Избранное';
    if (path.startsWith('/friends')) return 'Друзья';
    if (path.startsWith('/settings')) return 'Настройки';
    if (path.startsWith('/profile')) return 'Профиль';
    return 'Тренировка';
  });

  protected readonly themeIcon = computed(() =>
    this.theme.resolved() === 'dark' ? 'sun' : 'moon',
  );
  protected readonly themeLabel = computed(() =>
    this.theme.resolved() === 'dark' ? 'Светлая тема' : 'Тёмная тема',
  );
  ngOnInit(): void {
    if (!this.auth.user()) {
      void this.auth.loadUser().catch(() => {
        // 401 обработает AuthService и уведёт на форму входа.
      });
    }

    void this.favorites.refresh();
    void this.friendsService.refresh();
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
      // Версии нет — ссылки остаются, номера просто не будет.
    }
  }

  protected toggleTheme(): void {
    this.theme.toggle();
  }

  protected logout(): void {
    this.auth.logout();
  }
}
