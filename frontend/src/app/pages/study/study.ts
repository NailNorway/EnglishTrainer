import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { plural, reviewedTodayLabel } from '../../core/format';
import type { Deck, StatsSummary, StudySession } from '../../core/models';
import { TelegramService } from '../../core/telegram.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../ui/icon';

@Component({
  selector: 'app-study',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './study.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudyPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly telegram = inject(TelegramService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly decks = signal<Deck[]>([]);
  protected readonly summary = signal<StatsSummary | null>(null);
  protected readonly active = signal<StudySession | null>(null);
  protected readonly creating = signal(false);
  protected readonly createError = signal('');

  protected newDeckTitle = '';
  protected newDeckDescription = '';

  protected readonly plural = plural;
  protected readonly reviewedTodayLabel = reviewedTodayLabel;

  protected readonly firstDeck = computed(
    () =>
      this.decks().find((deck) => deck.slug === 'starter-words') ??
      this.decks().find((deck) => !deck.isOwned) ??
      null,
  );

  protected readonly isFirstRun = computed(() => {
    const summary = this.summary();

    if (!summary) {
      return false;
    }

    const hasActivity =
      summary.cardsInProgress > 0 ||
      summary.learnedCards > 0 ||
      summary.reviewedToday > 0 ||
      summary.currentStreak > 0;

    return !hasActivity && !this.active()?.currentCard;
  });

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const [decks, summary, active] = await Promise.all([
        this.api.get<Deck[]>('/api/decks'),
        this.api.get<StatsSummary>('/api/stats/summary'),
        // Активная сессия — отдельным эндпоинтом: обычный GET создал бы новую
        // и израсходовал дневной лимит новых слов, даже если человек не начал.
        this.api.get<StudySession | null>('/api/study/session/active'),
      ]);

      this.decks.set(decks ?? []);
      this.summary.set(summary);
      this.active.set(active ?? null);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось загрузить колоды',
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected retry(): void {
    void this.load();
  }

  protected startSession(deckId?: number, cram = false, onlyDue = false): void {
    const queryParams: Record<string, string> = {};

    if (deckId) queryParams['deckId'] = String(deckId);
    if (cram) queryParams['cram'] = 'true';
    if (onlyDue) queryParams['onlyDue'] = 'true';

    void this.router.navigate(['/study/session'], { queryParams });
  }

  protected resume(): void {
    void this.router.navigate(['/study/session'], { queryParams: { mode: 'active' } });
  }

  protected scrollToDecks(): void {
    document.getElementById('decks-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected openGrammar(event: Event): void {
    if (this.telegram.isActive) {
      event.preventDefault();
      this.telegram.openExternal(`${location.origin}/grammar`);
    }
  }

  protected percent(deck: Deck): number {
    return deck.totalWords ? Math.round((deck.startedWords * 100) / deck.totalWords) : 0;
  }

  protected async createDeck(): Promise<void> {
    if (this.creating()) {
      return;
    }

    const title = this.newDeckTitle.trim();
    const description = this.newDeckDescription.trim();
    this.createError.set('');

    if (!title) {
      this.createError.set('У колоды должно быть название.');
      return;
    }

    this.creating.set(true);

    try {
      await this.api.post('/api/decks', { title, description });
      this.toast.show('Колода создана — добавьте в неё слова', 'ok');
      this.newDeckTitle = '';
      this.newDeckDescription = '';
      await this.load();
    } catch (error) {
      this.createError.set(
        error instanceof Error ? error.message : 'Не удалось создать колоду',
      );
    } finally {
      this.creating.set(false);
    }
  }

  protected async deleteDeck(deck: Deck): Promise<void> {
    const confirmed = window.confirm(
      `Удалить колоду «${deck.title}»?\n\n` +
        'Колода и её список слов будут удалены без возможности отменить это здесь. ' +
        'Сами слова останутся в общем словаре, а прогресс изучения сохранится.',
    );

    if (!confirmed) {
      return;
    }

    try {
      await this.api.delete(`/api/decks/${encodeURIComponent(deck.slug)}`);
      this.toast.show('Колода удалена', 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось удалить колоду',
        'error',
      );
    }
  }
}
