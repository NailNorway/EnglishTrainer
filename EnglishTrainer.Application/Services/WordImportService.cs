using EnglishTrainer.Application.Dtos;
using EnglishTrainer.Application.Text;
using EnglishTrainer.Domain.Entities;
using EnglishTrainer.Domain.Exceptions;
using EnglishTrainer.Domain.Repositories;

namespace EnglishTrainer.Application.Services;

/// <summary>
/// Пакетное добавление слов в личную колоду.
/// </summary>
/// <remarks>
/// Это не резервная копия: импортируется плоский список слов и переводов.
/// Строки проверяются по отдельности, а все корректные строки сохраняются
/// одним SaveChanges: частичный успех ожидаем (одна опечатка не отменяет
/// остальные), но успешные слова не должны сохраняться наполовину.
/// </remarks>
public sealed class WordImportService(
    IDeckRepository decks,
    IWordRepository words,
    IUnitOfWork unitOfWork)
{
    public const int MaxRows = 1000;

    public async Task<WordImportResultDto> ImportAsync(
        int userId, string slug, ImportDeckWordsRequestDto? request, CancellationToken ct = default)
    {
        var deck = await decks.GetBySlugAsync(slug, ct)
            ?? throw NotFoundException.For("Колода", slug);

        if (!deck.IsEditableBy(userId))
            throw NotFoundException.For("Колода", slug);

        var rows = request?.Words;

        if (rows is null || rows.Count == 0)
            throw new ValidationException("Добавьте хотя бы одну строку со словом и переводом.");

        if (rows.Count > MaxRows)
            throw new ValidationException($"За один раз можно добавить не больше {MaxRows} слов.");

        var alreadyInDeck = (await words.GetByDeckAsync(deck.Id, includeDetails: false, ct))
            .Select(word => (word.Lemma.ToLowerInvariant(), word.PartOfSpeech))
            .ToHashSet();
        var seenInBatch = new HashSet<(string, string)>();
        var issues = new List<WordImportIssueDto>();
        var added = 0;
        var newWords = 0;
        var reused = 0;
        var nextOrder = await decks.NextWordOrderAsync(deck.Id, ct);

        foreach (var row in rows)
        {
            try
            {
                if (row is null)
                    throw new ValidationException("Пустая строка.");

                var lemma = WordPolicy.RequireLemma(row.Lemma);
                var translation = WordPolicy.RequireTranslation(row.Translation);
                var partOfSpeech = WordPolicy.RequirePartOfSpeech(row.PartOfSpeech);
                var exampleEn = WordPolicy.NormalizeExample(row.ExampleEn);
                var exampleRu = WordPolicy.NormalizeExample(row.ExampleRu);
                var key = (lemma.ToLowerInvariant(), partOfSpeech);

                if (alreadyInDeck.Contains(key))
                {
                    issues.Add(new(row.Line, $"«{lemma}» уже есть в этой колоде."));
                    continue;
                }

                if (!seenInBatch.Add(key))
                {
                    issues.Add(new(row.Line, $"«{lemma}» уже встречается выше в этом списке."));
                    continue;
                }

                var word = await words.GetByLemmaAsync(lemma, partOfSpeech, ct);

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
                else
                {
                    reused++;
                }

                await decks.AddWordAsync(new DeckWord
                {
                    DeckId = deck.Id,
                    Word = word,
                    Order = nextOrder++
                }, ct);
                added++;
            }
            catch (ValidationException error)
            {
                issues.Add(new(row?.Line, error.Message));
            }
        }

        if (added > 0)
            await unitOfWork.SaveChangesAsync(ct);

        return new WordImportResultDto(added, newWords, reused, issues);
    }
}
