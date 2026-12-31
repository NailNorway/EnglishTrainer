import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

/** Избранные слова: набор id нужен сразу нескольким страницам и меню. */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly api = inject(ApiService);
  private readonly idsSignal = signal<ReadonlySet<number>>(new Set());

  readonly ids = this.idsSignal.asReadonly();
  readonly count = computed(() => this.idsSignal().size);

  isFavorite(wordId: number): boolean {
    return this.idsSignal().has(wordId);
  }

  async refresh(): Promise<void> {
    try {
      const ids = await this.api.get<number[]>('/api/favorites/ids');
      this.idsSignal.set(new Set(ids ?? []));
    } catch {
      // Счётчик в меню не то, ради чего стоит показывать ошибку.
    }
  }

  async toggle(wordId: number): Promise<boolean> {
    const next = !this.isFavorite(wordId);
    const result = await this.api.put<{ wordId: number; isFavorite: boolean }>(
      `/api/words/${wordId}/favorite`,
      { isFavorite: next },
    );

    this.set(wordId, result.isFavorite);
    return result.isFavorite;
  }

  set(wordId: number, value: boolean): void {
    const next = new Set(this.idsSignal());

    if (value) {
      next.add(wordId);
    } else {
      next.delete(wordId);
    }

    this.idsSignal.set(next);
  }
}
