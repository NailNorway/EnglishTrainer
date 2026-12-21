using System.Security.Cryptography;
using EnglishTrainer.Application.Dtos;
using EnglishTrainer.Application.Mapping;
using EnglishTrainer.Application.Text;
using EnglishTrainer.Domain.Abstractions;
using EnglishTrainer.Domain.Entities;
using EnglishTrainer.Domain.Exceptions;
using EnglishTrainer.Domain.Repositories;

namespace EnglishTrainer.Application.Services;

/// <summary>
/// Экспорт и восстановление личных колод.
/// </summary>
/// <remarks>
/// Файл содержит только личные колоды владельца и не содержит прогресс,
/// пароли или токены. Восстановление никогда не перезаписывает существующие
/// колоды: оно создаёт новые, а слова переиспользует по паре «написание +
/// часть речи», как и обычное добавление. Все проверки выполняются до
/// единственного SaveChanges, поэтому ошибка в файле не оставит половину колод.
/// </remarks>
public sealed class DeckBackupService(
    IDeckRepository decks,
    IWordRepository words,
    IUnitOfWork unitOfWork,
    IClock clock)
{
    public const int FormatVersion = 1;
    public const int MaxDecks = 200;
    public const int MaxWordsPerDeck = 5000;
    public const int MaxTotalWords = 10000;
    private const int SlugAttempts = 5;

    public async Task<DeckBackupDto> ExportAsync(int userId, CancellationToken ct = default)
    {
        var all = await decks.GetForUserAsync(userId, ct);
        var result = new List<DeckBackupDeckDto>();

        foreach (var deck in all.Where(deck => !deck.IsSystem && deck.OwnerId == userId))
        {
            var wordsInDeck = await words.GetByDeckAsync(deck.Id, includeDetails: true, ct);
            var items = wordsInDeck.Select(word =>
            {
                var translation = WordTranslations.Primary(word)
                    ?? word.Translations.FirstOrDefault()?.Text
                    ?? string.Empty;
                var example = word.Examples.OrderBy(item => item.Id).FirstOrDefault();

                return new DeckBackupWordDto(
                    word.Lemma,
                    word.PartOfSpeech,
                    translation,
                    example?.TextEn,
                    example?.TextRu);
            }).ToList();

            result.Add(new DeckBackupDeckDto(deck.Title, deck.Description, items));
        }

        return new DeckBackupDto(FormatVersion, clock.UtcNow, result);
    }

    public async Task<DeckImportResultDto> ImportAsync(
        int userId, DeckBackupDto? backup, CancellationToken ct = default)
    {
        if (backup is null)
        {
            throw new ValidationException("Файл пустой или имеет неверный формат.");
        }

        if (backup.FormatVersion != FormatVersion)
        {
            throw new ValidationException(
                $"Формат резервной копии не поддерживается. Нужна версия {FormatVersion}.");
        }

        if (backup.Decks is null || backup.Decks.Count == 0)
        {
            throw new ValidationException("В файле нет личных колод для восстановления.");
        }

        if (backup.Decks.Count > MaxDecks)
        {
            throw new ValidationException($"В файле слишком много колод: не больше {MaxDecks}.");
        }

        var totalWords = 0;
        for (var index = 0; index < backup.Decks.Count; index++)
        {
            var candidate = backup.Decks[index]
                ?? throw new ValidationException($"Колода №{index + 1} в файле повреждена.");
            var wordsInDeck = candidate.Words
                ?? throw new ValidationException($"В колоде №{index + 1} отсутствует список слов.");

            if (wordsInDeck.Count > MaxWordsPerDeck)
            {
                throw new ValidationException(
                    $"В колоде «{candidate.Title}» больше {MaxWordsPerDeck} слов.");
            }

            totalWords += wordsInDeck.Count;
        }

        if (totalWords > MaxTotalWords)
        {
            throw new ValidationException(
                $"В резервной копии больше {MaxTotalWords} слов. Разделите её на части.");
        }

        var knownWords = new Dictionary<(string Lemma, string PartOfSpeech), Word>();
        var importedDecks = 0;
        var importedWords = 0;
        var newWords = 0;

        foreach (var candidate in backup.Decks)
        {
            var wordsInDeck = candidate.Words;
            var title = DeckPolicy.RequireTitle(candidate.Title);
            var description = DeckPolicy.NormalizeDescription(candidate.Description);
            var deck = new Deck
            {
                Slug = await ReserveSlugAsync(ct),
                Title = title,
                Description = description,
                IsSystem = false,
                OwnerId = userId
            };

            var seen = new HashSet<(string Lemma, string PartOfSpeech)>();

            for (var order = 0; order < wordsInDeck.Count; order++)
            {
                var item = wordsInDeck[order]
                    ?? throw new ValidationException(
                        $"В колоде «{title}» слово №{order + 1} повреждено.");
                var lemma = WordPolicy.RequireLemma(item.Lemma);
                var partOfSpeech = WordPolicy.RequirePartOfSpeech(item.PartOfSpeech);
                var translation = WordPolicy.RequireTranslation(item.Translation);
                var exampleEn = WordPolicy.NormalizeExample(item.ExampleEn);
                var exampleRu = WordPolicy.NormalizeExample(item.ExampleRu);
                var key = (lemma, partOfSpeech);

                if (!seen.Add(key))
                {
                    throw new ValidationException(
                        $"В колоде «{title}» слово «{lemma}» встречается дважды.");
                }

                if (!knownWords.TryGetValue(key, out var word))
                {
                    word = await words.GetByLemmaAsync(lemma, partOfSpeech, ct);

                    if (word is null)
                    {
                        word = new Word
                        {
                            Lemma = lemma,
                            PartOfSpeech = partOfSpeech,
                            Translations =
                            {
                                new WordTranslation
                                {
                                    LanguageCode = "ru",
                                    Text = translation,
                                    IsPrimary = true
                                }
                            }
                        };

                        if (exampleEn is not null || exampleRu is not null)
                        {
                            word.Examples.Add(new WordExample
                            {
                                TextEn = exampleEn ?? translation,
                                TextRu = exampleRu
                            });
                        }

                        await words.AddAsync(word, ct);
                        newWords++;
                    }

                    knownWords[key] = word;
                }

                deck.Words.Add(new DeckWord { Word = word, Order = order });
                importedWords++;
            }

            await decks.AddAsync(deck, ct);
            importedDecks++;
        }

        await unitOfWork.SaveChangesAsync(ct);

        return new DeckImportResultDto(
            importedDecks,
            importedWords,
            newWords,
            importedWords - newWords);
    }

    /// <summary>Свободный случайный slug для восстановленной колоды.</summary>
    private async Task<string> ReserveSlugAsync(CancellationToken ct)
    {
        for (var attempt = 0; attempt < SlugAttempts; attempt++)
        {
            var slug = $"own-{Convert.ToHexString(RandomNumberGenerator.GetBytes(6)).ToLowerInvariant()}";

            if (!await decks.SlugExistsAsync(slug, ct))
            {
                return slug;
            }
        }

        return $"own-{Guid.NewGuid():N}";
    }
}
