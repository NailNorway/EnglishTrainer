import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { humanInterval, levelName, plural } from '../../core/format';
import type { WordDetail, WordProgress } from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { IconComponent } from '../../ui/icon';

interface ScopeMeta {
  title: string;
  description: string;
  showDue: boolean;
  start: boolean;
}

const SCOPES: Record<string, ScopeMeta> = {
  'in-progress': {
    title: 'В работе',
    description: 'Слова, которые уже начаты, но ещё не перешли в выученные.',
    showDue: true,
    start: false,
  },
  due: {
    title: 'Пора повторить',
    description: 'Слова, срок повторения которых уже наступил.',
    showDue: true,
    start: true,
  },
  learned: {
    title: 'Выучено',
    description: 'Слова с интервалом повторения больше месяца.',
    showDue: false,
    start: false,
  },
};

@Component({
  selector: 'app-words',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './words.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WordsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly speech = inject(SpeechService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('wordDialog');

  protected readonly scope = signal('in-progress');
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly items = signal<WordProgress[]>([]);

  protected readonly query = signal('');
  protected readonly pos = signal('');
  protected readonly level = signal('');
  protected readonly sort = signal('due');

  protected readonly selectedWord = signal<WordDetail | null>(null);
  protected readonly dialogLoading = signal(false);
  protected readonly dialogError = signal('');
  protected readonly dialogPhase = signal<number | null>(null);
  protected readonly dialogDueLabel = signal('');

  protected readonly plural = plural;
  protected readonly levelName = levelName;
  protected readonly canSpeak = this.speech.canSpeak;

  protected readonly meta = computed(() => SCOPES[this.scope()] ?? SCOPES['in-progress']);

  protected readonly visible = computed(() => this.filterAndSort(this.items()));

  private readonly filtersActive = computed(() =>
    Boolean(this.query().trim() || this.pos() || this.level()),
  );

  protected readonly countLabel = computed(
    () =>
      `Показано ${this.visible().length} из ${this.items().length} слов` +
      (this.filtersActive() ? ' · фильтры включены' : ''),
  );

  protected readonly emptyInfo = computed(() => {
    switch (this.scope()) {
      case 'due':
        return {
          iconName: 'check',
          title: 'Сейчас повторять нечего',
          text: 'Все начатые слова ждут своего срока. Можно выбрать другую колоду и начать новые слова — они тоже попадут в расписание.',
          actionText: 'Выбрать колоду',
        };
      case 'learned':
        return {
          iconName: 'book',
          title: 'Выученных слов пока нет',
          text: 'Слово становится выученным, когда интервал повторения достигает месяца. Продолжайте тренировки — и здесь появится ваш прогресс.',
          actionText: 'К тренировке',
        };
      default:
        return {
          iconName: 'book',
          title: 'В работе пока нет слов',
          text: 'Начните короткую тренировку — слова, которые вы уже увидели, появятся здесь вместе со сроком следующего повторения.',
          actionText: 'Начать тренировку',
        };
    }
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = params.get('scope') ?? 'in-progress';
      this.scope.set(SCOPES[next] ? next : 'in-progress');
      this.closeDialog();
      void this.load();
    });
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const items = await this.api.get<WordProgress[]>(
        `/api/stats/words?scope=${encodeURIComponent(this.scope())}`,
      );
      this.items.set(items ?? []);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'Не удалось загрузить слова',
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected retry(): void {
    void this.load();
  }

  private filterAndSort(items: WordProgress[]): WordProgress[] {
    const query = this.query().trim().toLowerCase().replaceAll('ё', 'е');
    const pos = this.pos();
    const level = this.level() ? Number(this.level()) : null;
    const sort = this.sort();

    return items
      .filter((item) => {
        const word = item.word;

        if (pos && word.partOfSpeech !== pos) return false;
        if (level !== null && Number(word.level) !== level) return false;
        if (!query) return true;

        const haystack = [
          word.lemma,
          ...(word.translations ?? []).map((translation) => translation.text),
        ]
          .join(' ')
          .toLowerCase()
          .replaceAll('ё', 'е');

        return haystack.includes(query);
      })
      .sort((left, right) => {
        if (sort === 'alpha') {
          return left.word.lemma.localeCompare(right.word.lemma, 'en');
        }

        if (sort === 'progress') {
          return Number(right.intervalDays ?? 0) - Number(left.intervalDays ?? 0);
        }

        const leftDue = left.dueAtUtc ? Date.parse(left.dueAtUtc) : 0;
        const rightDue = right.dueAtUtc ? Date.parse(right.dueAtUtc) : 0;
        return leftDue - rightDue;
      });
  }

  protected resetFilters(): void {
    this.query.set('');
    this.pos.set('');
    this.level.set('');
    this.sort.set('due');
  }

  protected translationOf(item: WordProgress): string {
    return (
      item.word.translations
        ?.map((entry) => entry.text)
        .filter(Boolean)
        .join(', ') ?? ''
    );
  }

  protected startDue(): void {
    void this.router.navigate(['/study/session'], { queryParams: { onlyDue: 'true' } });
  }

  protected goStudy(): void {
    void this.router.navigate(['/study']);
  }

  protected onSpeak(event: Event, text: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.speech.speak(text);
  }

  protected speak(text: string): void {
    this.speech.speak(text);
  }

  protected onRowKeydown(event: KeyboardEvent, item: WordProgress): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      void this.openWord(item);
    }
  }

  protected async openWord(item: WordProgress): Promise<void> {
    const dialog = this.dialog()?.nativeElement;

    if (!dialog) {
      return;
    }

    this.selectedWord.set(null);
    this.dialogError.set('');
    this.dialogLoading.set(true);
    this.dialogPhase.set(item.phase);
    this.dialogDueLabel.set(this.meta().showDue ? this.dueLabel(item.dueAtUtc) : '');

    if (!dialog.open) {
      dialog.showModal();
    }

    try {
      const word = await this.api.get<WordDetail>(`/api/words/${item.word.id}`);
      this.selectedWord.set(word);
    } catch (error) {
      this.dialogError.set(
        error instanceof Error ? error.message : 'Не удалось загрузить слово',
      );
    } finally {
      this.dialogLoading.set(false);
    }
  }

  protected closeDialog(): void {
    const dialog = this.dialog()?.nativeElement;

    if (dialog?.open) {
      dialog.close();
    }

    this.selectedWord.set(null);
    this.dialogError.set('');
    this.dialogLoading.set(false);
  }

  protected onDialogBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog()?.nativeElement) {
      this.closeDialog();
    }
  }

  protected transcription(word: WordDetail): string {
    return [word.ipaUk, word.ipaUs].filter(Boolean).join(' · ');
  }

  private dueLabel(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const due = new Date(value);
    const days = (due.getTime() - Date.now()) / 86_400_000;

    if (days <= 0) {
      return 'пора повторить';
    }

    return humanInterval(days);
  }
}
