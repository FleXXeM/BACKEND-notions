# Notes Backend API

Backend API для приложения заметок с поддержкой проектов и совместной работы.

## Технологии

- Node.js
- Express.js
- SQLite
- JWT для аутентификации

## Установка

```bash
npm install
```

## Настройка

Создайте файл `.env` на основе `.env.example`:

```env
PORT=5002
JWT_SECRET=your-secret-key-change-in-production
NODE_ENV=production
FRONTEND_URL=https://your-frontend.vercel.app
```

## Запуск

### Разработка
```bash
npm run dev
```

### Продакшен
```bash
npm start
```

## API Endpoints

### Аутентификация
- `POST /api/auth/register` - Регистрация
- `POST /api/auth/login` - Вход
- `GET /api/auth/verify` - Проверка токена

### Заметки
- `GET /api/notes` - Получить все заметки
- `POST /api/notes` - Создать заметку
- `PUT /api/notes/:id` - Обновить заметку
- `DELETE /api/notes/:id` - Удалить заметку

### Проекты
- `GET /api/projects` - Получить все проекты
- `GET /api/projects/:id` - Получить проект с заметками
- `POST /api/projects` - Создать проект
- `PUT /api/projects/:id` - Обновить проект
- `DELETE /api/projects/:id` - Удалить проект

### Участники проектов
- `POST /api/projects/:projectId/members` - Добавить участника
- `GET /api/projects/:projectId/members` - Получить участников
- `DELETE /api/projects/:projectId/members/:userId` - Удалить участника

## Деплой

См. инструкцию в `DEPLOY.md` в корне проекта.
