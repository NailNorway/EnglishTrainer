using EnglishTrainer.Domain.Entities;

namespace EnglishTrainer.UnitTests.Domain;

public sealed class UserTokenVersionTests
{
    [Fact]
    public void InvalidateAccessTokens_IncrementsTokenVersion()
    {
        var user = new User();

        Assert.Equal(0, user.TokenVersion);

        user.InvalidateAccessTokens();

        Assert.Equal(1, user.TokenVersion);
    }
}
