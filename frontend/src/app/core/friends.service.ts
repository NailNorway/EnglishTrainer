import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import type { FriendsOverview } from './models';

/** Счётчик входящих заявок для бейджа в меню. */
@Injectable({ providedIn: 'root' })
export class FriendsService {
  private readonly api = inject(ApiService);
  private readonly incomingSignal = signal(0);

  readonly incomingCount = this.incomingSignal.asReadonly();

  setIncoming(count: number): void {
    this.incomingSignal.set(count);
  }

  async refresh(): Promise<void> {
    try {
      const overview = await this.api.get<FriendsOverview>('/api/friends');
      this.incomingSignal.set(overview.incoming?.length ?? 0);
    } catch {
      // Бейдж в меню не то, ради чего стоит показывать ошибку.
    }
  }
}
