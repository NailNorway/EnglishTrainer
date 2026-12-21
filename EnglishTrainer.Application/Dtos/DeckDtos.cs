namespace EnglishTrainer.Application.Dtos;

// ─────────────────────────── Свои слова и колоды ───────────────────────────

/// <summary>Создание личной колоды.</summary>
public sealed record CreateDeckRequestDto(string Title, string? Description);

/// <summary>Слово, которое человек заводит сам.</summary>
/// <param name="PartOfSpeech">
/// Одна из <c>WordPolicy.PartsOfSpeech</c>. Проверяется на сервере, а не только
/// в интерфейсе: список приходит с сервера, но запрос может прийти и мимо него.
/// </param>
public sealed record CreateWordRequestDto(
    string Lemma,
    string Translation,
    string PartOfSpeech,
    string? ExampleEn,
    string? ExampleRu);

/// <summary>Добавление слова в колоду: существующее по идентификатору или новое.</summary>
/// <remarks>
/// Два способа в одном запросе, потому что для человека это одно действие —
/// «добавить слово». Разделять их на два эндпоинта значило бы заставить
/// интерфейс решать, «новое это слово или нет», а он этого не знает: словарь
/// общий, и заводить слово второй раз нельзя.
/// </remarks>
public sealed record AddDeckWordRequestDto(int? WordId, CreateWordRequestDto? Word);

/// <summary>Найденное в словаре слово — для добавления существующего.</summary>
public sealed record WordSearchResultDto(
    int Id,
    string Lemma,
    string PartOfSpeech,
    string PrimaryTranslation);

/// <summary>Одно слово в переносимой резервной копии личной колоды.</summary>
/// <remarks>
/// Храним только то, что можно восстановить средствами обычного добавления:
/// написание, часть речи, основной перевод и необязательный пример. Прогресс
/// изучения и внутренние идентификаторы в файл не попадают: они принадлежат
/// аккаунту, а не содержимому колоды.
/// </remarks>
public sealed record DeckBackupWordDto(
    string Lemma,
    string PartOfSpeech,
    string Translation,
    string? ExampleEn = null,
    string? ExampleRu = null);

public sealed record DeckBackupDeckDto(
    string Title,
    string? Description,
    IReadOnlyList<DeckBackupWordDto> Words);

/// <summary>Переносимый JSON-файл личных колод.</summary>
public sealed record DeckBackupDto(
    int FormatVersion,
    DateTime ExportedAtUtc,
    IReadOnlyList<DeckBackupDeckDto> Decks);

/// <summary>Итог восстановления: колоды создаются заново, существующие не меняются.</summary>
public sealed record DeckImportResultDto(
    int DecksImported,
    int WordsImported,
    int NewWordsCreated,
    int ExistingWordsReused);

/// <summary>Одна строка пакетного импорта слов в личную колоду.</summary>
public sealed record ImportDeckWordDto(
    int? Line,
    string Lemma,
    string Translation,
    string PartOfSpeech,
    string? ExampleEn = null,
    string? ExampleRu = null);

/// <summary>Пакет до 1000 слов. Строки проверяются независимо: одна опечатка не отменяет остальные.</summary>
public sealed record ImportDeckWordsRequestDto(IReadOnlyList<ImportDeckWordDto> Words);

/// <summary>Почему строка пропущена. Line — номер строки в исходном файле/тексте.</summary>
public sealed record WordImportIssueDto(int? Line, string Message);

/// <summary>Итог пакетного добавления. Успешные строки сохраняются одной транзакцией.</summary>
public sealed record WordImportResultDto(
    int Added,
    int NewWordsCreated,
    int ExistingWordsReused,
    IReadOnlyList<WordImportIssueDto> Skipped);
