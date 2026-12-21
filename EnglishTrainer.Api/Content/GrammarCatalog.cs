namespace EnglishTrainer.Api.Content;

/// <summary>
/// Пять самостоятельных тем грамматики. Общий шаблон статьи рендерит эти данные
/// в серверный HTML, поэтому правила, примеры и упражнения видны без JavaScript.
/// </summary>
public static class GrammarCatalog
{
    public static IReadOnlyList<GrammarTopic> Topics { get; } =
    [
        new GrammarTopic(
            Slug: "to-be",
            Order: 1,
            NavLabel: "Глагол to be",
            PageTitle: "Глагол to be: am, is, are и was, were",
            MetaTitle: "To be в английском: am, is, are, was, were — правило и примеры",
            Description: "Когда нужен глагол to be, таблица am/is/are и was/were, примеры с переводом и упражнение. "
                + "Понятное правило для начинающих: профессия, место, возраст и состояние.",
            Summary: "Связка am / is / are в настоящем и was / were в прошедшем: без неё не обходятся рассказ о себе, профессии и месте.",
            Lead: "В русском языке мы говорим «Я студент» без глагола. В английском между человеком и его профессией, "
                + "настроением или местонахождением обязательно стоит am, is или are. Разберём формы, возраст и типичные ошибки.",
            Level: "A1",
            ReadingMinutes: "4 минуты",
            Formula: "Кто? + am / is / are + кем является, где находится или какой",
            Sections:
            [
                new GrammarSection(
                    "Формы to be в настоящем и прошедшем",
                    "Форма зависит от того, о ком идёт речь, и от времени. В настоящем три варианта, в прошедшем — два.",
                    [
                        new GrammarTableBlock(
                            "Таблица форм",
                            ["Кто", "Сейчас", "Раньше"],
                            [
                                ["I", "am", "was"],
                                ["he / she / it", "is", "was"],
                                ["you / we / they", "are", "were"],
                            ],
                            "Утвердительные сокращения: I'm, he's, she's, it's, we're, you're, they're. Сокращённых утвердительных форм у was и were нет; отрицания — wasn't и weren't."),
                        new GrammarExamples(
                            "Примеры",
                            [
                                new("I am a student.", "Я студент(ка)."),
                                new("She is at home.", "Она дома."),
                                new("They are friends.", "Они друзья."),
                                new("It is cold today.", "Сегодня холодно."),
                                new("We were at work yesterday.", "Вчера мы были на работе."),
                            ]),
                    ]),
                new GrammarSection(
                    "Профессия, возраст и другие типичные ситуации",
                    "В этих фразах to be переводится не отдельным словом, а всей конструкцией. Поэтому пропускать его нельзя.",
                    [
                        new GrammarList(
                            "Три случая, где to be обязателен",
                            [
                                "Профессия и роль: She is a doctor. He is my brother. Перед профессией в единственном числе стоит a или an.",
                                "Возраст: I am twenty-five. Не «I have twenty-five years» — возраст образуется через be.",
                                "Место, состояние и характеристика: We are at the airport. It is cold. The room is small.",
                            ]),
                        new GrammarExamples(
                            "Сравните",
                            [
                                new("I am twenty-five.", "Мне двадцать пять лет."),
                                new("My sister is a nurse.", "Моя сестра — медсестра."),
                                new("They are students.", "Они студенты. Во множественном числе артикль не нужен."),
                            ]),
                        new GrammarNote(
                            "В разговорной речи am, is и are часто сливаются с местоимением: I'm, she's, they're. "
                            + "Но в коротком ответе сокращать глагол нельзя: «Are you tired?» — «Yes, I am», а не «Yes, I'm»."),
                    ]),
            ],
            Mistakes:
            [
                new("I student.", "I am a student.", "Без глагола английское предложение о себе неполное; перед профессией в единственном числе нужен артикль a."),
                new("She are my sister.", "She is my sister.", "С she, he и it в настоящем времени используется is."),
                new("I have twenty-five years.", "I am twenty-five.", "О возрасте говорят через be: буквально «я есть двадцати пяти лет»."),
                new("We was at home.", "We were at home.", "С we, you и they в прошедшем времени используется were."),
                new("It cold today.", "It is cold today.", "В описании погоды и состояния нужна связка is: it is cold, it is sunny."),
            ],
            Practice:
            [
                new("My brother ___ a programmer.", "is", "My brother = he, поэтому в настоящем времени is."),
                new("We ___ at the airport yesterday.", "were", "We в прошедшем времени требует were."),
                new("My parents ___ retired.", "are", "Parents — множественное число: в настоящем времени are."),
                new("It ___ very windy yesterday.", "was", "It в прошедшем времени — was."),
            ],
            RelatedDecks: ["starter-words", "first-phrases", "simple-sentences"],
            RelatedTopics: ["present-simple", "questions", "negatives"]),

        new GrammarTopic(
            Slug: "present-simple",
            Order: 2,
            NavLabel: "Present Simple",
            PageTitle: "Present Simple: правила, примеры и окончание -s",
            MetaTitle: "Present Simple: правило, таблица, примеры и упражнение для начинающих",
            Description: "Present Simple простыми словами: когда используем, как образуется утверждение с -s, -es и does, "
                + "примеры с переводом и упражнение с ответами. Без сложных терминов.",
            Summary: "Настоящее простое для привычек, фактов и расписаний. Главная ловушка — окончание -s с he, she и it.",
            Lead: "Present Simple нужен, когда речь идёт о том, что происходит регулярно, всегда верно или идёт по расписанию. "
                + "Освойте форму и окончание -s, а вопросы и отрицания разберите на отдельных страницах.",
            Level: "A1–A2",
            ReadingMinutes: "5 минут",
            Formula: "I / you / we / they + глагол     he / she / it + глагол с -s / -es",
            Sections:
            [
                new GrammarSection(
                    "Когда использовать Present Simple",
                    "Это не «настоящее прямо сейчас». Present Continuous описывает действие в момент речи, а Present Simple — повторяющееся или постоянное.",
                    [
                        new GrammarTableBlock(
                            "Четыре значения",
                            ["Ситуация", "Пример", "Перевод"],
                            [
                                ["Привычка", "I drink coffee every morning.", "Я пью кофе каждое утро."],
                                ["Факт", "Water boils at 100 degrees.", "Вода кипит при 100 градусах."],
                                ["Расписание", "The train leaves at nine.", "Поезд отправляется в девять."],
                                ["Постоянное состояние", "She lives in Prague.", "Она живёт в Праге."],
                            ]),
                        new GrammarExamples(
                            "Примеры с подсказками времени",
                            [
                                new("I usually walk to work.", "Я обычно хожу на работу пешком."),
                                new("My brother goes to school every day.", "Мой брат ходит в школу каждый день."),
                                new("We often watch films in English.", "Мы часто смотрим фильмы на английском."),
                                new("The shop opens at nine.", "Магазин открывается в девять."),
                            ],
                            "Полезные маркеры: every day, usually, often, sometimes, never. С now и at the moment это уже другое время."),
                    ]),
                new GrammarSection(
                    "Утверждение: когда добавляется -s",
                    "В утверждении глагол меняется только с he, she, it и любым существительным, которое можно заменить на he или it.",
                    [
                        new GrammarTableBlock(
                            "Окончание -s / -es",
                            ["Глагол", "Что меняется", "Форма с he / she / it"],
                            [
                                ["work", "обычно просто + s", "works"],
                                ["watch", "после -sh, -ch, -x, -s, -o: + es", "watches"],
                                ["go", "после -o: + es", "goes"],
                                ["study", "согласная + y: y → ies", "studies"],
                                ["have", "исключение", "has"],
                            ]),
                        new GrammarExamples(
                            "Сравните I и she",
                            [
                                new("I work from home.", "Я работаю из дома."),
                                new("She works from home.", "Она работает из дома."),
                                new("They study English every day.", "Они занимаются английским каждый день."),
                                new("My sister studies English every day.", "Моя сестра занимается английским каждый день."),
                            ]),
                        new GrammarNote(
                            "Окончание -s в Present Simple ставится только на основной глагол. Если в предложении появляется "
                            + "does (в вопросе или отрицании), оно забирает это окончание себе: She likes tea → Does she like tea?"),
                    ]),
            ],
            Mistakes:
            [
                new("He go to work by bus.", "He goes to work by bus.", "С he, she, it в утверждении у глагола появляется -s."),
                new("She study English every day.", "She studies English every day.", "Согласная + y в окончании меняется на ies."),
                new("My sister have a cat.", "My sister has a cat.", "Have — исключение: с he, she, it используется has."),
                new("I am work from home.", "I work from home.", "To be не добавляется перед обычным глаголом действия: am work — ошибка."),
                new("She don't like tea.", "She doesn't like tea.", "С she используется doesn't; после него основной глагол стоит без -s."),
            ],
            Practice:
            [
                new("Anna ___ (speak) English at work.", "speaks", "Anna = she, поэтому speak получает -s."),
                new("Water ___ (boil) at 100 degrees.", "boils", "Это факт; water = it, глагол с -s."),
                new("The train ___ (leave) at nine.", "leaves", "Расписание; the train = it, leave → leaves."),
                new("My parents ___ (live) in a small town.", "live", "Parents = they, поэтому глагол без -s."),
            ],
            RelatedDecks: ["simple-sentences", "office-it", "small-talk"],
            RelatedTopics: ["to-be", "questions", "negatives"]),

        new GrammarTopic(
            Slug: "past-simple",
            Order: 3,
            NavLabel: "Past Simple",
            PageTitle: "Past Simple: правило, правильные и неправильные глаголы",
            MetaTitle: "Past Simple: правило, примеры, неправильные глаголы и упражнение",
            Description: "Past Simple для начинающих: когда используем, как прибавляется -ed, таблица неправильных глаголов, "
                + "примеры с переводом, частые ошибки и упражнение с ответами.",
            Summary: "Прошедшее простое для законченных действий: -ed у правильных глаголов и вторая форма у неправильных.",
            Lead: "Past Simple сообщает о действии, которое уже закончилось: «вчера», «на прошлой неделе», «год назад». "
                + "Сначала научитесь отличать правильные глаголы от неправильных, а затем проверьте себя на упражнении.",
            Level: "A1–A2",
            ReadingMinutes: "5 минут",
            Formula: "Кто? + глагол во второй форме (V2): worked, went, saw, was / were",
            Sections:
            [
                new GrammarSection(
                    "Когда нужен Past Simple",
                    "Главное отличие от Present Perfect: у действия есть конкретное законченное время в прошлом.",
                    [
                        new GrammarExamples(
                            "Примеры",
                            [
                                new("I worked from home yesterday.", "Вчера я работал(а) из дома."),
                                new("We went to the cinema last week.", "На прошлой неделе мы ходили в кино."),
                                new("She saw her friend on Monday.", "В понедельник она виделась с другом."),
                                new("They were at home yesterday.", "Вчера они были дома."),
                            ],
                            "Подсказки времени: yesterday, last week, two days ago, in 2020, on Monday."),
                    ]),
                new GrammarSection(
                    "Правильные глаголы: окончание -ed",
                    "У правильных глаголов вторая форма образуется от начальной прибавлением -ed. Написание иногда меняется.",
                    [
                        new GrammarList(
                            "Четыре правила написания",
                            [
                                "Обычно просто добавляем -ed: work → worked, open → opened.",
                                "Немая -e уже есть — добавляем только -d: live → lived, arrive → arrived.",
                                "Согласная + y: y меняется на i и прибавляется -ed: study → studied, try → tried.",
                                "Короткий слог с одной согласной в конце удваивает её: stop → stopped, plan → planned.",
                            ]),
                        new GrammarExamples(
                            "Как звучат формы",
                            [
                                new("I called my sister after work.", "Я позвонил(а) сестре после работы."),
                                new("They stayed at a small hotel.", "Они остановились в маленьком отеле."),
                                new("We tried the local food.", "Мы попробовали местную еду."),
                            ]),
                    ]),
                new GrammarSection(
                    "Неправильные глаголы",
                    "Их вторая форма не образуется по общему правилу. Сначала выучите самые частые глаголы, остальные будут добавляться в практике.",
                    [
                        new GrammarTableBlock(
                            "Частые неправильные глаголы",
                            ["Начальная форма", "Past Simple", "Начальная форма", "Past Simple"],
                            [
                                ["be", "was / were", "have", "had"],
                                ["go", "went", "do", "did"],
                                ["see", "saw", "come", "came"],
                                ["eat", "ate", "drink", "drank"],
                                ["take", "took", "give", "gave"],
                            ],
                            "В утверждении у глагола одна форма прошедшего времени. И don't, и didn't не нужны: He went home."),
                    ]),
            ],
            Mistakes:
            [
                new("I go to the cinema yesterday.", "I went to the cinema yesterday.", "Past Simple требует вторую форму: go → went."),
                new("She studyed all evening.", "She studied all evening.", "После согласной y меняется на i: study → studied."),
                new("We was tired after the trip.", "We were tired after the trip.", "С we, you, they используется were."),
                new("He didn't went to work.", "He didn't go to work.", "После didn't основной глагол возвращается в начальную форму."),
                new("Did you saw the film?", "Did you see the film?", "После did тоже нужна начальная форма see, а не saw."),
            ],
            Practice:
            [
                new("Yesterday I ___ (visit) my grandmother.", "visited", "Правильный глагол visit + ed."),
                new("We ___ (go) to the park after dinner.", "went", "Go — неправильный глагол, вторая форма went."),
                new("She ___ (not / sleep) well last night.", "didn't sleep", "Отрицание Past Simple: didn't + начальная форма sleep."),
                new("___ (be) you at home on Sunday?", "Were you at home on Sunday?", "В вопросе с to be форма were выходит перед you."),
            ],
            RelatedDecks: ["travel-hotel", "first-days", "simple-sentences"],
            RelatedTopics: ["to-be", "questions", "negatives"]),

        new GrammarTopic(
            Slug: "questions",
            Order: 4,
            NavLabel: "Вопросы",
            PageTitle: "Вопросы в английском: do, does, did и порядок слов",
            MetaTitle: "Вопросы в английском: do, does, did, порядок слов и примеры",
            Description: "Как строить общие и специальные вопросы в английском: помощники do, does, did, вопросы с to be, "
                + "короткие ответы, примеры с переводом и упражнение для начинающих.",
            Summary: "Вопросительное слово, помощник do / does / did или форма to be перед подлежащим — и короткие ответы.",
            Lead: "Английский вопрос не получается простым повышением интонации. Нужно перестроить предложение: "
                + "вынести помощник или форму to be перед тем, о ком спрашиваем. Разберём оба способа и специальные слова.",
            Level: "A1–A2",
            ReadingMinutes: "5 минут",
            Formula: "Помощник (do / does / did / am / is / are) + кто? + основной глагол …?",
            Sections:
            [
                new GrammarSection(
                    "Какой помощник выбрать",
                    "Смысловой глагол сам не умеет задавать вопрос. Ему нужен do, does или did; to be справляется самостоятельно.",
                    [
                        new GrammarTableBlock(
                            "Помощники в вопросах",
                            ["Время", "О ком или о чём", "Помощник", "Пример"],
                            [
                                ["Present Simple", "I / you / we / they", "do", "Do you speak English?"],
                                ["Present Simple", "he / she / it", "does", "Does she work here?"],
                                ["Past Simple", "любое лицо", "did", "Did they call you?"],
                                ["To be, сейчас", "по лицу: am / is / are", "без do", "Are you ready?"],
                            ]),
                        new GrammarExamples(
                            "Общие вопросы: ответ да или нет",
                            [
                                new("Do you speak English?", "Ты говоришь по-английски?"),
                                new("Does your brother go to school?", "Твой брат ходит в школу?"),
                                new("Did she call you yesterday?", "Она звонила тебе вчера?"),
                                new("Are you tired?", "Ты устал(а)?"),
                            ],
                            "После does и did основной глагол стоит в начальной форме: Does she like…, Did he go…"),
                    ]),
                new GrammarSection(
                    "Специальные вопросы и короткие ответы",
                    "Слова what, where, when, why, how ставятся в самом начале, а дальше порядок тот же, что в общем вопросе.",
                    [
                        new GrammarExamples(
                            "Сначала вопросительное слово",
                            [
                                new("Where do you live?", "Где ты живёшь?"),
                                new("What does he do?", "Чем он занимается?"),
                                new("Why did she leave?", "Почему она ушла?"),
                                new("How often do you study English?", "Как часто ты занимаешься английским?"),
                                new("Where is the nearest station?", "Где ближайшая станция?"),
                            ]),
                        new GrammarTableBlock(
                            "Короткие ответы",
                            ["Вопрос", "Да", "Нет"],
                            [
                                ["Are you tired?", "Yes, I am.", "No, I'm not."],
                                ["Do you speak English?", "Yes, I do.", "No, I don't."],
                                ["Does she work here?", "Yes, she does.", "No, she doesn't."],
                                ["Did they call you?", "Yes, they did.", "No, they didn't."],
                            ],
                            "В коротком ответе повторяем помощник: Yes, I do, а не просто Yes."),
                        new GrammarNote(
                            "С вопросительным словом to be ставится после него: Where is she? What is your name? "
                            + "Не переставляйте их как в русском: «Where she is?» — ошибка."),
                    ]),
            ],
            Mistakes:
            [
                new("You speak English?", "Do you speak English?", "В Present Simple для вопроса с you нужен do перед подлежащим."),
                new("Does she likes coffee?", "Does she like coffee?", "После does смысловой глагол стоит без окончания -s."),
                new("Did you went to work?", "Did you go to work?", "После did нужна начальная форма go, а не went."),
                new("Where you live?", "Where do you live?", "После where всё равно нужен помощник do."),
                new("Why she is angry?", "Why is she angry?", "В вопросе с to be форма is выходит перед подлежащим she."),
            ],
            Practice:
            [
                new("___ you like coffee?", "Do", "Present Simple, you: помощник do."),
                new("Where ___ he work?", "does", "Present Simple, he: помощник does перед подлежащим."),
                new("___ they go to the cinema yesterday?", "Did", "Past Simple: вопрос начинается с did."),
                new("___ she at home now?", "Is", "Здесь нет смыслового глагола, вопрос строится через to be."),
                new("What time ___ the shop open?", "does", "The shop = it; в Present Simple вопросу нужен does."),
            ],
            RelatedDecks: ["everyday-phrases", "first-phrases", "small-talk", "simple-sentences"],
            RelatedTopics: ["to-be", "present-simple", "past-simple", "negatives"]),

        new GrammarTopic(
            Slug: "negatives",
            Order: 5,
            NavLabel: "Отрицания",
            PageTitle: "Отрицания в английском: not, don't, doesn't, didn't",
            MetaTitle: "Отрицания в английском: don't, doesn't, didn't, am not — правило и примеры",
            Description: "Как образовать отрицание в английском: am/is/are + not, don't/doesn't/didn't, порядок слов, "
                + "сокращения, типичные ошибки и упражнение с ответами для начинающих.",
            Summary: "To be отрицается через not, смысловому глаголу нужны don't, doesn't или didn't — без двойного отрицания.",
            Lead: "Чтобы сказать «не», в английском недостаточно поставить not перед любым глаголом. "
                + "Если в предложении есть am, is, are или was, were — добавляем not к ним. Обычному глаголу нужен помощник do в нужной форме.",
            Level: "A1–A2",
            ReadingMinutes: "4 минуты",
            Formula: "Кто + am / is / are / was / were + not     Кто + do / does / did + not + глагол",
            Sections:
            [
                new GrammarSection(
                    "Отрицание с to be и с обычным глаголом",
                    "Два набора конструкций не смешиваются: to be не дружит с do, а смысловой глагол не обходится без помощника.",
                    [
                        new GrammarExamples(
                            "To be + not",
                            [
                                new("I am not tired.", "Я не устал(а). = I'm not tired."),
                                new("She is not at work today.", "Она сегодня не на работе. = She isn't at work today."),
                                new("They are not at home.", "Они не дома. = They aren't at home."),
                                new("We were not late.", "Мы не опоздали. = We weren't late."),
                            ]),
                        new GrammarTableBlock(
                            "Смысловой глагол: помощник + not",
                            ["Время и лицо", "Отрицание", "Пример"],
                            [
                                ["Present, I / you / we / they", "do not = don't", "I don't drink coffee."],
                                ["Present, he / she / it", "does not = doesn't", "She doesn't work on Sunday."],
                                ["Past, все лица", "did not = didn't", "We didn't go out yesterday."],
                            ],
                            "Помощник берёт время и лицо на себя: после doesn't и didn't основной глагол — в начальной форме без -s."),
                    ]),
                new GrammarSection(
                    "Порядок слов и частые ловушки",
                    "Not ставится после первого вспомогательного глагола, а не после подлежащего и не в конце.",
                    [
                        new GrammarList(
                            "Три проверки перед ответом",
                            [
                                "Есть am / is / are / was / were? Добавьте not прямо после них: He isn't ready.",
                                "Обычный глагол в настоящем или прошедшем? Поставьте don't, doesn't или didn't перед ним.",
                                "После doesn't или didn't глагол не меняется: She doesn't like, He didn't go.",
                            ]),
                        new GrammarExamples(
                            "В живой речи",
                            [
                                new("I don't understand.", "Я не понимаю."),
                                new("It doesn't matter.", "Это не важно."),
                                new("No worries.", "Ничего страшного. Готовая фраза, а не отрицание глагола."),
                            ]),
                        new GrammarNote(
                            "В одном предложении не должно быть двух отрицаний: «I don't know nothing» — неверно. "
                            + "Нужно «I don't know anything» или «I know nothing»."),
                    ]),
            ],
            Mistakes:
            [
                new("I not like coffee.", "I don't like coffee.", "Смысловому глаголу like нужен помощник do: do not = don't."),
                new("She doesn't likes tea.", "She doesn't like tea.", "Окончание -s уже есть у does; основной глагол остаётся без него."),
                new("He didn't went to work.", "He didn't go to work.", "После didn't используется начальная форма go."),
                new("They don't are at home.", "They aren't at home.", "To be отрицается через are not / aren't, без do."),
                new("We no have time.", "We don't have time.", "В настоящем времени с we нужно don't have."),
            ],
            Practice:
            [
                new("I ___ (not / like) coffee.", "don't like", "Present Simple, I: do not / don't + like."),
                new("She ___ (not / work) on Sundays.", "doesn't work", "She: doesn't + начальная форма work."),
                new("We ___ (not / go) out yesterday.", "didn't go", "Past Simple: didn't + начальная форма go."),
                new("He ___ (not / be) at home now.", "isn't", "To be с he в настоящем: is not / isn't."),
                new("It ___ (not / be) cold yesterday.", "wasn't", "To be с it в прошедшем: was not / wasn't."),
            ],
            RelatedDecks: ["everyday-phrases", "feelings-character", "simple-sentences", "small-talk"],
            RelatedTopics: ["to-be", "present-simple", "past-simple", "questions"]),
    ];

    private static readonly Dictionary<string, GrammarTopic> BySlug =
        Topics.ToDictionary(topic => topic.Slug, StringComparer.OrdinalIgnoreCase);

    public static GrammarTopic? Get(string slug) =>
        BySlug.TryGetValue(slug, out var topic) ? topic : null;

    public static string Path(GrammarTopic topic) => $"/grammar/{topic.Slug}";
}
