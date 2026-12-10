# Настройка нового окружения

Для работы над кодом Firebase не нужен: `npm run emulators` + `npm run dev:emulator` поднимают всё локально (см. `CLAUDE.md`). Этот файл — для своего Firebase-проекта.

## 1. Проект Firebase

1. [Firebase Console](https://console.firebase.google.com/) → Add project. Google Analytics не нужен.
2. Project settings → Your apps → Web `</>` → зарегистрировать приложение и скопировать `firebaseConfig`.
3. Authentication → Sign-in method → **Google** → Enable.
4. Authentication → Settings → Authorized domains: `localhost` есть по умолчанию, добавить свой домен, если он будет.
5. Firestore Database → Create database (production mode; правила зальём из репозитория).

## 2. `.env`

Скопировать `.env.example` в `.env` и заполнить из `firebaseConfig`:

| Переменная | Поле `firebaseConfig` |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

После изменения `.env` перезапустить `npm run dev`.

Открыть dev-сервер с телефона в локальной сети или через туннель: перечислить хосты через запятую в `DEV_ALLOWED_HOSTS` в `.env.local` (например `192.168.1.10,my-tunnel.ngrok-free.dev`). В браузер эта переменная не попадает.

## 3. Правила и хостинг

```bash
npm install -g firebase-tools
firebase login
firebase use --add            # выбрать проект, alias default
firebase deploy --only firestore:rules
npm run build && firebase deploy --only hosting
```

`firebase.json` уже настроен: `dist` как public, rewrite всех путей на `index.html` (SPA).

## Частые ошибки

- `auth/configuration-not-found` — нет `.env` или переменные без префикса `VITE_`; перезапустить dev-сервер.
- `auth/unauthorized-domain` — домен не добавлен в Authorized domains.
- `Missing or insufficient permissions` — не задеплоены правила (`firebase deploy --only firestore:rules`) или запрос без фильтра `teacherId` (см. «Модель данных и правила» в `CLAUDE.md`).
- Белый экран после деплоя — нет rewrite на `index.html` в `firebase.json`.
