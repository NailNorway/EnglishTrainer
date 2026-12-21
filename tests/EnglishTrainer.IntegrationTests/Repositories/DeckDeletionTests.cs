using EnglishTrainer.Application.Services;
using EnglishTrainer.Domain.Entities;
using EnglishTrainer.Domain.Enums;
using EnglishTrainer.Infrastructure.Persistence;
using EnglishTrainer.Infrastructure.Repositories;
using EnglishTrainer.IntegrationTests.Database;
using Microsoft.EntityFrameworkCore;

namespace EnglishTrainer.IntegrationTests.Repositories;

public sealed class DeckDeletionTests
{
    [Fact]
    public async Task Delete_RemovesPersonalDeckUnlinksSessionsAndKeepsSharedWordsAndProgress()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var context = scope.Context;
        var user = await TestData.AddUserAsync(context);
        var word = await TestData.AddWordAsync(context, translation: "остаётся в словаре");
        var deck = await TestData.AddDeckAsync(
            context, isSystem: false, ownerId: user.Id, wordIds: [word.Id]);
        var state = await TestData.AddCardStateAsync(
            context, user.Id, word.Id, 3, new DateTime(2026, 12, 25, 0, 0, 0, DateTimeKind.Utc));
        var now = new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc);

        // В базе колоду держат и активная, и завершённая сессии. FK должны
        // обнулиться, а не помешать DELETE личной колоды.
        var active = new StudySession
        {
            UserId = user.Id, DeckId = deck.Id, Status = StudySessionStatus.Active,
            StartedAt = now, LocalDate = DateOnly.FromDateTime(now)
        };
        var completed = new StudySession
        {
            UserId = user.Id, DeckId = deck.Id, Status = StudySessionStatus.Completed,
            StartedAt = now.AddDays(-1), CompletedAt = now, LocalDate = DateOnly.FromDateTime(now.AddDays(-1))
        };
        await context.StudySessions.AddRangeAsync(active, completed);
        await context.SaveChangesAsync();
        var deckId = deck.Id;
        var activeId = active.Id;
        var completedId = completed.Id;
        var slug = deck.Slug;
        var service = new CustomDeckService(
            new DeckRepository(context),
            new WordRepository(context),
            new DeckService(
                new DeckRepository(context),
                new WordRepository(context),
                new CardStateRepository(context)),
            new UnitOfWork(context));

        await service.DeleteAsync(user.Id, slug);

        context.ChangeTracker.Clear();
        Assert.Null(await context.Decks.FindAsync(deckId));
        Assert.Equal(0, await context.DeckWords.CountAsync(link => link.DeckId == deckId));
        Assert.NotNull(await context.Words.FindAsync(word.Id));
        var preservedState = await context.CardStates.FindAsync(state.Id);
        Assert.NotNull(preservedState);
        Assert.Equal(user.Id, preservedState.UserId);
        var sessions = await context.StudySessions
            .Where(session => session.Id == activeId || session.Id == completedId)
            .ToListAsync();
        Assert.Equal(2, sessions.Count);
        Assert.All(sessions, session => Assert.Null(session.DeckId));
    }
}
