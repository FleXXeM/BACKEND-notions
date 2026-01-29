const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

// CORS настройки для продакшена
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://notes-frontend-7f8.pages.dev', // Cloudflare Pages
  process.env.FRONTEND_URL
].filter(Boolean); // Убираем undefined значения

// Добавляем поддержку Cloudflare Pages доменов
allowedOrigins.push(/^https:\/\/.*\.pages\.dev$/);

// Добавляем поддержку Railway доменов
allowedOrigins.push(/^https:\/\/.*\.up\.railway\.app$/);

const corsOptions = {
  origin: (origin, callback) => {
    // Разрешаем запросы без origin (например, Postman, мобильные приложения)
    if (!origin) return callback(null, true);
    
    // Проверяем, есть ли origin в списке разрешенных
    const isAllowed = allowedOrigins.some(allowedOrigin => {
      if (typeof allowedOrigin === 'string') {
        return origin === allowedOrigin;
      }
      if (allowedOrigin instanceof RegExp) {
        return allowedOrigin.test(origin);
      }
      return false;
    });
    
    if (isAllowed || allowedOrigins.length === 0) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
app.use(express.json());

const db = require('./db');
const authRoutes = require('./src/routes/auth');
const notesRoutes = require('./src/routes/notes');
const projectsRoutes = require('./src/routes/projects');
const projectMembersRoutes = require('./src/routes/projectMembers');
const foldersRoutes = require('./src/routes/folders');
const folderMembersRoutes = require('./src/routes/folderMembers');
const usersRoutes = require('./src/routes/users');

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/projects', projectMembersRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/folders', folderMembersRoutes);
app.use('/api/folders', foldersRoutes);

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => console.log(`Server on port ${PORT}`));
