namespace EnglishTrainer.Api.Content;

/// <summary>
/// Уникальные редакционные материалы для каждой системной колоды: зачем она,
/// где пригодится, типичные ошибки и небольшое упражнение. Личных колод здесь
/// нет — они создаются пользователями и получают только список слов.
/// </summary>
public static class DeckEditorialCatalog
{
    public static IReadOnlyList<DeckEditorial> All { get; } =
    [
        new(
            "starter-words",
            "Двадцать четыре первых слова для знакомства с английским: приветствие, имя, семья, дом, еда и простые действия. Колода не требует знания грамматики — из слов уже можно собрать первые фразы о себе.",
            [
                "В первый день курса или перед поездкой: поздороваться, назвать себя и рассказать о семье в двух-трёх предложениях.",
                "Когда незнакомое слово встречается в примере: вернуться в колоду и увидеть его рядом с базовой лексикой.",
                "Перед колодой «Простые предложения»: освежить местоимения и глаголы, из которых строятся целые фразы.",
            ],
            [
                new("I not understand.", "I don't understand.", "У глагола understand в Present Simple нужно отрицание don't; to be здесь не используется."),
                new("He name is Ivan.", "His name is Ivan.", "Для владельца «он» нужна притяжательная форма his, а не he."),
                new("I am like tea.", "I like tea.", "Like — обычный глагол, перед ним не ставят am."),
                new("She is my mother. She love tea.", "She is my mother. She loves tea.", "С she глагол в настоящем времени получает окончание -s."),
            ],
            new(
                "Вставьте подходящее слово или форму глагола.",
                [
                    new("Hello! My name ___ Anna.", "is", "С именем человека используется is: my name is Anna."),
                    new("I ___ from Russia.", "am", "О происхождении говорим через to be: I am from Russia."),
                    new("— Do you like tea? — Yes, I ___.", "do", "В коротком ответе повторяем помощник do."),
                ]),
            ["first-phrases", "first-days"],
            ["to-be", "present-simple"]),

        new(
            "first-phrases",
            "Готовые вежливые фразы для первых разговоров: поздороваться, представиться, попросить повторить и объяснить, что вы только учите английский. У каждой фразы есть перевод и пример, поэтому её можно использовать почти дословно.",
            [
                "При первом разговоре с человеком или в переписке: хорошее утро, знакомство и вопрос «как дела?».",
                "Если собеседник говорит быстро: «Could you repeat that, please?» и «Please speak slowly».",
                "В отеле, кафе или магазине, когда нужно понять значение незнакомой фразы и попросить помощи.",
            ],
            [
                new("What this word means?", "What does this word mean?", "В специальном вопросе нужен помощник does: what does this word mean?"),
                new("How you say this in English?", "How do you say this in English?", "После how ставим do you, затем say."),
                new("Please repeat that.", "Could you repeat that, please?", "Фраза с please понятна, но could you звучит вежливее в разговоре с незнакомым человеком."),
                new("I am fine, thank. How about you?", "I'm fine, thank you. How about you?", "В благодарности нужны оба слова: thank you."),
            ],
            new(
                "Дополните фразу: вспомните глагол или форму, которая уже есть в колоде.",
                [
                    new("Good morning! How ___ you?", "are", "Приветствие «How are you?» строится с are."),
                    new("Could you ___ that, please?", "repeat", "После could you основной глагол стоит в начальной форме: repeat."),
                    new("How do you ___ this in English?", "say", "Спрашиваем, как сказать слово: how do you say this in English?"),
                ]),
            ["everyday-phrases", "small-talk"],
            ["to-be", "questions"]),

        new(
            "everyday-phrases",
            "Короткие формулы для повседневного общения: извиниться, попросить об услуге, согласиться, отказаться и уточнить сказанное. Здесь важнее не дословный перевод, а уместная вежливость: «Could you help me?» звучит мягче, чем прямое требование.",
            [
                "Вежливо обратиться к прохожему или сотруднику: Excuse me, could you help me?",
                "Выразить сомнение или несогласие без резкости: I'm not sure, maybe / I'd rather not.",
                "Поддержать разговор и попросить уточнить: Sounds good. What do you mean?",
            ],
            [
                new("I am agree with you.", "I agree with you.", "Agree — глагол, поэтому в настоящем времени обходится без am."),
                new("Could you helping me?", "Could you help me?", "После could you нужен начальный глагол help, а не -ing."),
                new("Would you mind to wait?", "Would you mind waiting?", "После would you mind используется форма на -ing: waiting."),
                new("I am sorry, I not understand.", "I'm sorry, I don't understand.", "В Present Simple с I нужно отрицание don't; после него глагол understand стоит в начальной форме."),
            ],
            new(
                "Выберите вежливую форму. В каждом ответе одно подходящее слово.",
                [
                    new("Excuse me, ___ you help me?", "could", "Could you help me? — вежливая просьба."),
                    new("Would you mind ___ (wait) a moment?", "waiting", "После would you mind нужен глагол с -ing."),
                    new("I'm sorry, I ___ (not / understand).", "don't understand", "Present Simple с I: do not / don't + understand."),
                ]),
            ["small-talk", "feelings-character"],
            ["negatives", "questions"]),

        new(
            "small-talk",
            "Фразы для лёгкого разговора за пределами учебных диалогов: представиться, спросить о работе и свободном времени, пригласить куда-то и мягко отказаться. Колода тренирует естественные связки вроде «How was your weekend?» и «Let's meet up».",
            [
                "Начать разговор с коллегой или соседом после выходных: How was your weekend?",
                "Познакомиться ближе: рассказать о хобби, спросить «What do you do?» и найти общую тему.",
                "Пригласить на встречу или ответить на приглашение: Would you like to come over? — I'd love to.",
            ],
            [
                new("I am interested on photography.", "I'm interested in photography.", "После interested используется предлог in: interested in photography."),
                new("Let's meet up at Friday.", "Let's meet up on Friday.", "С днями недели используется on: on Friday."),
                new("Do you want come to my place?", "Do you want to come to my place?", "После want перед действием ставим to: want to come."),
                new("What do you do? — I am work in IT.", "What do you do? — I work in IT.", "В ответе о профессии достаточно обычного глагола work без am."),
            ],
            new(
                "Завершите естественную реплику для разговора.",
                [
                    new("I'm interested ___ photography.", "in", "Интерес к теме обозначается предлогом in."),
                    new("Would you like ___ (come) to the cinema?", "to come", "Would you like to come…? — приглашение."),
                    new("How ___ your weekend?", "was", "О прошедших выходных спрашиваем с was: How was your weekend?"),
                ]),
            ["everyday-phrases", "feelings-character"],
            ["questions", "present-simple"]),

        new(
            "first-days",
            "Слова для первых часов в новой стране или городе: аэропорт, паспортный контроль, багаж, посадка, цена, направление и просьба о помощи. Колода закрывает самые срочные ситуации, когда переводчик не под рукой.",
            [
                "В аэропорту: найти gate, показать boarding pass, получить багаж и пройти очередь.",
                "По дороге к жилью: спросить цену билета, адрес, направление и сказать, что вы не понимаете.",
                "В кафе или магазине в первый день: «How much does it cost?», «Can I pay by card?» и попросить помощь.",
            ],
            [
                new("How much it costs?", "How much does it cost?", "В вопросе о цене нужен помощник does: how much does it cost?"),
                new("Where is nearest bus stop?", "Where is the nearest bus stop?", "Перед превосходной степенью с the в английском стоит определённый артикль: the nearest bus stop."),
                new("I go to the airport yesterday.", "I went to the airport yesterday.", "Вчера — Past Simple, поэтому go меняется на went."),
                new("Could you help to me?", "Could you help me?", "Help — переходный глагол: help me, без to."),
            ],
            new(
                "Опирайтесь на фразы, которые пригодятся в аэропорту и в городе.",
                [
                    new("How much ___ it cost?", "does", "В Present Simple вопрос о цене строится с does."),
                    new("Where ___ the nearest station?", "is", "The station — единственное число; в вопросе to be выходит перед подлежащим."),
                    new("Could you help ___, please?", "me", "После help нужна форма me, а не I: help me."),
                ]),
            ["city-transport", "travel-hotel"],
            ["to-be", "questions"]),

        new(
            "city-transport",
            "Как объясниться в транспорте: виды транспорта, билеты, остановки, направление и дорожные ситуации. Слова сгруппированы вокруг одного маршрута: выбрать вид транспорта, купить билет, найти платформу и выйти на нужной остановке.",
            [
                "Спланировать поездку по городу: сравнить bus, tram и metro, спросить how do I get there?",
                "На вокзале или остановке: найти platform, schedule, direction и купить ticket.",
                "В пути: не пропустить нужную остановку, спросить «Where is the nearest station?» и объяснить, что вы заблудились.",
            ],
            [
                new("I go by foot to work.", "I go to work on foot.", "Пешком — on foot; также можно сказать I walk to work."),
                new("I am waiting the bus.", "I am waiting for the bus.", "Wait в значении «ждать транспорт» требует предлога for: wait for the bus."),
                new("How I can get to the station?", "How can I get to the station?", "В вопросе после how помощник can ставится перед подлежащим I."),
                new("Get off on next stop.", "Get off at the next stop.", "Выходить на остановке — get off at the stop; перед next нужен the."),
            ],
            new(
                "Соберите инструкции для поездки на метро и автобусе.",
                [
                    new("We need to get ___ at the next stop.", "off", "Get off — выходить из транспорта."),
                    new("The train ___ (leave) from platform two.", "leaves", "The train = it; в утверждении Present Simple глагол получает -s."),
                    new("Could you tell me where the nearest metro ___?", "is", "В вопросе с where to be ставится после where перед подлежащим."),
                ]),
            ["first-days", "travel-hotel"],
            ["questions", "present-simple"]),

        new(
            "travel-hotel",
            "Английский для поездки от бронирования до возвращения: рейс, багаж, стойка регистрации, отель, экскурсии и решение проблем. Это продолжение «Первых дней»: здесь больше деталей и ситуаций, где нужно уточнить время, цену или задержку.",
            [
                "Забронировать жильё и заселиться: booking, check-in, reception, room service.",
                "В аэропорту: flight, arrival, departure, gate, delay, boarding pass, lost luggage.",
                "На отдыхе: excursion, sightseeing, landmark, guide, resort; время выезда уточняйте фразой «What time is check-out?».",
            ],
            [
                new("I have a booking on your hotel.", "I have a booking at your hotel.", "О месте бронирования говорим at the hotel, at the restaurant."),
                new("I've lost my luggages.", "I've lost my luggage.", "Luggage — неисчисляемое существительное, множественного числа luggages нет."),
                new("We arrived to London late.", "We arrived in London late.", "Arrive in — для городов и стран, arrive at — для здания или места: arrived at the hotel."),
                new("What time is check out?", "What time is check-out?", "Check-out как время выезда пишется через дефис и является существительным."),
            ],
            new(
                "Представьте, что вы только что приехали в отель и разбираетесь с бронью.",
                [
                    new("I have a booking ___ your hotel.", "at", "At your hotel — в вашем отеле."),
                    new("What time is check-___?", "out", "Check-out — время, когда нужно освободить номер."),
                    new("We arrived ___ London late at night.", "in", "С городом используем arrive in London."),
                ]),
            ["first-days", "city-transport"],
            ["past-simple", "questions"]),

        new(
            "bank-documents",
            "Слова для официальных ситуаций: открыть счёт, снять наличные, оплатить налог или продлить документ. Многие сочетания фиксированные — open an account, apply for a visa, pay a fee, — поэтому учите слово сразу с глаголом и предлогом.",
            [
                "В банке: account, withdraw, transfer, fee, exchange rate, proof of address.",
                "С документами: passport, visa, residence permit, renew, expire, valid, application.",
                "С налогами и страховкой: tax return, insurance, utility bill, fine, mortgage.",
            ],
            [
                new("I need open a bank account.", "I need to open a bank account.", "После need перед действием нужен to: need to open."),
                new("My passport is valid to June.", "My passport is valid until June.", "Valid until — действует до указанного срока."),
                new("I want withdraw some money.", "I want to withdraw some money.", "Want to do something: want to withdraw."),
                new("I have an appointment in the bank.", "I have an appointment at the bank.", "О встрече в учреждении говорим at the bank, at the office."),
            ],
            new(
                "Помогите человеку в банке: вставьте предлог или частицу to.",
                [
                    new("I'd like to ___ some cash.", "withdraw", "Withdraw cash — снять наличные со счёта."),
                    new("My visa is valid ___ December.", "until", "Действует до декабря — valid until December."),
                    new("I need ___ renew my passport.", "to", "Need to renew — нужно продлить."),
                ]),
            ["housing", "money-shopping"],
            ["questions", "present-simple"]),

        new(
            "healthcare",
            "Слова для разговора о самочувствии и визита к врачу: описать симптом, записаться на приём, купить лекарство, понять дозировку и страховку. Главное здесь — не стесняться простых описаний: «I have a headache» уже понятно врачу.",
            [
                "Позвонить в клинику: make an appointment, symptom, doctor, nurse, blood test.",
                "В аптеке: medicine, pill, dose, side effect, prescription, pharmacy.",
                "В срочной ситуации: pain, fever, allergy, rash, dizzy, emergency, insurance.",
            ],
            [
                new("I need make an appointment.", "I need to make an appointment.", "После need нужна частица to перед глаголом make."),
                new("She is allergic on penicillin.", "She is allergic to penicillin.", "Allergic to — аллергия на что-то, предлог to."),
                new("I have a fever since yesterday.", "I have had a fever since yesterday.", "С since и длящимся состоянием нужен Present Perfect: have had."),
                new("My pain in the head is strong.", "I have a bad headache.", "Естественнее сказать I have a bad headache, а не буквально «сильная боль в голове»."),
            ],
            new(
                "Восстановите вопросы и фразы для записи к врачу.",
                [
                    new("I need ___ make an appointment.", "to", "Need to + глагол: need to make."),
                    new("She is allergic ___ penicillin.", "to", "Allergic to penicillin — аллергия на пенициллин."),
                    new("I have ___ sore throat.", "a", "Sore throat — исчисляемое сочетание: a sore throat."),
                ]),
            ["feelings-character", "bank-documents"],
            ["questions", "to-be"]),

        new(
            "home-appliances",
            "Бытовая техника и мелкий ремонт: назвать прибор, описать поломку, вызвать мастера и объяснить, что именно не работает. Слова пригодятся сразу, а простые конструкции «It doesn't work» и «It needs replacing» позволяют не растеряться в разговоре.",
            [
                "Дома что-то сломалось: broken, leak, clog, it doesn't work, call a technician.",
                "Стирка и уборка: washing machine, vacuum cleaner, dishwasher, detergent, dust, mop.",
                "Ремонт и гарантия: plumber, electrician, warranty, instruction, socket, switch.",
            ],
            [
                new("The socket don't work.", "The socket doesn't work.", "The socket = it, поэтому отрицание doesn't work."),
                new("I need repair my washing machine.", "I need to repair my washing machine.", "Need to repair: после need перед действием стоит to."),
                new("Can you fix it to me?", "Can you fix it for me?", "Do something for someone: fix it for me."),
                new("My fridge is broken down.", "My fridge is broken.", "О сломанном приборе естественнее сказать is broken; broke down чаще о машине или механизме в движении."),
            ],
            new(
                "В квартире сломалась техника. Что вы скажете мастеру?",
                [
                    new("The socket ___ (not / work).", "doesn't work", "The socket = it; отрицание в Present Simple: doesn't work."),
                    new("We need to call a ___ to fix the leak.", "plumber", "Протечку и краны чинит plumber — сантехник."),
                    new("Could you fix it ___ me?", "for", "For me — для меня; fix it for me."),
                ]),
            ["housing", "family-school"],
            ["present-simple", "negatives"]),

        new(
            "housing",
            "Аренда жилья и быт: осмотреть квартиру, обсудить договор и залог, оплатить коммунальные услуги и объяснить landlord проблему. Названия бытовых проблем — damp, noisy, leak, heating doesn't work — особенно полезны при переезде.",
            [
                "Снять квартиру: rent, landlord, tenant, lease, deposit, furnished, how much is the rent?",
                "Заселиться и обустроиться: move in, neighbours, utilities, furniture, heating, electricity.",
                "Сообщить о проблеме: leak, damp, noisy, the heating doesn't work, call a plumber.",
            ],
            [
                new("How much the rent?", "How much is the rent?", "В вопросе о цене нужен глагол is: how much is the rent?"),
                new("The heating doesn't working.", "The heating doesn't work.", "После doesn't используется начальная форма work."),
                new("I live in the third floor.", "I live on the third floor.", "Этаж в английском обозначается on: on the third floor."),
                new("The landlord spoke me about the deposit.", "The landlord spoke to me about the deposit.", "Speak to someone — разговаривать с кем-то; speak me без to неверно."),
            ],
            new(
                "Вы осматриваете съёмную квартиру и обсуждаете бытовые вопросы.",
                [
                    new("How much ___ the rent?", "is", "Вопрос о цене с существительным the rent строится через is."),
                    new("I live ___ the third floor.", "on", "С этажом используется предлог on."),
                    new("The heating ___ (not / work).", "doesn't work", "The heating = it; отрицание в Present Simple: doesn't work."),
                ]),
            ["home-appliances", "bank-documents"],
            ["present-simple", "questions"]),

        new(
            "family-school",
            "Семья, детский сад, школа и домашние дела: познакомиться с учителем, обсудить расписание и оценки, записать ребёнка на занятие и договориться о бытовых поручениях. Часть слов связана с бытом рядом с домом — соседями, ремонтом и продуктами.",
            [
                "Первый разговор в школе или детском саду: teacher, homework, lesson, timetable, parent-teacher meeting, uniform.",
                "Организовать день ребёнка: kindergarten, primary school, playground, babysitter, backpack.",
                "Домашние дела и переезд: chores, groceries, repair, fix, move in, neighbour, rent.",
            ],
            [
                new("My daughter go to kindergarten.", "My daughter goes to kindergarten.", "My daughter = she, поэтому в Present Simple go меняется на goes."),
                new("We have many homeworks today.", "We have a lot of homework today.", "Homework неисчисляемое: формы homeworks нет."),
                new("I must pick up my son from the school.", "I must pick up my son from school.", "Со словом school без конкретного здания артикль не нужен: from school."),
                new("The parent-teacher meeting is at Friday.", "The parent-teacher meeting is on Friday.", "С днём недели используется on Friday."),
            ],
            new(
                "Расскажите о школе и домашних обязанностях без типичных ошибок.",
                [
                    new("My son ___ (go) to primary school.", "goes", "My son = he; Present Simple: goes."),
                    new("We have a lot of ___ (homework) today.", "homework", "Homework неисчисляемое, без окончания -s."),
                    new("The meeting is ___ Friday at five.", "on", "С днём недели используется on."),
                ]),
            ["home-appliances", "study-education"],
            ["present-simple", "questions"]),

        new(
            "feelings-character",
            "Эмоции и описание людей: сказать, что вы устали или рады, что вас беспокоит и как вы относитесь к ситуации. Учите пары вроде bored/boring и worried/worrying вместе с короткими фразами «I'm tired», «It bothers me», «I don't care».",
            [
                "Ответить на «How are you?» точнее, чем fine: excited, tired, anxious, relaxed, proud.",
                "Описать характер коллеги или друга: reliable, generous, shy, stubborn, absent-minded.",
                "Обсудить отношение к ситуации: It bothers me. / I don't care. / I'm worried about it.",
            ],
            [
                new("I am very boring at the party.", "I am very bored at the party.", "Bored — мне скучно, испытываю скуку; boring — скучный, каким кажется что-то."),
                new("This is an interested book.", "This is an interesting book.", "Interesting описывает книгу; interested — того, кому интересно."),
                new("I feel myself tired.", "I feel tired.", "Feel не требует возвратного myself: I feel tired."),
                new("He is very reliable person.", "He is a very reliable person.", "Перед описанием человека в единственном числе нужен артикль a: a reliable person."),
            ],
            new(
                "Подберите форму эмоции: -ed о человеке, -ing о том, что вызывает чувство.",
                [
                    new("I'm ___ (bore) with this film.", "bored", "Я испытываю скуку: bored."),
                    new("It is an ___ (interest) idea.", "interesting", "Идея вызывает интерес: interesting."),
                    new("She feels ___ (worry) about the exam.", "worried", "Она испытывает беспокойство: worried."),
                ]),
            ["everyday-phrases", "small-talk"],
            ["to-be", "present-simple"]),

        new(
            "phone-internet",
            "Связь, тарифы и приложения: пополнить счёт, подключиться к Wi-Fi, сбросить пароль и обратиться в поддержку. Колода поможет объяснить проблему простыми словами, даже если телефон показывает «No signal» или приложение не запускается.",
            [
                "Мобильная связь: SIM card, tariff, roaming, top up, signal, data, charge, subscription.",
                "Интернет и Wi-Fi: connection, password, how to connect to Wi-Fi, reset the password, network.",
                "Приложение и аккаунт: download, install, update, log in, username, notification, support.",
            ],
            [
                new("I want top up my phone.", "I want to top up my phone.", "Want to top up: после want перед действием нужен to."),
                new("I need reset my password.", "I need to reset my password.", "Need to reset: частица to обязательна."),
                new("The app doesn't works.", "The app doesn't work.", "После doesn't основной глагол стоит в начальной форме work."),
                new("I can't connect wifi.", "I can't connect to Wi-Fi.", "Connect to a network: подключиться к Wi-Fi — connect to Wi-Fi."),
            ],
            new(
                "Телефон не работает как надо. Объясните проблему поддержке.",
                [
                    new("I need to ___ up my phone.", "top", "Top up — пополнить баланс."),
                    new("I forgot my password and need to ___ it.", "reset", "Reset the password — сбросить пароль."),
                    new("The app doesn't ___ on my phone.", "work", "После doesn't нужен начальный глагол work."),
                ]),
            ["office-it", "money-shopping"],
            ["questions", "negatives"]),

        new(
            "office-it",
            "Рабочие будни команды: созвоны, задачи, сроки, релизы, код-ревью и блокеры. Лексика пригодится в standup, переписке и на встречах; фразы вроде «I'll send the link» и «We need to clarify the details» можно использовать почти целиком.",
            [
                "Утренний standup: рассказать о task, blocker, sprint и deadline.",
                "Работа над продуктом: release, bug, testing, requirement, code review, deploy, approve.",
                "Договорённости с коллегами: let's sync, briefly, i'll send the link, we need to clarify the details.",
            ],
            [
                new("It depends of the client.", "It depends on the client.", "Depend в значении «зависеть» требует on: depends on the client."),
                new("We need discuss this blocker.", "We need to discuss this blocker.", "Need to discuss: нужна частица to."),
                new("Could you give me a feedback?", "Could you give me some feedback?", "Feedback неисчисляемое: some feedback или a piece of feedback."),
                new("The release is planned on Monday.", "The release is planned for Monday.", "Планировать на дату — planned for Monday."),
            ],
            new(
                "Короткие рабочие реплики для созвона.",
                [
                    new("It depends ___ the client's approval.", "on", "Depend on — зависеть от."),
                    new("We need ___ discuss this blocker.", "to", "Need to discuss."),
                    new("Could you give me ___ feedback?", "some", "Feedback неисчисляемое; в утвердительной просьбе используем some."),
                ]),
            ["phone-internet", "study-education"],
            ["present-simple", "questions"]),

        new(
            "money-shopping",
            "Покупки, цена и оплата: спросить стоимость, примерить вещь, оплатить картой или наличными, вернуть товар и обсудить гарантию. Слова расположены вокруг одной ситуации — от витрины до кассы и возврата, поэтому их легко разыгрывать в диалоге.",
            [
                "В магазине одежды: size, fitting room, try on, discount, sale, how much is it?",
                "На кассе: checkout, card, cash, receipt, total, queue.",
                "Если товар не подошёл: refund, exchange, warranty, delivery, return this.",
            ],
            [
                new("How much it costs?", "How much does it cost?", "В вопросе о цене нужен помощник does: how much does it cost?"),
                new("Can I pay by cash?", "Can I pay in cash?", "Оплата наличными — pay in cash; картой — pay by card."),
                new("The price is too much expensive.", "The price is too high. / It is too expensive.", "Скажите «price is high» или «it is expensive», но не «too much expensive»."),
                new("I want return this jacket.", "I want to return this jacket.", "Want to return: перед действием нужен to."),
            ],
            new(
                "Вы в магазине: выберите слово или грамматическую форму.",
                [
                    new("How much ___ it cost?", "does", "В Present Simple с подлежащим it вопрос требует does: how much does it cost?"),
                    new("Can I pay ___ cash?", "in", "Оплата наличными — pay in cash."),
                    new("I'd like to try ___ this jacket.", "on", "Try on clothes — примерить одежду."),
                ]),
            ["food-shopping", "bank-documents"],
            ["questions", "negatives"]),

        new(
            "weather-time",
            "Погода, время и даты: объяснить, что на улице, понять прогноз и договориться о сроке. Здесь много парных прилагательных и устойчивых выражений — sunny, cloudy, freezing, in a week, on time, — которые нельзя переводить слово в слово.",
            [
                "Поговорить о погоде: forecast, thunderstorm, fog, frost, thaw, humidity, drizzle, breeze.",
                "Обсудить сезон и время суток: spring, summer, autumn, winter, dawn, sunrise, sunset.",
                "Договориться о сроке: in a week, on time, postpone, reschedule, deadline, weekday, weekend.",
            ],
            [
                new("It is very wind today.", "It is very windy today.", "Погода описывается прилагательным windy, а не существительным wind."),
                new("In next week I will call you.", "Next week I will call you.", "С next week, today, tomorrow предлог in не нужен."),
                new("The meeting was postponed on Friday.", "The meeting was postponed until Friday.", "Перенести на срок — postpone until Friday."),
                new("I will finish it after two days.", "I will finish it in two days.", "«Через два дня» — in two days; after two days значит после некоторого периода."),
            ],
            new(
                "Вставьте форму погодного прилагательного или нужный предлог.",
                [
                    new("I will call you ___ a week.", "in", "«Через неделю» — in a week."),
                    new("The meeting was postponed ___ Friday.", "until", "Перенос на срок: postponed until Friday."),
                    new("It was cold and ___ (wind) yesterday.", "windy", "Прилагательное о погоде от wind: windy."),
                ]),
            ["travel-hotel", "small-talk"],
            ["present-simple", "past-simple"]),

        new(
            "study-education",
            "Учёба и образование: записаться на курс, посещать занятия, готовиться к экзамену и говорить о прогрессе. Полезны не только термины course, lecture, exam, но и глаголы practice, revise, memorise, graduate — их лучше сразу использовать в коротких фразах.",
            [
                "Записаться на курс: sign up for a course, tutor, lecture, seminar, assignment, deadline.",
                "Готовиться к экзамену: revise the material, take notes, exam, grade, credit, pass an exam.",
                "Рассказать о прогрессе: fluency, fluent, pronunciation, practice, certificate, scholarship.",
            ],
            [
                new("I need improve my English.", "I need to improve my English.", "После need перед глаголом действия нужен to."),
                new("I made an English exam yesterday.", "I took an English exam yesterday.", "Экзамен сдают/проходят — take an exam; make здесь не подходит."),
                new("I have a good progress.", "I have made good progress.", "Progress неисчисляемое: без артикля a; естественно сказать make good progress."),
                new("I am learn English every day.", "I am learning English every day.", "«Я учусь каждый день» можно сказать I learn/I'm learning, но не I am learn: нужна форма -ing или present simple."),
            ],
            new(
                "Расскажите о курсе и подготовке к экзамену.",
                [
                    new("I want to sign ___ for a course.", "up", "Sign up for a course — записаться на курс."),
                    new("I passed the exam and got a good ___.", "grade", "Оценка за экзамен — grade."),
                    new("You need to ___ (revise) the material before the test.", "revise", "Revise the material — повторить материал."),
                ]),
            ["office-it", "family-school"],
            ["present-simple", "past-simple"]),

        new(
            "job-interview",
            "Поиск работы и собеседование: резюме, опыт, навыки, зарплата, условия и испытательный срок. Вместо заучивания отдельных слов тренируйте готовые связки: apply for a vacancy, responsible for, work as a manager, look for a job.",
            [
                "Откликнуться на вакансию: apply for, vacancy, cover letter, CV, qualification, reference.",
                "На собеседовании: interview, experience, skill, salary, candidate, employer, hire.",
                "Обсудить условия: probation period, contract, full-time, part-time, overtime, benefits, negotiate.",
            ],
            [
                new("I am looking a job.", "I am looking for a job.", "Look for a job — искать работу; без предлога for фраза неполная."),
                new("I am interested to the vacancy.", "I am interested in the vacancy.", "Interested in — заинтересован в чём-то."),
                new("She is responsible of the project.", "She is responsible for the project.", "Responsible for — ответственный за проект."),
                new("He works like a manager.", "He works as a manager.", "Work as a manager — работать в должности менеджера; like значит «как/похож»."),
            ],
            new(
                "Вы готовите ответы о работе и опыте.",
                [
                    new("I have three years of ___ in customer support.", "experience", "Опыт работы — experience; после of артикль не нужен: years of experience."),
                    new("I am interested ___ the vacancy.", "in", "Interested in the vacancy."),
                    new("She works ___ a project manager.", "as", "Work as + должность: as a project manager."),
                ]),
            ["office-it", "study-education"],
            ["past-simple", "questions"]),

        new(
            "food-shopping",
            "Продукты, покупки и еда: от списка и отдела в магазине до кассы, срока годности и способа приготовления. Слова связаны одним походом в магазин, поэтому их удобно запоминать сценарием: выбрать продукты, оплатить, приготовить блюдо и попросить счёт в кафе.",
            [
                "В супермаркете: groceries, bread, milk, cheese, vegetables, fruit, meat, aisle, basket, trolley.",
                "На кассе: checkout, cashier, receipt, discount, queue, expiry date, fresh, frozen.",
                "На кухне и в кафе: fry, boil, chop, bake, portion, menu, bill, order, delicious, taste.",
            ],
            [
                new("I need buy some bread.", "I need to buy some bread.", "После need перед действием нужна частица to: need to buy."),
                new("How much is these apples?", "How much are these apples?", "These apples — множественное число, поэтому нужен глагол are."),
                new("I would like a bread, please.", "I'd like some bread, please.", "Bread неисчисляемое: some bread или a loaf of bread, но не a bread."),
                new("The food is expired date.", "The food is past its expiry date.", "Естественная фраза о сроке годности: past its expiry date."),
            ],
            new(
                "Выбираете продукты в магазине. Вставьте слово или форму.",
                [
                    new("I'd like ___ bread, please.", "some", "Перед неисчисляемым bread в просьбе используем some."),
                    new("How much ___ these apples?", "are", "These apples — множественное число; нужен are."),
                    new("The milk is past its ___ date.", "expiry", "Expiry date — срок годности."),
                ]),
            ["money-shopping", "healthcare"],
            ["present-simple", "negatives"]),

        new(
            "simple-sentences",
            "Тридцать коротких предложений о себе, семье и распорядке дня. Это мост от отдельных слов к связной речи: в колоде уже готовы правильные формы am/is/are, have/has, глаголы с -s и простые вопросы, поэтому фразы можно сразу менять под себя.",
            [
                "Рассказать о себе и семье: I am a student. My family is small. I have a brother.",
                "Описать обычный день: I get up at seven. I drink coffee every morning. I go to work by bus.",
                "Ответить на простые вопросы: Where do you live? Do you want to go for a walk?",
            ],
            [
                new("She go to school.", "She goes to school.", "She — третье лицо единственного числа; в Present Simple глагол получает -s."),
                new("My father work in a bank.", "My father works in a bank.", "My father = he, поэтому work → works."),
                new("I am go to work by bus.", "I go to work by bus.", "Перед смысловым глаголом go в Present Simple не ставят am."),
                new("My mother is a teacher? — Where she works?", "My mother is a teacher. — Where does she work?", "В специальном вопросе нужен помощник does: where does she work?"),
            ],
            new(
                "Расскажите о своей семье и дне, подставляя правильные формы.",
                [
                    new("My mother ___ (be) a teacher.", "is", "My mother = she, поэтому to be → is."),
                    new("She ___ (like) tea.", "likes", "She likes tea: в утверждении Present Simple добавляем -s."),
                    new("I ___ (get up) at seven every day.", "get up", "С I форма глагола начальная: I get up."),
                ]),
            ["starter-words", "study-education"],
            ["to-be", "present-simple"]),
    ];

    private static readonly Dictionary<string, DeckEditorial> BySlug =
        All.ToDictionary(item => item.Slug, StringComparer.Ordinal);

    private static readonly Dictionary<string, string> Titles = new(StringComparer.Ordinal)
    {
        ["starter-words"] = "Первые слова",
        ["first-phrases"] = "Первые фразы",
        ["everyday-phrases"] = "Повседневные фразы",
        ["small-talk"] = "Знакомство и общение",
        ["first-days"] = "Первые дни",
        ["city-transport"] = "Город и транспорт",
        ["travel-hotel"] = "Путешествия и отель",
        ["bank-documents"] = "Банк и документы",
        ["healthcare"] = "Медицина",
        ["home-appliances"] = "Дом и техника",
        ["housing"] = "Жильё",
        ["family-school"] = "Быт и школа",
        ["feelings-character"] = "Эмоции и характер",
        ["phone-internet"] = "Телефон и интернет",
        ["office-it"] = "Офис и IT",
        ["money-shopping"] = "Деньги и покупки",
        ["weather-time"] = "Погода и время",
        ["study-education"] = "Учёба и образование",
        ["job-interview"] = "Работа и собеседование",
        ["food-shopping"] = "Еда и покупки",
        ["simple-sentences"] = "Простые предложения",
    };

    public static DeckEditorial? Get(string slug) =>
        BySlug.TryGetValue(slug, out var editorial) ? editorial : null;

    public static string Title(string slug) =>
        Titles.TryGetValue(slug, out var title) ? title : slug;
}
