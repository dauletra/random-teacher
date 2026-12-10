# Random Teacher

Электронный журнал и инструменты урока для учителя: классы и журналы, посещаемость и оценки, случайный выбор ученика, деление на группы, рассадка по партам, таймер. Интерфейс на казахском языке.

React 19 + TypeScript + Vite, Tailwind CSS 4, Firebase (Auth + Firestore с офлайн-кэшем).

## Быстрый старт (без своего Firebase)

```bash
npm install
npm run emulators       # Auth + Firestore локально (нужна Java 21)
npm run dev:emulator    # http://localhost:5173/login?as=teacher-a
```

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | Dev-сервер с Firebase из `.env` |
| `npm run lint` | ESLint, без ошибок и предупреждений |
| `npm test` | Юнит-тесты (Vitest) |
| `npm run format` | Prettier для всего репозитория (`format:check` — только проверка) |
| `npm run test:rules` | Тесты правил Firestore в эмуляторе |
| `npm run build` | Проверка типов и production-сборка в `dist/` |

## Документация

- [`CLAUDE.md`](CLAUDE.md) — архитектура, модель данных, соглашения по коду и интерфейсу.
- [`docs/setup.md`](docs/setup.md) — свой Firebase-проект и `.env`.
- [`docs/operations.md`](docs/operations.md) — CI, деплой и откат, мониторинг, App Check, бэкапы.
- [`reviews/audit-plan-full.md`](reviews/audit-plan-full.md) — аудит кодовой базы и план работ.
