import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { ApiError, ApiService } from '../../core/api.service';
import { FavoritesService } from '../../core/favorites.service';
import {
  exerciseLabel,
  formatDuration,
  formatNextDue,
  humanInterval,
  kindLabel,
} from '../../core/format';
import type { AnswerResult, StudyCard, StudySession } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { TelegramService } from '../../core/telegram.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../ui/icon';

const LISTENING = 2;
const CONTEXT_CHOICE = 4;
const LISTENING_CONTEXT = 5;
const SPEECH_RATE = 0.9;
const SLOW_SPEECH_RATE = 0.55;

@Component({
  selector: 'app-session',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './session.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly favorites = inject(FavoritesService);
  private readonly speech = inject(SpeechService);
  private readonly telegram = inject(TelegramService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly nextButton = viewChild<ElementRef<HTMLButtonElement>>('nextButton');
  private readonly answerInput = viewChild<ElementRef<HTMLInputElement>>('answerInput');

  protected readonly card = signal<StudyCard | null>(null);
  protected readonly totalItems = signal(0);
  protected readonly result = signal<AnswerResult | null>(null);
  protected readonly busy = signal(false);
  protected readonly alert = signal('');
  protected readonly finished = signal(false);
  protected readonly emptyState = signal(false);
  protected readonly nextDueText = signal('');
  protected readonly stats = signal({ answered: 0, correct: 0, requeued: 0 });
  protected readonly elapsedSeconds = signal(0);

  protected answerValue = '';

  protected readonly kindLabel = kindLabel;
  protected readonly humanInterval = humanInterval;

  private shownAt = 0;
  private startedAt = Date.now();
  private readonly sessionDeckId = signal<number | null>(null);

  private readonly hasChoices = computed(() => (this.card()?.options?.length ?? 0) > 0);

  protected readonly isDictation = computed(() => {
    const card = this.card();
    return (
      card !== null &&
      (card.exercise === LISTENING || card.exercise === LISTENING_CONTEXT) &&
      !this.hasChoices()
    );
  });

  protected readonly speechAvailable = computed(() => {
    const card = this.card();
    return (
      card !== null && this.isDictation() && (Boolean(card.audioUrl) || this.speech.canSpeak)
    );
  });

  private readonly translationPrompt = computed(() => {
    const card = this.card();
    return card !== null && card.promptLanguage === 'ru' && Boolean(card.prompt);
  });

  private readonly useTextPrompt = computed(
    () =>
      this.isDictation() &&
      this.translationPrompt() &&
      (this.speech.listeningMode() === 'translation' || !this.speechAvailable()),
  );

  protected readonly audioPrompt = computed(
    () => this.isDictation() && !this.useTextPrompt() && this.speechAvailable(),
  );

  protected readonly canSwitchPrompt = computed(
    () => this.isDictation() && this.speechAvailable() && this.translationPrompt(),
  );

  protected readonly transcription = computed(() => {
    const card = this.card();
    return card ? [card.ipaUk, card.ipaUs].filter(Boolean).join('   ') : '';
  });

  protected readonly resultTranscription = computed(() => {
    const result = this.result();
    return result ? [result.ipaUk, result.ipaUs].filter(Boolean).join('   ') : '';
  });

  protected readonly questionLabel = computed(() => {
    const card = this.card();

    if (!card) return '';
    if (this.audioPrompt()) return exerciseLabel(card.exercise);
    if (card.exercise === LISTENING_CONTEXT) return 'Вставьте слово в предложение';
    if (this.isDictation()) return 'Напишите по-английски';
    return exerciseLabel(card.exercise);
  });

  protected readonly accuracy = computed(() => {
    const stats = this.stats();
    return stats.answered ? Math.round((stats.correct * 100) / stats.answered) : 0;
  });

  protected readonly durationText = computed(() => formatDuration(this.elapsedSeconds()));

  protected readonly feedback = computed(() => {
    const accuracy = this.accuracy();

    if (accuracy >= 80) {
      return 'Хороший результат: большая часть слов вспомнилась сразу.';
    }

    if (accuracy >= 50) {
      return 'Больше половины ответов верные. Следующие повторения помогут закрепить остальное.';
    }

    return 'Ошибки — нормальная часть тренировки. Слова вернутся позже и постепенно запомнятся.';
  });

  private readonly keyListener = (event: KeyboardEvent) => this.onKeydown(event);

  constructor() {
    // Первое произношение вопроса — сразу при показе карточки (если нет записи).
    effect(() => {
      const card = this.card();
      const audio = this.audioPrompt();

      if (card && audio && !card.audioUrl && !this.result()) {
        this.speech.speak(card.spokenText, SPEECH_RATE);
      }
    });

    this.destroyRef.onDestroy(() => this.cleanupSessionUi());
  }

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        void this.load(params);
      });
  }

  private async load(params: ParamMap): Promise<void> {
    this.cleanupSessionUi();
    this.finished.set(false);
    this.emptyState.set(false);
    this.result.set(null);
    this.card.set(null);
    this.alert.set('');
    this.answerValue = '';
    this.stats.set({ answered: 0, correct: 0, requeued: 0 });

    const mode = params.get('mode');
    const deckId = params.get('deckId') ? Number(params.get('deckId')) : null;
    this.sessionDeckId.set(deckId);

    let session: StudySession | null;

    try {
      if (mode === 'favorites') {
        session = await this.api.post<StudySession>('/api/study/favorites');
      } else if (mode === 'active') {
        session = await this.api.get<StudySession | null>('/api/study/session/active');
      } else {
        const query = new URLSearchParams();

        if (deckId) query.set('deckId', String(deckId));
        if (params.get('cram') === 'true') query.set('cram', 'true');
        if (params.get('onlyDue') === 'true') query.set('onlyDue', 'true');

        const suffix = query.toString();
        session = await this.api.get<StudySession>(
          `/api/study/session${suffix ? `?${suffix}` : ''}`,
        );
      }
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось начать тренировку',
        'error',
      );
      void this.router.navigate(['/study']);
      return;
    }

    if (!session) {
      void this.router.navigate(['/study']);
      return;
    }

    // Пустая очередь — не «сессия закончена»: человек ничего не прошёл.
    if (session.totalItems === 0 || !session.currentCard) {
      this.emptyState.set(true);
      this.nextDueText.set(
        session.nextDueAtUtc ? formatNextDue(session.nextDueAtUtc) : '',
      );
      return;
    }

    this.startedAt = Date.now();
    this.shownAt = Date.now();
    this.totalItems.set(session.totalItems);
    this.card.set(session.currentCard);

    document.body.classList.add('session-active');
    document.addEventListener('keydown', this.keyListener);
    this.telegram.showBackButton(() => void this.exit());

    // Фокус в поле ответа или на первом варианте — как только разметка появилась.
    setTimeout(() => this.focusFirstAction(), 0);
  }

  private focusFirstAction(): void {
    const input = this.answerInput()?.nativeElement;

    if (input) {
      input.focus({ preventScroll: true });
      return;
    }

    document.querySelector<HTMLElement>('.content .choice')?.focus({ preventScroll: true });
  }

  private onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const target = event.target instanceof Element ? event.target : null;

    if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }

    if (this.result()) {
      if (event.key === 'Enter' || event.key === ' ') {
        // На сфокусированной кнопке Enter/Space должны нажать именно её.
        if (target?.closest('button, a, summary, [role="button"]')) {
          return;
        }

        event.preventDefault();
        this.proceed();
      }

      return;
    }

    if (/^[1-9]$/.test(event.key)) {
      const card = this.card();
      const option = card?.options?.[Number(event.key) - 1];

      if (option !== undefined) {
        event.preventDefault();
        void this.answer(option);
      }
    }
  }

  protected answerText(): void {
    if (!this.answerValue.trim()) {
      this.toast.show('Введите ответ или нажмите «Не знаю».');
      return;
    }

    void this.answer(this.answerValue);
  }

  protected dontKnow(): void {
    void this.answer(null, true);
  }

  /** Отправляет ответ. `dontKnow` — «не знаю»: ответа нет, оценка «забыл». */
  protected async answer(value: string | null, dontKnow = false): Promise<void> {
    if (this.busy() || this.result()) {
      return;
    }

    const card = this.card();

    if (!card) {
      return;
    }

    if (!dontKnow && !value?.trim()) {
      this.toast.show('Введите ответ или нажмите «Не знаю».');
      return;
    }

    this.busy.set(true);
    this.alert.set('');

    try {
      const result = await this.api.post<AnswerResult>('/api/study/review', {
        itemId: card.itemId,
        answer: dontKnow ? null : value,
        rating: dontKnow ? 1 : null,
        elapsedMs: Date.now() - this.shownAt,
      });

      // Возврат карточки в конец сессии удлиняет её.
      if (result.requeued) {
        this.totalItems.update((value) => value + 1);
      }

      this.stats.update((stats) => ({
        answered: stats.answered + 1,
        correct: stats.correct + (result.isCorrect ? 1 : 0),
        requeued: stats.requeued + (result.requeued ? 1 : 0),
      }));

      this.result.set(result);
      this.busy.set(false);
      setTimeout(() => this.nextButton()?.nativeElement.focus(), 0);
    } catch (error) {
      // 409 — карточка уже отвечена или сессия устарела: продолжать нельзя.
      if (error instanceof ApiError && error.status === 409) {
        this.toast.show(error.message, 'error');
        await this.exit();
        return;
      }

      this.busy.set(false);
      this.alert.set(
        error instanceof Error ? error.message : 'Не удалось проверить ответ',
      );
    }
  }

  protected proceed(): void {
    const result = this.result();

    if (result?.nextCard) {
      this.card.set(result.nextCard);
      this.result.set(null);
      this.answerValue = '';
      this.alert.set('');
      this.shownAt = Date.now();
      setTimeout(() => this.focusFirstAction(), 0);
      return;
    }

    this.finish();
  }

  private finish(): void {
    this.cleanupSessionUi();
    this.elapsedSeconds.set(
      Math.max(1, Math.round((Date.now() - this.startedAt) / 1000)),
    );
    this.finished.set(true);
    window.scrollTo({ top: 0, left: 0 });
    setTimeout(() => document.getElementById('finish-title')?.focus({ preventScroll: true }), 0);
  }

  protected async exit(): Promise<void> {
    try {
      await this.api.delete('/api/study/session');
    } catch {
      // Прерывание — не то действие, ради которого стоит показывать ошибку.
    }

    this.cleanupSessionUi();
    void this.router.navigate(['/study']);
  }

  protected goToStudy(): void {
    void this.router.navigate(['/study']);
  }

  protected startCram(): void {
    const queryParams: Record<string, string> = { cram: 'true' };
    const deckId = this.sessionDeckId();

    if (deckId) {
      queryParams['deckId'] = String(deckId);
    }

    void this.router.navigate(['/study/session'], { queryParams });
  }

  protected switchPromptMode(): void {
    const next = this.audioPrompt() ? 'translation' : 'audio';
    this.speech.setListeningMode(next);
    this.toast.show(
      next === 'translation' ? 'Показываем перевод текстом' : 'Вопрос снова озвучивается',
      'ok',
    );
  }

  protected speakQuestion(rate: number): void {
    this.speech.speak(this.card()?.spokenText, rate);
  }

  protected speakResult(): void {
    const result = this.result();

    if (result) {
      this.speech.speak(result.correctAnswer, SPEECH_RATE);
    }
  }

  protected isFavorite(wordId: number): boolean {
    return this.favorites.isFavorite(wordId);
  }

  protected async toggleFavorite(wordId: number): Promise<void> {
    try {
      await this.favorites.toggle(wordId);
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось изменить избранное',
        'error',
      );
    }
  }

  private cleanupSessionUi(): void {
    document.removeEventListener('keydown', this.keyListener);
    document.body.classList.remove('session-active');
    this.telegram.hideBackButton();
    this.speech.stop();
  }
}
