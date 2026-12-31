using EnglishTrainer.Application.Text;

namespace EnglishTrainer.UnitTests.Application;

/// <summary>
/// Проверка сравнения ответов пользователя с эталоном.
/// </summary>
/// <remarks>
/// <para>
/// Слишком строгое сравнение — самая частая причина, по которой человек бросает
/// тренажёр: он отвечает правильно, а получает «неверно» из-за заглавной буквы.
/// </para>
/// <para>
/// Отдельно зафиксирована граница прощения опечаток: она должна пропускать
/// «depsoit» вместо «deposit» и не пропускать другую форму того же русского
/// слова («красная» вместо «красный»).
/// </para>
/// </remarks>
public sealed class AnswerNormalizerTests
{
    [Theory]
    [InlineData("Deposit", "deposit")]
    [InlineData("  deposit  ", "deposit")]
    [InlineData("ice  cream", "ice cream")]
    [InlineData("CAFÉ", "cafe")]
    [InlineData("Cafe", "cafe")]
    // Знаки препинания не участвуют в сравнении: ни в конце, ни внутри.
    [InlineData("Который час?", "который час")]
    [InlineData("Hello!!!", "hello")]
    [InlineData("don't", "dont")]
    [InlineData("well-known", "wellknown")]
    [InlineData("U.S.A.", "usa")]
    // «й» и «ё» — буквы, а не буква со знаком: убирать у них знак значило бы
    // склеить разные слова («мой» и «мои»).
    [InlineData("Йога", "йога")]
    [InlineData("Ёлка", "ёлка")]
    public void Normalize_BringsAnswersToComparableForm(string input, string expected) =>
        Assert.Equal(expected, AnswerNormalizer.Normalize(input));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("!!!")]
    public void Normalize_ForEmptyInput_ReturnsEmptyString(string? input) =>
        Assert.Equal(string.Empty, AnswerNormalizer.Normalize(input));

    [Theory]
    [InlineData("deposit", "залог", "deposit")]
    [InlineData("ЗАЛОГ", "залог", "deposit")]
    [InlineData("  Deposit ", "залог", "deposit")]
    // Тот самый случай с вопросительным знаком: подсказка набрана как перевод,
    // и требовать знак в поле ответа нельзя.
    [InlineData("который час", "Который час?", "what time is it")]
    [InlineData("What time is it?", "Который час?", "what time is it")]
    // Дефис и апостроф пишут и слитно, и раздельно.
    [InlineData("well known", "well-known", "известный")]
    [InlineData("dont", "don't", "не делать")]
    // Полные фразы и предложения из новых колод: сокращение и полная форма —
    // два правильных способа записать один и тот же ответ.
    [InlineData("I am learning English.", "I'm learning English.", "Я учу английский")]
    [InlineData("He does not like coffee.", "He doesn't like coffee.", "Он не любит кофе")]
    [InlineData("We did not go out.", "We didn't go out.", "Мы не выходили")]
    [InlineData("There is a cat on the sofa.", "There's a cat on the sofa.", "На диване кот")]
    [InlineData("She cannot come today.", "She can't come today.", "Она не может прийти сегодня")]
    [InlineData("Let us go home.", "Let's go home.", "Пойдём домой")]
    public void Matches_AcceptsAnswerInAnyAcceptedVariant(
        string answer, string firstAccepted, string secondAccepted) =>
        Assert.True(AnswerNormalizer.Matches(answer, [firstAccepted, secondAccepted]));

    [Theory]
    // Пропущенный апостроф в сокращении — та же фраза. Особенно важно для фраз
    // из колод: «i'm lost», «i've lost my luggage», «i'll send the link»,
    // «let's sync», «how's it going».
    [InlineData("im lost", "i'm lost")]
    [InlineData("ive lost my luggage", "i've lost my luggage")]
    [InlineData("ill send the link", "i'll send the link")]
    [InlineData("lets sync", "let's sync")]
    [InlineData("hows it going", "how's it going")]
    [InlineData("youre right", "you're right")]
    [InlineData("youve done it", "you've done it")]
    [InlineData("youll see", "you'll see")]
    [InlineData("weve finished", "we've finished")]
    [InlineData("theyre late", "they're late")]
    [InlineData("theyve gone", "they've gone")]
    [InlineData("theyll come", "they'll come")]
    [InlineData("hes ready", "he's ready")]
    [InlineData("shes here", "she's here")]
    [InlineData("thats fine", "that's fine")]
    [InlineData("theres a problem", "there's a problem")]
    [InlineData("whats wrong", "what's wrong")]
    [InlineData("whos there", "who's there")]
    [InlineData("wheres the bus", "where's the bus")]
    [InlineData("were going home", "we're going home")]
    [InlineData("well meet later", "we'll meet later")]
    [InlineData("id love to", "i'd love to")]
    [InlineData("im lost", "i\u2019m lost")]
    public void Matches_AcceptsMissedApostropheInContraction(string answer, string accepted) =>
        Assert.True(AnswerNormalizer.Matches(answer, [accepted]));

    [Theory]
    // Однозначная запись без апострофа принимается и для полной формы:
    // «im ready» — то же самое, что «I am ready».
    [InlineData("im ready", "I am ready")]
    [InlineData("ive done it", "I have done it")]
    public void Matches_AcceptsContractionWithoutApostropheForFullForm(string answer, string accepted) =>
        Assert.True(AnswerNormalizer.Matches(answer, [accepted]));

    [Theory]
    // Правило работает только в сторону эталона-сокращения: обычные слова
    // «were», «well», «ill», «lets» не начинают означать сокращения.
    [InlineData("we will", "well")]
    [InlineData("i will", "ill")]
    [InlineData("he will", "hell")]
    [InlineData("i would", "id")]
    [InlineData("we would", "wed")]
    public void Matches_DoesNotTurnPlainWordIntoContraction(string answer, string accepted) =>
        Assert.False(AnswerNormalizer.Matches(answer, [accepted]));

    [Fact]
    public void Compare_ForMissedApostrophe_DoesNotFlagTypo()
    {
        var match = AnswerNormalizer.Compare("im lost", ["i'm lost"]);

        Assert.True(match.IsMatch);
        Assert.False(match.IsApproximate);
    }

    [Fact]
    public void Matches_DoesNotTreatPossessiveItsAsContraction() =>
        Assert.False(AnswerNormalizer.Matches("its", ["it's"]));

    [Fact]
    public void Matches_RejectsUnrelatedAnswer() =>
        Assert.False(AnswerNormalizer.Matches("аренда", ["залог", "deposit"]));

    [Fact]
    public void Matches_WithNoAcceptedOptions_ReturnsFalse() =>
        Assert.False(AnswerNormalizer.Matches("deposit", []));

    [Fact]
    public void Matches_WithEmptyAnswer_ReturnsFalse() =>
        Assert.False(AnswerNormalizer.Matches("   ", ["deposit"]));

    [Theory]
    [InlineData("depsoit", "deposit")]          // перестановка букв
    [InlineData("deposit", "depsoit")]          // то же в другую сторону
    [InlineData("recieve", "receive")]          // самая частая опечатка в английском
    [InlineData("apartmant", "apartment")]      // пропущенная буква
    [InlineData("neccessary", "necessary")]     // лишняя буква
    [InlineData("tomorow", "tomorrow")]
    public void Matches_ForgivesTypoInLongWord(string answer, string accepted)
    {
        var match = AnswerNormalizer.Compare(answer, [accepted]);

        Assert.True(match.IsMatch);
        // Опечатка отличается от точного ответа: интерфейс должен показать эталон.
        Assert.True(match.IsApproximate);
    }

    [Fact]
    public void Compare_ForExactAnswer_DoesNotFlagTypo()
    {
        var match = AnswerNormalizer.Compare("Deposit", ["deposit"]);

        Assert.True(match.IsMatch);
        Assert.False(match.IsApproximate);
    }

    [Theory]
    // Короткое слово прощается целиком: одна буква в нём меняет смысл.
    [InlineData("cut", "cat")]
    // Другая форма русского слова — не опечатка, а другое слово: отличается окончание.
    [InlineData("красная", "красный")]
    // Близкое по написанию, но другое слово: отличается начало.
    [InlineData("работа", "забота")]
    // Отличие слишком велико для опечатки.
    [InlineData("аренда", "залог")]
    public void Matches_RejectsDifferentWord(string answer, string accepted) =>
        Assert.False(AnswerNormalizer.Matches(answer, [accepted]));
}
