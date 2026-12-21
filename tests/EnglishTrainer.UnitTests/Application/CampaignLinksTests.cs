using EnglishTrainer.Application.Telegram;

namespace EnglishTrainer.UnitTests.Application;

public sealed class CampaignLinksTests
{
    [Fact]
    public void TryWithUtm_AppendsAttributionAndKeepsExistingQuery()
    {
        var tagged = CampaignLinks.TryWithUtm(
            "https://englishtrainer.site/decks/job-interview?ref=menu",
            "telegram",
            "bot",
            "welcome");

        Assert.Equal(
            "https://englishtrainer.site/decks/job-interview?ref=menu"
            + "&utm_source=telegram&utm_medium=bot&utm_campaign=welcome",
            tagged);
    }

    [Theory]
    [InlineData("")]
    [InlineData("/grammar")]
    [InlineData("javascript:alert(1)")]
    [InlineData("ftp://englishtrainer.site/")]
    [InlineData("not a url")]
    public void TryWithUtm_RejectsNonHttpOrRelativeAddress(string url)
    {
        Assert.Null(CampaignLinks.TryWithUtm(url, "telegram", "bot", "welcome"));
    }

    [Fact]
    public void TryWithUtm_EscapesCampaignValue()
    {
        var tagged = CampaignLinks.TryWithUtm(
            "https://englishtrainer.site/", "telegram", "share", "job interview");

        Assert.Equal(
            "https://englishtrainer.site/?utm_source=telegram&utm_medium=share&utm_campaign=job%20interview",
            tagged);
    }

    [Fact]
    public void SiteRoot_ReturnsOnlyOriginForHttps()
    {
        Assert.Equal(
            "https://englishtrainer.site",
            CampaignLinks.SiteRoot("https://englishtrainer.site/grammar?utm_source=telegram#to-be"));
        Assert.Null(CampaignLinks.SiteRoot("http://localhost:5201/"));
        Assert.Null(CampaignLinks.SiteRoot(""));
    }
}
