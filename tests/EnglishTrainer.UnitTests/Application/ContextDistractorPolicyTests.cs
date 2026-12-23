using EnglishTrainer.Application.Text;

namespace EnglishTrainer.UnitTests.Application;

public sealed class ContextDistractorPolicyTests
{
    [Fact]
    public void Pick_ReturnsUniqueWrongLemmasAndIsStable()
    {
        var pool = Enumerable.Range(0, 60).Select(index => $"word{index}").Append("Account").Append("account");

        var first = ContextDistractorPolicy.Pick("account", 7, 31, pool, 3);
        var second = ContextDistractorPolicy.Pick("account", 7, 31, pool, 3);

        Assert.Equal(3, first.Count);
        Assert.Equal(first, second);
        Assert.DoesNotContain(first, word => word.Equals("account", StringComparison.OrdinalIgnoreCase));
        Assert.Equal(3, first.Distinct(StringComparer.OrdinalIgnoreCase).Count());
    }

    [Fact]
    public void Pick_VariesAcrossWordsAndUsersInsteadOfAlwaysUsingFirstThree()
    {
        var pool = Enumerable.Range(0, 60).Select(index => $"word{index}").ToList();
        var combinations = new HashSet<string>();

        for (var wordId = 1; wordId <= 20; wordId++)
        {
            var picked = ContextDistractorPolicy.Pick("target", 5, wordId, pool, 3);
            combinations.Add(string.Join(',', picked));
        }

        Assert.True(combinations.Count > 3, $"Уникальных наборов: {combinations.Count}");
        Assert.NotEqual(
            ContextDistractorPolicy.Pick("target", 5, 1, pool, 3),
            ContextDistractorPolicy.Pick("target", 6, 1, pool, 3));
    }

    [Fact]
    public void Shuffle_KeepsEveryOptionOnceAndUsesStableOrder()
    {
        var first = ContextDistractorPolicy.Shuffle("account", ["cache", "session", "token"], 7, 31);
        var second = ContextDistractorPolicy.Shuffle("account", ["token", "session", "cache", "cache"], 7, 31);

        Assert.Equal(4, first.Count);
        Assert.Equal(first, second);
        Assert.Contains("account", first);
        Assert.Equal(4, first.Distinct(StringComparer.OrdinalIgnoreCase).Count());
    }
}
