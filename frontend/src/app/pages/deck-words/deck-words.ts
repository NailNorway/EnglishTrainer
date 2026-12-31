import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FavoritesService } from '../../core/favorites.service';
import { levelName } from '../../core/format';
import type {
  Deck,
  Word,
  WordImportIssue,
  WordImportResult,
  WordImportRow,
  WordSearchResult,
} from '../../core/models';
import { SpeechService } from '../../core/speech.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../ui/icon';

export interface ParsedWordImport {
  rows: WordImportRow[];
  issues: WordImportIssue[];
}

/**
 * Разбор вставленного списка слов до отправки — перенос parseWordImport из
 * старого study.js. Чистая функция; сервер всё равно повторно проверяет строки.
 */
export function parseWordImport(text: string): ParsedWordImport {
  const rows: WordImportRow[] = [];
  const issues: WordImportIssue[] = [];
  const posAliases: Record<string, string> = {
    noun: 'noun', 'существительное': 'noun', 'сущ': 'noun', 'сущ.': 'noun',
    verb: 'verb', 'глагол': 'verb', 'гл': 'verb', 'гл.': 'verb',
    adjective: 'adjective', 'прилагательное': 'adjective', 'прил': 'adjective', 'прил.': 'adjective',
    adverb: 'adverb', 'наречие': 'adverb', 'нареч': 'adverb', 'нареч.': 'adverb',
    phrase: 'phrase', 'фраза': 'phrase', 'выражение': 'phrase',
  };
  let headerChecked = false;

  String(text ?? '').replace(/\r/g, '').split('\n').forEach((raw, index) => {
    const line = raw.trim();

    if (!line || line.startsWith('#') || line.startsWith('//')) {
      return;
    }

    const separator = line.includes('\t') ? '\t' : ';';
    const parts = line.split(separator).map((part) => part.trim());
    const first = parts[0].toLowerCase();
    const second = (parts[1] ?? '').toLowerCase();

    if (!headerChecked) {
      headerChecked = true;

      if (
        ['слово', 'word', 'lemma', 'английское слово'].includes(first) &&
        ['перевод', 'translation', 'meaning'].includes(second)
      ) {
        return;
      }
    }

    if (parts.length < 2 || !parts[0] || !parts[1]) {
      issues.push({
        line: index + 1,
        message: 'Нужны минимум слово и перевод через ; или табуляцию.',
      });
      return;
    }

    const rawPos = (parts[2] ?? '').toLowerCase().replace(/\s+/g, ' ');
    const partOfSpeech = rawPos ? posAliases[rawPos] : 'noun';

    if (!partOfSpeech) {
      issues.push({ line: index + 1, message: `Неизвестная часть речи «${parts[2]}».` });
      return;
    }

    rows.push({
      line: index + 1,
      lemma: parts[0],
      translation: parts[1],
      partOfSpeech,
      exampleEn: parts[3] || null,
      exampleRu: parts.slice(4).join(separator).trim() || null,
    });
  });

  return { rows, issues };
}

export interface ImportNotice {
  result: WordImportResult;
  issues: WordImportIssue[];
}

@Component({
  selector: 'app-deck-words',
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './deck-words.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeckWordsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly favorites = inject(FavoritesService);
  protected readonly speech = inject(SpeechService);

  protected readonly parts = [
    { value: 'noun', label: 'существительное' },
    { value: 'verb', label: 'глагол' },
    { value: 'adjective', label: 'прилагательное' },
    { value: 'adverb', label: 'наречие' },
    { value: 'phrase', label: 'фраза' },
  ];

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly deck = signal<Deck | null>(null);
  protected readonly words = signal<Word[]>([]);

  // Форма нового слова.
  protected readonly lemma = signal('');
  protected readonly translation = signal('');
  protected readonly partOfSpeech = signal('noun');
  protected readonly addError = signal('');
  protected readonly adding = signal(false);

  // Поиск существующего слова в общем словаре.
  protected readonly wordQuery = signal('');
  protected readonly searchResults = signal<WordSearchResult[]>([]);
  protected readonly searching = signal(false);
  protected readonly searchMessage = signal('');

  // Пакетный импорт списка.
  protected readonly importText = signal('');
  protected readonly importRows = signal<WordImportRow[]>([]);
  protected readonly importIssues = signal<WordImportIssue[]>([]);
  protected readonly importing = signal(false);
  protected readonly importAlert = signal('');
  protected readonly importResult = signal<ImportNotice | null>(null);

  protected readonly importPreview = computed(() => {
    const rows = this.importRows().length;
    const issues = this.importIssues().length;

    return rows || issues
      ? `Готово строк: ${rows}. Проблем в разборе: ${issues}.`
      : 'Пока пусто — вставьте строки или выберите файл.';
  });

  protected readonly levelName = levelName;

  private slug = '';

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.slug = params.get('slug') ?? '';
      void this.load();
    });
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');

    try {
      const [deck, words] = await Promise.all([
        this.api.get<Deck>(`/api/decks/${encodeURIComponent(this.slug)}`),
        this.api.get<Word[]>(`/api/decks/${encodeURIComponent(this.slug)}/words`),
      ]);

      this.deck.set(deck);
      this.words.set(words ?? []);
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

  protected translationOf(word: Word): string {
    return word.translations?.map((item) => item.text).join(', ') ?? '';
  }

  protected toggleFavorite(wordId: number): void {
    void this.favorites.toggle(wordId).catch((error) => {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось изменить избранное',
        'error',
      );
    });
  }

  protected speak(text: string): void {
    this.speech.speak(text);
  }

  protected async addWord(): Promise<void> {
    if (this.adding()) {
      return;
    }

    const lemma = this.lemma().trim();
    const translation = this.translation().trim();
    this.addError.set('');

    if (!lemma || !translation) {
      this.addError.set('Нужны и слово, и перевод.');
      return;
    }

    this.adding.set(true);

    try {
      await this.api.post(`/api/decks/${encodeURIComponent(this.slug)}/words`, {
        word: { lemma, translation, partOfSpeech: this.partOfSpeech() },
      });
      this.toast.show('Слово добавлено', 'ok');
      this.lemma.set('');
      this.translation.set('');
      this.addError.set('');
      await this.load();
    } catch (error) {
      this.addError.set(error instanceof Error ? error.message : 'Не удалось добавить слово');
    } finally {
      this.adding.set(false);
    }
  }

  protected async searchWords(): Promise<void> {
    const query = this.wordQuery().trim();
    this.searching.set(true);
    this.searchMessage.set('');
    this.searchResults.set([]);

    try {
      const found = await this.api.get<WordSearchResult[]>(
        `/api/words?query=${encodeURIComponent(query)}`,
      );
      this.searchResults.set(found ?? []);

      if (!found || found.length === 0) {
        this.searchMessage.set(
          'Ничего не нашлось. Заведите слово как новое — оно попадёт в словарь.',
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

  protected async addExisting(wordId: number): Promise<void> {
    try {
      await this.api.post(`/api/decks/${encodeURIComponent(this.slug)}/words`, { wordId });
      this.toast.show('Слово добавлено в колоду', 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось добавить слово',
        'error',
      );
    }
  }

  protected async removeWord(wordId: number): Promise<void> {
    try {
      await this.api.delete(`/api/decks/${encodeURIComponent(this.slug)}/words/${wordId}`);
      this.toast.show('Слово убрано из колоды', 'ok');
      await this.load();
    } catch (error) {
      this.toast.show(
        error instanceof Error ? error.message : 'Не удалось убрать слово',
        'error',
      );
    }
  }

  protected updateImportPreview(): void {
    const parsed = parseWordImport(this.importText());
    this.importRows.set(parsed.rows);
    this.importIssues.set(parsed.issues);
  }

  protected async onImportFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const chosen = input.files?.[0];
    input.value = '';

    if (!chosen) {
      return;
    }

    if (chosen.size > 2 * 1024 * 1024) {
      this.importAlert.set(
        'Файл больше 2 МБ. Разделите список или вставьте часть строк вручную.',
      );
      return;
    }

    this.importText.set(await chosen.text());
    this.importAlert.set('');
    this.updateImportPreview();
  }

  protected async submitImport(): Promise<void> {
    if (this.importing()) {
      return;
    }

    this.updateImportPreview();
    this.importAlert.set('');

    const rows = this.importRows();
    const issues = this.importIssues();

    if (rows.length === 0) {
      const details = issues
        .slice(0, 10)
        .map((issue) => `Строка ${issue.line}: ${issue.message}`)
        .join('; ');
      this.importAlert.set(
        'Нечего добавлять.' + (details ? ` ${details}` : ''),
      );
      return;
    }

    if (rows.length > 1000) {
      this.importAlert.set(
        'За один раз можно добавить не больше 1000 строк. Разделите список на части.',
      );
      return;
    }

    this.importing.set(true);

    try {
      const result = await this.api.post<WordImportResult>(
        `/api/decks/${encodeURIComponent(this.slug)}/words/import`,
        { words: rows },
      );

      this.importResult.set({ result, issues });

      if (result.added > 0) {
        this.toast.show(`Добавлено слов: ${result.added}`, 'ok');
        this.importText.set('');
        this.importRows.set([]);
        this.importIssues.set([]);
        await this.load();
      }
    } catch (error) {
      this.importAlert.set(
        error instanceof Error ? error.message : 'Не удалось импортировать слова',
      );
    } finally {
      this.importing.set(false);
    }
  }

  protected skippedIssues(notice: ImportNotice): Array<{ line: number | null; message: string }> {
    const extra = notice.issues.map((issue) => ({ line: issue.line as number | null, message: issue.message }));
    const server = (notice.result.skipped ?? []).map((issue) => ({ line: issue.line, message: issue.message }));

    return [...extra, ...server].sort((left, right) => (left.line ?? 0) - (right.line ?? 0));
  }
}
