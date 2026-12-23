namespace EnglishTrainer.Application.Text;

/// <summary>
/// Подбор вариантов для задания «вставьте слово в предложение».
/// </summary>
/// <remarks>
/// Раньше из шести первых слов одной части речи брались три, поэтому почти
/// во всех заданиях мелькали одни и те же «account», «cache» и т. п. Теперь
/// пул шире, а для каждого пользователя и слова выбирается своя комбинация
/// стабильным хешем. Одинаковые варианты и правильный ответ исключаются.
/// </remarks>
public static class ContextDistractorPolicy
{
    /// <summary>FNV-1a: стабильный между процессами и платформами, в отличие от string.GetHashCode.</summary>
    public static uint StableHash(string value)
    {
        var hash = 2166136261u;

        foreach (var symbol in value)
        {
            hash ^= symbol;
            hash *= 16777619u;
        }

        return hash;
    }

    public static IReadOnlyList<string> Pick(
        string correctLemma, int userId, int wordId, IEnumerable<string> lemmas, int count)
    {
        if (count <= 0 || string.IsNullOrWhiteSpace(correctLemma))
            return [];

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { correctLemma.Trim() };
        var candidates = new List<(string Lemma, uint Order)>();

        foreach (var raw in lemmas)
        {
            var lemma = raw?.Trim();

            if (string.IsNullOrWhiteSpace(lemma) || !seen.Add(lemma))
                continue;

            candidates.Add((lemma, StableHash($"{userId}:{wordId}:{lemma.ToLowerInvariant()}")));
        }

        return candidates
            .OrderBy(candidate => candidate.Order)
            .ThenBy(candidate => candidate.Lemma, StringComparer.Ordinal)
            .Take(count)
            .Select(candidate => candidate.Lemma)
            .ToList();
    }

    public static IReadOnlyList<string> Shuffle(
        string correctLemma, IEnumerable<string> distractors, int userId, int wordId)
    {
        var options = new List<string> { correctLemma };
        options.AddRange(distractors);

        return options
            .Where(option => !string.IsNullOrWhiteSpace(option))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(option => StableHash($"{userId}:{wordId}:option:{option.ToLowerInvariant()}"))
            .ToList();
    }
}
