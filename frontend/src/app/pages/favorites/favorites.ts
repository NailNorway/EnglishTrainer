import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FavoritesService } from '../../core/favorites.service';
import { phaseBadge, plural } from '../../core/format';
import type { FavoriteWord } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../ui/icon';

@Component({
  selector: 'app-favorites',
  imports: [RouterLink, IconComponent],
  templateUrl: './favorites.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FavoritesPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly favorites = inject(FavoritesService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly words = signal<FavoriteWord[]>([]);
  protected readonly learnedCount = computed(
    () => this.words().filter((word) => word.isLearned).length,
  );
  protected readonly dueCount = computed(
    () => this.words().filter((word) => this.isDue(word)).length,
  );

  protected readonly plural = plural;
  protected readonly phaseBadge = phaseBadge;

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const words = await this.api.get<FavoriteWord[]>('/api/favorites');
      this.words.set(words ?? []);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось загрузить избранное',
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected retry(): void {
    void this.load();
  }

  protected isDue(word: FavoriteWord): boolean {
    return Boolean(word.dueAt) && new Date(word.dueAt as string) <= new Date();
  }

  protected async remove(word: FavoriteWord): Promise<void> {
    try {
      await this.favorites.toggle(word.wordId);
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось изменить избранное',
        'error',
      );
    }
  }

  protected train(): void {
    void this.router.navigate(['/study/session'], { queryParams: { mode: 'favorites' } });
  }
}
