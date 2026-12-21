using EnglishTrainer.Domain.Entities;
using EnglishTrainer.Domain.Exceptions;
using EnglishTrainer.Infrastructure.Repositories;
using EnglishTrainer.IntegrationTests.Database;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace EnglishTrainer.IntegrationTests.Repositories;

/// <summary>Гарантии целостности дружбы, которые проверяет сама PostgreSQL.</summary>
public sealed class FriendshipConstraintTests
{
    [Fact]
    public async Task ReverseFriendship_IsRejectedAndMappedToConflict()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var first = await TestData.AddUserAsync(scope.Context);
        var second = await TestData.AddUserAsync(scope.Context);

        scope.Context.Friendships.Add(new Friendship
        {
            RequesterId = first.Id,
            AddresseeId = second.Id,
        });
        await scope.Context.SaveChangesAsync();

        // Второе направление той же пары. До выраженческого уникального индекса
        // обе встречные заявки могли сохраниться двумя строками.
        scope.Context.Friendships.Add(new Friendship
        {
            RequesterId = second.Id,
            AddresseeId = first.Id,
        });

        var error = await Assert.ThrowsAsync<ConflictException>(
            () => new UnitOfWork(scope.Context).SaveChangesAsync());
        Assert.Contains("другим запросом", error.Message);
    }

    [Fact]
    public async Task SelfFriendship_IsRejectedByCheckConstraint()
    {
        await using var scope = await TestDatabase.BeginAsync();
        var user = await TestData.AddUserAsync(scope.Context);

        scope.Context.Friendships.Add(new Friendship
        {
            RequesterId = user.Id,
            AddresseeId = user.Id,
        });

        var error = await Assert.ThrowsAsync<DbUpdateException>(
            () => scope.Context.SaveChangesAsync());
        var postgres = Assert.IsType<PostgresException>(error.InnerException);
        Assert.Equal(PostgresErrorCodes.CheckViolation, postgres.SqlState);
        Assert.Equal("ck_friendships_requester_not_addressee", postgres.ConstraintName);
    }
}
