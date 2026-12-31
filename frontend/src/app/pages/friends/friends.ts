import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FriendsService } from '../../core/friends.service';
import { plural } from '../../core/format';
import type {
  Friend,
  FriendRequest,
  FriendsOverview,
  Leaderboard,
  UserSearchResult,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent } from '../../ui/avatar';
import { IconComponent } from '../../ui/icon';

// Значения FriendRelation на сервере.
const RELATION = { NONE: 0, OUTGOING: 1, INCOMING: 2, FRIENDS: 3 };

@Component({
  selector: 'app-friends',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent],
  templateUrl: './friends.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly friendsService = inject(FriendsService);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly overview = signal<FriendsOverview>({
    friends: [],
    incoming: [],
    outgoing: [],
  });
  protected readonly leaderboard = signal<Leaderboard | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly searchResults = signal<UserSearchResult[]>([]);
  protected readonly searchMessage = signal('');
  protected readonly searching = signal(false);

  protected readonly plural = plural;
  protected readonly RELATION = RELATION;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const [overview, leaderboard] = await Promise.all([
        this.api.get<FriendsOverview>('/api/friends'),
        this.api.get<Leaderboard>('/api/friends/leaderboard'),
      ]);

      this.overview.set({
        friends: overview.friends ?? [],
        incoming: overview.incoming ?? [],
        outgoing: overview.outgoing ?? [],
      });
      this.leaderboard.set(leaderboard);
      this.friendsService.setIncoming(overview.incoming?.length ?? 0);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Не удалось загрузить друзей');
      return;
    } finally {
      this.loading.set(false);
    }

    if (this.searchQuery().trim()) {
      void this.runSearch();
    }
  }

  protected retry(): void {
    void this.load();
  }

  protected submitSearch(): void {
    const query = this.searchQuery().trim();
    this.searchQuery.set(query);
    void this.runSearch();
  }

  private async runSearch(): Promise<void> {
    const query = this.searchQuery().trim();
    this.searchMessage.set('');
    this.searchResults.set([]);

    if (query.length < 2) {
      this.searchMessage.set('Введите хотя бы два символа ника.');
      return;
    }

    this.searching.set(true);

    try {
      const results = await this.api.get<UserSearchResult[]>(
        `/api/users/search?query=${encodeURIComponent(query)}`,
      );
      this.searchResults.set(results ?? []);

      if (!results || results.length === 0) {
        this.searchMessage.set(
          'Никого не нашли. Ник чувствителен к написанию, но не к регистру.',
        );
      }
    } catch (error) {
      this.searchMessage.set(
        error instanceof Error ? error.message : 'Не удалось выполнить поиск',
      );
    } finally {
      this.searching.set(false);
    }
  }

  private async act(action: () => Promise<void>, successMessage?: string): Promise<void> {
    try {
      await action();

      if (successMessage) {
        this.toast.show(successMessage, 'ok');
      }

      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось выполнить действие',
        'error',
      );
    }
  }

  protected add(username: string): void {
    void this.act(
      () => this.api.post('/api/friends', { username }),
      `Заявка отправлена: @${username}`,
    );
  }

  protected accept(username: string): void {
    void this.act(
      () => this.api.post(`/api/friends/${encodeURIComponent(username)}/accept`),
      'Заявка принята',
    );
  }

  protected decline(username: string): void {
    void this.act(
      () => this.api.post(`/api/friends/${encodeURIComponent(username)}/decline`),
      'Заявка отклонена',
    );
  }

  protected remove(username: string, message: string): void {
    if (!window.confirm(message)) {
      return;
    }

    void this.act(() => this.api.delete(`/api/friends/${encodeURIComponent(username)}`), 'Готово');
  }

  protected friendRequestText(request: FriendRequest): string {
    return `@${request.username} · заявка отправлена`;
  }

  protected friendSince(friend: Friend): string {
    return `друзья с ${new Date(friend.friendsSince).toLocaleDateString('ru-RU')}`;
  }
}
