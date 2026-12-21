namespace EnglishTrainer.Api.Content;

/// <summary>Общие сведения о редакционных материалах.</summary>
public static class EditorialInfo
{
    public const string Author = "Редакция EnglishTrainer";
    public const string Editor = "Редакция EnglishTrainer";
    public const string UpdatedOn = "2026-12-21";
    public const string UpdatedOnLabel = "21 декабря 2026";
    public const string MethodologyUrl = "/methodology";
}

public sealed record GrammarExample(string English, string Russian);

/// <summary>Блок учебного текста. Разметку задаёт один общий шаблон.</summary>
public abstract record GrammarBlock;

public sealed record GrammarParagraph(string Text) : GrammarBlock;

public sealed record GrammarFormula(string Text) : GrammarBlock;

public sealed record GrammarExamples(
    string Heading,
    IReadOnlyList<GrammarExample> Items,
    string? Note = null) : GrammarBlock;

public sealed record GrammarList(
    string Heading,
    IReadOnlyList<string> Items) : GrammarBlock;

public sealed record GrammarTableBlock(
    string Heading,
    IReadOnlyList<string> Columns,
    IReadOnlyList<string[]> Rows,
    string? Note = null) : GrammarBlock;

public sealed record GrammarNote(string Text) : GrammarBlock;

public sealed record GrammarSection(
    string Heading,
    string Lead,
    IReadOnlyList<GrammarBlock> Blocks);

public sealed record GrammarMistake(string Wrong, string Right, string Explanation);

public sealed record GrammarPractice(string Prompt, string Answer, string Explanation);

public sealed record GrammarTopic(
    string Slug,
    int Order,
    string NavLabel,
    string PageTitle,
    string MetaTitle,
    string Description,
    string Summary,
    string Lead,
    string Level,
    string ReadingMinutes,
    string Formula,
    IReadOnlyList<GrammarSection> Sections,
    IReadOnlyList<GrammarMistake> Mistakes,
    IReadOnlyList<GrammarPractice> Practice,
    IReadOnlyList<string> RelatedDecks,
    IReadOnlyList<string> RelatedTopics);

public sealed record DeckMistake(string Wrong, string Right, string Explanation);

public sealed record DeckPractice(string Prompt, string Answer, string Explanation);

public sealed record DeckExercise(string Task, IReadOnlyList<DeckPractice> Items);

/// <summary>Уникальный редакционный материал конкретной системной колоды.</summary>
public sealed record DeckEditorial(
    string Slug,
    string Overview,
    IReadOnlyList<string> Situations,
    IReadOnlyList<DeckMistake> Mistakes,
    DeckExercise Exercise,
    IReadOnlyList<string> RelatedDecks,
    IReadOnlyList<string> RelatedGrammar);
