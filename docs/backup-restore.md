# Резервное копирование и восстановление

Короткий рабочий runbook для production-стека из `docker-compose.prod.yml`.
Его нужно **периодически проверять восстановлением**, а не только читать:
резервная копия считается рабочей лишь после успешного restore.

## Что входит в комплект

| Что | Где лежит | Как копируется |
|---|---|---|
| PostgreSQL: пользователи, прогресс, ответы, колоды, достижения | том `english-trainer_postgres-data` | `pg_dump --format=custom` |
| Загруженные аватары | том `english-trainer_avatars` | tar-архив каталога `/app/wwwroot/avatars` |
| `.env`: пароль БД, `JWT_SECRET`, токен бота, почтовые секреты | корень проекта на сервере | только в защищённое хранилище секретов, не в git и не рядом с дампом в открытом виде |

База и аватары попадают в разные архивы, поэтому между ними возможна
небольшая рассинхронизация по времени. Для аватара это безопасно: запись
пользователя либо присутствует в БД и файл есть, либо пользователь загрузит
аватар заново. Критичный учебный прогресс целиком находится в PostgreSQL.

## Ориентиры хранения

Это рекомендация для небольшого сервиса, а не жёсткое требование продукта:

- снимать копию **ежедневно** (cron или systemd timer), например ночью;
- хранить минимум **7 дневных** и **4 недельных** копии;
- одну копию держать **вне сервера** (другой диск, S3-совместимое хранилище,
  restic/borg и т. п.) и шифровать её;
- ориентир **RPO — до 24 часов**, **RTO — до часа** после того, как restore
  отработан на учебном стенде; для конкретного сервиса значения уточняются;
- минимум **раз в месяц** восстанавливать свежую копию в изолированную
  тестовую среду и проверять вход, статистику и `/health/db`.

Копии содержат персональные данные и хеши паролей. Доступ к каталогу
`backups/` должен быть только у администратора (`umask 077`). Не кладите
`.env` в тот же архив или публичный bucket: секреты храните отдельно в
менеджере секретов или зашифрованном архиве.

## Создать резервную копию

Команды выполняются на сервере в каталоге проекта (`/opt/english-trainer`).
`-T` обязателен: без него `docker compose exec` подмешивает служебный вывод
и портит бинарный дамп.

```bash
cd /opt/english-trainer
set -a
. ./.env
set +a
umask 077
mkdir -p backups

stamp="$(date -u +%Y%m%dT%H%M%SZ)"

# 1. База. Формат custom позволяет проверить дамп и восстановить его
#    поверх существующей базы одной транзакцией.
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
  > "backups/db-$stamp.dump"

# 2. Аватары. Используем уже знакомый образ postgres:16-alpine, в нём есть tar.
docker run --rm \
  -v english-trainer_avatars:/data:ro \
  -v "$PWD/backups:/backups" \
  postgres:16-alpine tar -czf "/backups/avatars-$stamp.tar.gz" -C /data .

# 3. Убедиться, что архив БД читается.
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_restore --list < "backups/db-$stamp.dump" > /dev/null

ls -lh "backups/db-$stamp.dump" "backups/avatars-$stamp.tar.gz"
```

После этого скопируйте оба файла в защищённое внешнее хранилище. Если
дамп снимается при активной записи, `pg_dump` всё равно даёт согласованный
снимок одной базы; аватары архивируются отдельно.

## Восстановить на действующем сервере

Команды ниже **перезаписывают текущую базу**. Сначала проверьте путь к дампу.
Пока идёт восстановление, API и бот должны быть остановлены, иначе они могут
писать в базу и держать соединения.

```bash
cd /opt/english-trainer
set -a
. ./.env
set +a

# Укажите нужные файлы (ниже — свежий дамп по времени изменения).
dump="$(ls -1t backups/db-*.dump | head -1)"
avatar_archive="$(ls -1t backups/avatars-*.tar.gz | head -1)"

# 1. Проверить читаемость дампа до остановки сервисов.
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_restore --list < "$dump" > /dev/null

# 2. Остановить писателей. PostgreSQL продолжает работать.
docker compose -f docker-compose.prod.yml stop api bot caddy

# 3. Восстановить схему и данные. --clean удаляет старые объекты,
#    --single-transaction откатывает всё при первой ошибке.
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --clean --if-exists --no-owner --single-transaction < "$dump"

# 4. Восстановить аватары.
docker run --rm \
  -v english-trainer_avatars:/data \
  -v "$PWD/backups:/backups:ro" \
  -e ARCHIVE="/backups/$(basename "$avatar_archive")" \
  postgres:16-alpine sh -c 'rm -rf /data/* && tar -xzf "$ARCHIVE" -C /data'

# 5. Если код новее копии — применить недостающие миграции и seed.
docker compose -f docker-compose.prod.yml run --rm migrate

# 6. Вернуть сервисы и проверить оба health-эндпоинта через Caddy.
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps -a
curl -fsS "$PUBLIC_URL/health"
curl -fsS "$PUBLIC_URL/health/db"
```

Затем откройте сайт в браузере, войдите существующим пользователем и
сверьте статистику/незавершённую сессию. **Не запускайте production-smoke
на рабочей базе:** он создаёт тестового пользователя и данные. Для полной
проверки используйте отдельный учебный стенд.

## Восстановление после потери сервера или тома БД

1. Разверните код в каталог проекта на новом сервере.
2. Восстановите `.env` из защищённого хранилища секретов. На новом пустом
   томе PostgreSQL создаст роль и базу по значениям `POSTGRES_USER`,
   `POSTGRES_PASSWORD`, `POSTGRES_DB` из `.env`. Если старый том БД уцелел,
   пароль должен совпадать с уже созданной ролью. Прежний `JWT_SECRET` нужен,
   только если должны продолжать действовать ранее выданные токены входа.
3. Поднимите только PostgreSQL и дождитесь health:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --wait postgres
   ```

   `--wait` важен: без него `pg_restore` может стартовать раньше, чем новый
   контейнер PostgreSQL закончит инициализацию и станет принимать подключения.

4. Восстановите дамп и аватары командами из предыдущего раздела **без**
   остановки (сервисы api/bot ещё не запущены):

   ```bash
   set -a; . ./.env; set +a
   docker compose -f docker-compose.prod.yml exec -T postgres \
     pg_restore --list < backups/db-ВАШ-ДАМП.dump > /dev/null
   docker compose -f docker-compose.prod.yml exec -T postgres \
     pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
     --clean --if-exists --no-owner --single-transaction \
     < backups/db-ВАШ-ДАМП.dump
   docker run --rm \
     -v english-trainer_avatars:/data \
     -v "$PWD/backups:/backups:ro" \
     postgres:16-alpine sh -c \
     'rm -rf /data/* && tar -xzf /backups/avatars-ВАШ-АРХИВ.tar.gz -C /data'
   ```

   Если том аватаров создаётся этим `docker run` впервые, Docker Compose при
   следующем запуске может предупредить, что том создан не им. Это безвредно:
   том с тем же именем будет подключён, а данные останутся на месте.

5. Запустите стек с миграциями и проверьте `ps`/health:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

6. Верните DNS на сервер, дождитесь выпуска сертификата Caddy и проверьте
   `https://ваш-домен/health`, `/health/db`, вход и статистику.

Сертификаты Caddy не входят в обязательный комплект: при наличии домена
Caddy выпустит их заново. Если нужен перенос без повторного выпуска,
сохраняйте и тома `caddy-data`/`caddy-config` отдельно.

## Старые копии в формате `.sql.gz`

До перехода на custom-формат README предлагал:

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U postgres english_trainer | gzip > backup-ГГГГ-ММ-ДД.sql.gz
```

Такой plain-SQL дамп **нельзя безопасно накатить поверх существующей БД**:
он содержит `CREATE TABLE` без очистки. Его можно восстановить только в
новую пустую базу. Для этого поднимите отдельный пустой PostgreSQL (или
создайте пустую БД под другим именем), затем:

```bash
set -a; . ./.env; set +a
gzip -t backup-ГГГГ-ММ-ДД.sql.gz
gunzip -c backup-ГГГГ-ММ-ДД.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T postgres \
    psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

После успешного восстановления переключите на эту БД приложение или
переименуйте её. Новые копии делайте в custom-формате по инструкции выше:
они проверяются `pg_restore --list` и поддерживают атомарный restore.

## Автоматизация и учебное восстановление

На сервере достаточно cron/systemd timer, который:

1. запускает команды создания дампа и архива аватаров;
2. проверяет `pg_restore --list` и ненулевой размер обоих файлов;
3. копирует зашифрованные файлы вне сервера и применяет retention-политику;
4. пишет результат в журнал/мониторинг, чтобы пропуск backup был заметен.

Для учебного восстановления поднимайте **отдельный** Compose-проект с
собственными портами, томами и базой, копируйте туда свежий production-дамп
и повторяйте проверки входа/статистики. В рабочей базе restore-учение не
проводят.
