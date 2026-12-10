# Эксплуатация

Что настроено в коде и что нужно один раз включить в консолях. Всё ниже — для проекта `random-teacher`.

## Проверки (GitHub Actions)

`.github/workflows/ci.yml` запускается на каждый pull request и на push в `main`:

- **check** — `npm run lint` (ни одного предупреждения), `tsc -b`, `npm test`, сборка;
- **rules** — тесты правил Firestore в эмуляторе (`npm run test:rules`, Java 21 + firebase-tools).

Чтобы без зелёного CI нельзя было слить ветку: GitHub → Settings → Branches → правило для `main` → Require status checks → отметить оба задания.

## Мониторинг ошибок (Sentry)

Код: `src/services/monitoring.ts`. Все ошибки идут через `reportError(error, 'контекст')`; без ключа они только пишутся в консоль, и SDK не попадает в сборку.

1. Завести проект на sentry.io (платформа React), скопировать DSN.
2. В `.env` для продакшена: `VITE_SENTRY_DSN=<DSN>` и, по желанию, `VITE_APP_RELEASE=<git sha>`.
3. Пересобрать и задеплоить сайт.

Приватность: в отчёт уходят только ошибка, стек и тег контекста. Хлебные крошки выключены (в них попали бы подписи вроде «Ахметов Әли: баға»), IP, cookies, заголовки и query-строки не собираются. Не добавляйте `setUser` с почтой и Session Replay.

## App Check

Не даёт обращаться к Firestore чужим скриптам с вашим `apiKey` (он открыт в бандле).

1. Google Cloud Console → Security → reCAPTCHA → создать ключ (Website, домены `random-teacher.web.app`, `random-teacher.firebaseapp.com` и свой домен, если есть).
2. Firebase Console → App Check → приложение Web → провайдер reCAPTCHA Enterprise → вставить ключ.
3. В `.env`: `VITE_APPCHECK_SITE_KEY=<ключ>`, пересобрать, задеплоить.
4. Подождать 1–2 дня и посмотреть в App Check → Firestore метрики: доля «verified» запросов должна быть почти 100 %.
5. Только после этого: App Check → Firestore → **Enforce**. До этого шага ничего не блокируется.

Локально (`npm run dev` с ключом) SDK печатает в консоль debug-токен; его добавляют в App Check → Manage debug tokens. Эмуляторы App Check не используют.

Откат: App Check → Firestore → Unenforce (действует за минуты).

## Резервные копии Firestore

Нужен тариф Blaze. Ежедневные бэкапы встроены в Firestore, отдельный бакет не нужен:

```bash
gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14d --project=random-teacher
gcloud firestore backups list --project=random-teacher
```

Восстановление идёт в **новую** базу (текущая не перезаписывается), затем данные проверяют и при необходимости переносят:

```bash
gcloud firestore databases restore --source-backup=<путь из backups list> --destination-database=restore-YYYYMMDD --project=random-teacher
```

На тарифе Spark единственный вариант — скрипт миграции: `npm run migrate:stage1 -- --project random-teacher --apply` пишет полный JSON-бэкап в `backups/` (там персональные данные: не коммитить, не пересылать).

## Бюджет

Только для Blaze: Google Cloud Console → Billing → Budgets & alerts → бюджет на проект `random-teacher`, например 5 $ в месяц, письма на 50 %, 90 % и 100 %. Бюджет только предупреждает, расходы он не останавливает.

## Деплой

```bash
npm run build
firebase deploy --only hosting --project random-teacher          # только сайт
firebase deploy --only firestore:rules --project random-teacher  # только правила
```

Откат сайта: Firebase Console → Hosting → история релизов → Rollback, или деплой предыдущего коммита.
