using EnglishTrainer.Bot;

namespace EnglishTrainer.UnitTests.Bot;

public sealed class BotMessagesTests
{
    private const string Site = "https://englishtrainer.site";

    [Fact]
    public void Welcome_IncludesSiteLinkAndLinkInstructions()
    {
        var text = BotMessages.Welcome("Иван", linked: false, Site);

        Assert.Contains("/link", text);
        Assert.Contains("Слова по темам и грамматика на сайте", text);
        Assert.Contains(Site, text);
    }

    [Fact]
    public void Help_IncludesAllCommandsAndAttributedSiteLink()
    {
        var site = Site + "/?utm_source=telegram&utm_medium=bot&utm_campaign=help";
        var text = BotMessages.Help(site);

        Assert.Contains("/word", text);
        Assert.Contains("/today", text);
        Assert.Contains("/link", text);
        Assert.Contains(site, text);
    }

    [Fact]
    public void ProfileDescriptions_FitTelegramLimitsAndContainSite()
    {
        var shortDescription = BotMessages.ProfileShortDescription(Site);
        var description = BotMessages.ProfileDescription(Site);

        Assert.InRange(shortDescription.Length, 1, 120);
        Assert.InRange(description.Length, 1, 512);
        Assert.Contains(Site, shortDescription);
        Assert.Contains(Site, description);
        Assert.Contains("бесплатные списки", description);
    }
}
