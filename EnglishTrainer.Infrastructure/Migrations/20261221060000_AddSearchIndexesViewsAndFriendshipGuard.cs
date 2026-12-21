using EnglishTrainer.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EnglishTrainer.Infrastructure.Migrations
{
    /// <summary>
    /// Индексы под фактический поиск слов, защита дружбы от встречных дублей
    /// и read-only представления для разбора данных администратором.
    /// </summary>
    /// <remarks>
    /// Выраженческие индексы и представления намеренно созданы SQL-ом: модель
    /// EF Core их не описывает, поэтому снимок модели не меняется. Индексы
    /// закрывают ровно те условия, которые строит приложение:
    /// <c>lower(lemma) LIKE …</c> и <c>lower(text) LIKE …</c>.
    /// </remarks>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261221060000_AddSearchIndexesViewsAndFriendshipGuard")]
    public partial class AddSearchIndexesViewsAndFriendshipGuard : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                -- Поиск слова по началу написания без учёта регистра.
                CREATE INDEX ix_words_lower_lemma ON words (lower(lemma));

                -- Поиск слова по началу любого перевода без учёта регистра.
                CREATE INDEX ix_word_translations_lower_text ON word_translations (lower(text));

                -- Пара друзей неупорядочена: (A,B) и (B,A) — одна и та же связь.
                -- Направленный уникальный индекс EF от встречного дубля не защищает.
                CREATE UNIQUE INDEX ux_friendships_unordered_pair
                    ON friendships (least(requester_id, addressee_id),
                                    greatest(requester_id, addressee_id));

                ALTER TABLE friendships
                    ADD CONSTRAINT ck_friendships_requester_not_addressee
                    CHECK (requester_id <> addressee_id);

                ANALYZE words;
                ANALYZE word_translations;
                ANALYZE friendships;
                """);

            migrationBuilder.Sql(
                """
                -- Сводка для DBeaver/поддержки. Это диагностическое представление,
                -- а не источник данных для API: приложение считает свои счётчики
                -- в сервисах. Порог выученного слова (30 дней) совпадает с
                -- CardState.LearnedIntervalDays; due_now вычисляется на момент запроса.
                CREATE VIEW v_user_learning_overview AS
                SELECT u.id AS user_id,
                       u.username,
                       u.display_name,
                       (SELECT count(*)::integer FROM card_states c
                         WHERE c.user_id = u.id) AS cards_started,
                       (SELECT count(*)::integer FROM card_states c
                         WHERE c.user_id = u.id AND c.interval_days >= 30) AS learned_cards,
                       (SELECT count(*)::integer FROM card_states c
                         WHERE c.user_id = u.id AND c.due_at <= now()) AS due_now,
                       (SELECT count(*)::bigint FROM review_logs l
                         WHERE l.user_id = u.id) AS reviews_total,
                       (SELECT max(l.reviewed_at) FROM review_logs l
                         WHERE l.user_id = u.id) AS last_reviewed_at,
                       (SELECT count(*)::integer FROM daily_stats d
                         WHERE d.user_id = u.id AND d.reviewed_count > 0) AS active_days,
                       (SELECT max(d.date) FROM daily_stats d
                         WHERE d.user_id = u.id AND d.reviewed_count > 0) AS last_study_date,
                       (SELECT coalesce(sum(d.study_seconds), 0)::bigint FROM daily_stats d
                         WHERE d.user_id = u.id) AS total_study_seconds
                FROM users u;

                COMMENT ON VIEW v_user_learning_overview IS
                    'Сводка прогресса по пользователям для администратора (read-only, не для API).';

                -- Активная сессия одна на пользователя. Показываем ожидаемую и
                -- фактическую очередь: включая карточки, возвращённые после Again.
                CREATE VIEW v_active_study_sessions AS
                SELECT s.id AS session_id,
                       s.user_id,
                       u.username,
                       s.deck_id,
                       d.title AS deck_title,
                       s.started_at,
                       s.local_date,
                       count(i.id)::integer AS total_items,
                       count(i.id) FILTER (WHERE i.is_answered)::integer AS answered_items,
                       count(i.id) FILTER (WHERE NOT i.is_answered)::integer AS remaining_items,
                       s.answered_count,
                       s.correct_count,
                       round(100.0 * s.correct_count / nullif(s.answered_count, 0), 1) AS accuracy_percent
                FROM study_sessions s
                JOIN users u ON u.id = s.user_id
                LEFT JOIN decks d ON d.id = s.deck_id
                LEFT JOIN study_session_items i ON i.study_session_id = s.id
                WHERE s.status = 0
                GROUP BY s.id, u.username, d.title;

                COMMENT ON VIEW v_active_study_sessions IS
                    'Незавершённые тренировки и их очередь для разбора администратором.';

                -- Какие одноразовые токены уже можно удалять. Представление ничего
                -- не удаляет и не раскрывает сами токены — только метаданные строк.
                CREATE VIEW v_expired_auth_artifacts AS
                SELECT 'password_reset'::text AS kind, t.id, t.user_id,
                       t.expires_at, t.used_at, t.created_at
                FROM password_reset_tokens t
                WHERE t.used_at IS NOT NULL OR t.expires_at < now()
                UNION ALL
                SELECT 'telegram_link'::text AS kind, t.id, t.user_id,
                       t.expires_at, t.used_at, t.created_at
                FROM telegram_link_codes t
                WHERE t.used_at IS NOT NULL OR t.expires_at < now();

                COMMENT ON VIEW v_expired_auth_artifacts IS
                    'Использованные или просроченные токены сброса и привязки Telegram для ручной/плановой очистки.';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                DROP VIEW IF EXISTS v_expired_auth_artifacts;
                DROP VIEW IF EXISTS v_active_study_sessions;
                DROP VIEW IF EXISTS v_user_learning_overview;

                ALTER TABLE friendships
                    DROP CONSTRAINT IF EXISTS ck_friendships_requester_not_addressee;
                DROP INDEX IF EXISTS ux_friendships_unordered_pair;
                DROP INDEX IF EXISTS ix_word_translations_lower_text;
                DROP INDEX IF EXISTS ix_words_lower_lemma;
                """);
        }
    }
}
