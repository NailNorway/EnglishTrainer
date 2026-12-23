using EnglishTrainer.Application.Dtos;
using EnglishTrainer.Application.Services;
using EnglishTrainer.Application.Text;
using EnglishTrainer.Domain.Abstractions;
using EnglishTrainer.Domain.Entities;
using EnglishTrainer.Domain.Enums;
using EnglishTrainer.Domain.Exceptions;
using EnglishTrainer.Domain.Scheduling;
using EnglishTrainer.Infrastructure.Persistence;
using EnglishTrainer.Infrastructure.Repositories;
using EnglishTrainer.IntegrationTests.Database;

namespace EnglishTrainer.IntegrationTests.Repositories;

public sealed class LearningStageTests
{
    [Fact]
    public async Task BulkImport_KeepsValidRowsAndReportsEverySkippedLine()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var owner = await TestData.AddUserAsync(context);
        var existingInDeck = await TestData.AddWordAsync(context, lemma: $"deck-{Guid.NewGuid():N}"[..18]);
        var existingElsewhere = await TestData.AddWordAsync(context, lemma: $"global-{Guid.NewGuid():N}"[..19]);
        var deck = await TestData.AddDeckAsync(
            context, isSystem: false, ownerId: owner.Id, wordIds: [existingInDeck.Id]);
        var fresh = $"borrow{Guid.NewGuid():N}"[..14];
        var service = new WordImportService(
            new DeckRepository(context), new WordRepository(context), new UnitOfWork(context));
        var request = new ImportDeckWordsRequestDto(
        [
            new(2, fresh, "брать на время", "verb", "Can I borrow it?", "Можно взять?"),
            new(3, existingInDeck.Lemma, "уже в колоде", "noun"),
            new(4, "broken", "  ", "verb"),
            new(5, fresh, "дубль", "verb"),
            new(6, existingElsewhere.Lemma, "уже в словаре", "noun"),
            new(7, "bad-pos", "перевод", "существительное"),
        ]);

        var result = await service.ImportAsync(owner.Id, deck.Slug, request);

        Assert.Equal(2, result.Added);
        Assert.Equal(1, result.NewWordsCreated);
        Assert.Equal(1, result.ExistingWordsReused);
        Assert.Equal(4, result.Skipped.Count);
        Assert.Contains(result.Skipped, issue => issue.Line == 3);
        Assert.Contains(result.Skipped, issue => issue.Line == 4);
        Assert.Contains(result.Skipped, issue => issue.Line == 5);
        Assert.Contains(result.Skipped, issue => issue.Line == 7);
        var words = await new WordRepository(context).GetByDeckAsync(deck.Id, includeDetails: true);
        Assert.Equal(3, words.Count);
        var created = Assert.Single(words.Where(word => word.Lemma == fresh));
        Assert.Equal("брать на время", WordTranslations.Primary(created));
        Assert.Equal("Can I borrow it?", Assert.Single(created.Examples).TextEn);
    }

    [Fact]
    public async Task BulkImport_IsOwnerOnlyAndRejectsEmptyBatch()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var owner = await TestData.AddUserAsync(context);
        var stranger = await TestData.AddUserAsync(context);
        var deck = await TestData.AddDeckAsync(context, isSystem: false, ownerId: owner.Id);

        var service = new WordImportService(
            new DeckRepository(context), new WordRepository(context), new UnitOfWork(context));

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.ImportAsync(stranger.Id, deck.Slug, new ImportDeckWordsRequestDto(
                [new(null, "private", "личное", "noun")])));
        await Assert.ThrowsAsync<ValidationException>(
            () => service.ImportAsync(owner.Id, deck.Slug, new ImportDeckWordsRequestDto([])));
    }

    [Fact]
    public async Task Retention_ReportsIntervalsExercisesAndExcludesOldLogs()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var user = await TestData.AddUserAsync(context);
        var word = await TestData.AddWordAsync(context);
        var clock = new TestClock();
        var state = await TestData.AddCardStateAsync(
            context, user.Id, word.Id, 10, clock.UtcNow.AddDays(2));
        var now = clock.UtcNow;
        context.ReviewLogs.AddRange(
            Log(state, user, word, now.AddDays(-1), ReviewRating.Again, ExerciseKind.Typing, 0, CardPhase.New),
            Log(state, user, word, now.AddDays(-2), ReviewRating.Good, ExerciseKind.Typing, 2, CardPhase.Review),
            Log(state, user, word, now.AddDays(-3), ReviewRating.Hard, ExerciseKind.Listening, 5, CardPhase.Review),
            Log(state, user, word, now.AddDays(-4), ReviewRating.Good, ExerciseKind.ContextChoice, 25, CardPhase.Review),
            Log(state, user, word, now.AddDays(-5), ReviewRating.Good, ExerciseKind.ListeningContext, 0.2, CardPhase.Review),
            Log(state, user, word, now.AddDays(-100), ReviewRating.Again, ExerciseKind.Typing, 2, CardPhase.Review));
        await context.SaveChangesAsync();
        var service = new StatsService(
            new UserRepository(context),
            new CardStateRepository(context),
            new DailyStatRepository(context),
            new ReviewLogRepository(context),
            new WordRepository(context),
            clock);

        var result = await service.GetRetentionInsightsAsync(user.Id, days: 90);

        Assert.Equal(5, result.Reviewed);
        Assert.Equal(4, result.Kept);
        Assert.Equal(0.8, result.Accuracy);
        Assert.Equal(1, result.Again);
        Assert.Equal(1, result.Hard);
        Assert.Equal(3, result.Good);
        Assert.Equal(0, result.Easy);
        Assert.Equal(5, result.ByInterval.Count);
        Assert.Equal(4, result.ByExercise.Count);
        var newBucket = Assert.Single(result.ByInterval, bucket => bucket.Key == "new");
        Assert.Equal(0, newBucket.Kept);
        Assert.Equal(1, Assert.Single(result.ByInterval, bucket => bucket.Key == "21+").Reviewed);
        Assert.Equal(5, result.Daily.Count);
        Assert.Equal(1, result.ByExercise.Single(row => row.Exercise == (int)ExerciseKind.ContextChoice).Reviewed);
    }

    [Fact]
    public async Task Review_BuildsContextChoiceAndListeningContextFromWordExamples()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var user = await TestData.AddUserAsync(context);
        var clock = new TestClock();
        Word? contextWord = null;
        Word? listeningWord = null;

        // PickExercise детерминирован, поэтому подбираем тестовые слова,
        // которым политика назначит оба новых вида упражнений.
        for (var attempt = 0; attempt < 40 && (contextWord is null || listeningWord is null); attempt++)
        {
            var candidate = await TestData.AddWordAsync(
                context, lemma: $"stage3word{attempt}", partOfSpeech: "noun", translation: "учебное слово");
            candidate.Examples.Add(new WordExample
            {
                TextEn = $"This {candidate.Lemma} is used in one simple sentence.",
                TextRu = "Это учебное слово стоит в одном простом предложении."
            });
            var variant = Math.Abs(unchecked(candidate.Id * 397 ^ user.Id * 17)) % 5;
            if (variant == 3 && contextWord is null) contextWord = candidate;
            else if (variant == 4 && listeningWord is null) listeningWord = candidate;
        }

        Assert.NotNull(contextWord);
        Assert.NotNull(listeningWord);
        // Дистракторы не должны зависеть от того, на какой попытке нашлись
        // нужные варианты упражнений: добавляем запас слов той же части речи.
        for (var extra = 0; extra < 4; extra++)
        {
            await TestData.AddWordAsync(
                context, lemma: $"stage3extra{extra}", partOfSpeech: "noun", translation: $"запасной перевод {extra}");
        }
        await context.SaveChangesAsync();
        var deck = await TestData.AddDeckAsync(
            context, isSystem: false, ownerId: user.Id, wordIds: [contextWord.Id, listeningWord.Id]);
        await TestData.AddCardStateAsync(
            context, user.Id, contextWord.Id, 1, clock.UtcNow.AddHours(-2));
        await TestData.AddCardStateAsync(
            context, user.Id, listeningWord.Id, 1, clock.UtcNow.AddHours(-1));
        var optionsProbe = await new WordRepository(context).GetDistractorsAsync(contextWord.Id, 6);
        Assert.True(optionsProbe.Count >= 3, $"Для контекста нашлось дистракторов: {optionsProbe.Count}");
        var service = new StudySessionService(
            new UserRepository(context),
            new WordRepository(context),
            new CardStateRepository(context),
            new FavoriteWordRepository(context),
            new StudySessionRepository(context),
            new ReviewLogRepository(context),
            new DailyStatRepository(context),
            new DeckRepository(context),
            new Sm2SrsScheduler(),
            clock,
            new UnitOfWork(context));

        var session = await service.GetOrCreateSessionAsync(user.Id, deck.Id);
        var first = session.CurrentCard;
        Assert.NotNull(first);
        Assert.Equal(ExerciseKind.ContextChoice, first.Exercise);
        Assert.Contains("_____", first.Prompt);
        Assert.Contains(contextWord.Lemma, first.Options);
        Assert.DoesNotContain(contextWord.Lemma, first.Prompt);
        Assert.Equal(4, first.Options.Count);
        Assert.Equal(4, first.Options.Distinct(StringComparer.OrdinalIgnoreCase).Count());
        Assert.DoesNotContain(listeningWord.Lemma, first.Options);

        var answered = await service.SubmitAnswerAsync(
            user.Id, new SubmitAnswerRequestDto(first.ItemId, contextWord.Lemma, null, 1500));

        Assert.True(answered.IsCorrect);
        Assert.NotNull(answered.NextCard);
        Assert.Equal(ExerciseKind.ListeningContext, answered.NextCard.Exercise);
        Assert.Contains("_____", answered.NextCard.Prompt);
        Assert.StartsWith("This ", answered.NextCard.SpokenText);
        Assert.Contains(listeningWord.Lemma, answered.NextCard.SpokenText);
        Assert.Empty(answered.NextCard.Options);
        Assert.Equal(listeningWord.Lemma.Length, answered.NextCard.AnswerLength);
    }

    private static ReviewLog Log(
        CardState state, User user, Word word, DateTime at, ReviewRating rating,
        ExerciseKind exercise, double elapsedDays, CardPhase phaseBefore) =>
        new()
        {
            CardStateId = state.Id,
            UserId = user.Id,
            WordId = word.Id,
            ReviewedAt = at,
            Rating = rating,
            Exercise = exercise,
            ElapsedDays = elapsedDays,
            ScheduledDays = 2,
            PhaseBefore = phaseBefore
        };

    private sealed class TestClock : IClock
    {
        public DateTime UtcNow => new(2026, 2, 10, 12, 0, 0, DateTimeKind.Utc);
        public DateOnly TodayFor(string timeZoneId) => DateOnly.FromDateTime(UtcNow);
        public TimeOnly LocalTimeFor(string timeZoneId) => TimeOnly.FromDateTime(UtcNow);
    }
}
