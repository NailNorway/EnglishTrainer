using EnglishTrainer.Application.Dtos;
using EnglishTrainer.Application.Services;
using EnglishTrainer.Domain.Abstractions;
using EnglishTrainer.Domain.Entities;
using EnglishTrainer.Domain.Exceptions;
using EnglishTrainer.Infrastructure.Persistence;
using EnglishTrainer.Infrastructure.Repositories;
using EnglishTrainer.IntegrationTests.Database;

namespace EnglishTrainer.IntegrationTests.Repositories;

public sealed class DeckBackupTests
{
    [Fact]
    public async Task Export_IncludesOnlyOwnersPersonalDecksInWordOrder()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var owner = await TestData.AddUserAsync(context);
        var stranger = await TestData.AddUserAsync(context);
        var firstWord = await TestData.AddWordAsync(context, translation: "первое");
        var secondWord = await TestData.AddWordAsync(context, translation: "второе");
        firstWord.Examples.Add(new WordExample
        {
            TextEn = "This is the first example.",
            TextRu = "Это первый пример.",
        });
        await context.SaveChangesAsync();

        var personal = await TestData.AddDeckAsync(
            context, isSystem: false, ownerId: owner.Id, wordIds: [firstWord.Id, secondWord.Id]);
        personal.Title = "Моя личная колода";
        personal.Description = "Только для проверки экспорта";
        await context.SaveChangesAsync();
        await TestData.AddDeckAsync(context, isSystem: true, wordIds: [firstWord.Id]);
        await TestData.AddDeckAsync(context, isSystem: false, ownerId: stranger.Id, wordIds: [firstWord.Id]);

        var backup = await Create(context).ExportAsync(owner.Id);

        Assert.Equal(DeckBackupService.FormatVersion, backup.FormatVersion);
        var exported = Assert.Single(backup.Decks);
        Assert.Equal("Моя личная колода", exported.Title);
        Assert.Equal("Только для проверки экспорта", exported.Description);
        Assert.Equal([firstWord.Lemma, secondWord.Lemma], exported.Words.Select(word => word.Lemma));
        Assert.Equal("первое", exported.Words[0].Translation);
        Assert.Equal("This is the first example.", exported.Words[0].ExampleEn);
        Assert.Equal("Это первый пример.", exported.Words[0].ExampleRu);
    }

    [Fact]
    public async Task Import_RestoresDeckForAnotherOwnerWithoutTouchingExistingDecks()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var owner = await TestData.AddUserAsync(context);
        var recipient = await TestData.AddUserAsync(context);
        var word = await TestData.AddWordAsync(context, translation: "путешествие");
        var source = await TestData.AddDeckAsync(
            context, isSystem: false, ownerId: owner.Id, wordIds: [word.Id]);
        source.Title = "Колода для поездки";
        source.Description = "Слова в дорогу";
        await context.SaveChangesAsync();
        var backup = await Create(context).ExportAsync(owner.Id);

        var result = await Create(context).ImportAsync(recipient.Id, backup);

        Assert.Equal(1, result.DecksImported);
        Assert.Equal(1, result.WordsImported);
        Assert.Equal(0, result.NewWordsCreated);
        Assert.Equal(1, result.ExistingWordsReused);

        var decks = await new DeckRepository(context).GetForUserAsync(recipient.Id);
        var restored = Assert.Single(decks.Where(deck => !deck.IsSystem));
        Assert.Equal("Колода для поездки", restored.Title);
        Assert.Equal("Слова в дорогу", restored.Description);
        var restoredWords = await new WordRepository(context).GetByDeckAsync(restored.Id, includeDetails: true);
        Assert.Equal(word.Id, Assert.Single(restoredWords).Id);
        Assert.Equal(source.Id, (await new DeckRepository(context).GetForUserAsync(owner.Id))
            .Single(deck => !deck.IsSystem).Id);
    }

    [Fact]
    public async Task Import_CreatesMissingWordAndIsAllOrNothingOnInvalidFile()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var recipient = await TestData.AddUserAsync(context);
        var suffix = Guid.NewGuid().ToString("N")[..12];
        var lemma = $"import{suffix}";
        var backup = Backup(
            "Восстановленная колода",
            new DeckBackupWordDto(
                lemma, "noun", "импортированный перевод",
                $"The {lemma} is here.", "Импортированный пример."));

        var result = await Create(context).ImportAsync(recipient.Id, backup);

        Assert.Equal(1, result.DecksImported);
        Assert.Equal(1, result.WordsImported);
        Assert.Equal(1, result.NewWordsCreated);
        Assert.Equal(0, result.ExistingWordsReused);
        var created = await new WordRepository(context).GetByLemmaAsync(lemma, "noun");
        Assert.NotNull(created);
        Assert.Equal("импортированный перевод", created.Translations.Single().Text);
        Assert.Equal($"The {lemma} is here.", created.Examples.Single().TextEn);
        Assert.Equal("Импортированный пример.", created.Examples.Single().TextRu);

        var sameWordTwice = Backup(
            "Повреждённая колода",
            new DeckBackupWordDto(lemma, "noun", "дубль"),
            new DeckBackupWordDto(lemma, "noun", "дубль"));

        await Assert.ThrowsAsync<ValidationException>(
            () => Create(context).ImportAsync(recipient.Id, sameWordTwice));

        var after = await new DeckRepository(context).GetForUserAsync(recipient.Id);
        Assert.Single(after.Where(deck => !deck.IsSystem));

        var unsupported = backup with { FormatVersion = 99 };
        await Assert.ThrowsAsync<ValidationException>(
            () => Create(context).ImportAsync(recipient.Id, unsupported));
        var afterUnsupported = await new DeckRepository(context).GetForUserAsync(recipient.Id);
        Assert.Single(afterUnsupported.Where(deck => !deck.IsSystem));
    }

    private static DeckBackupDto Backup(string title, params DeckBackupWordDto[] words) =>
        new(
            DeckBackupService.FormatVersion,
            new DateTime(2026, 2, 3, 4, 5, 6, DateTimeKind.Utc),
            [new DeckBackupDeckDto(title, null, words)]);

    private static DeckBackupService Create(AppDbContext context) =>
        new(
            new DeckRepository(context),
            new WordRepository(context),
            new UnitOfWork(context),
            new TestClock());

    private sealed class TestClock : IClock
    {
        public DateTime UtcNow => new(2026, 2, 3, 4, 5, 6, DateTimeKind.Utc);

        public DateOnly TodayFor(string timeZoneId) => DateOnly.FromDateTime(UtcNow);

        public TimeOnly LocalTimeFor(string timeZoneId) => TimeOnly.FromDateTime(UtcNow);
    }
}
