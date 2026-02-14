const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./notes.db');  // путь к файлу

db.serialize(() => {
  // Таблица пользователей
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // ✅ ПРАВИЛЬНЫЙ синтаксис БЕЗ backticks
  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      userId INTEGER NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      type TEXT DEFAULT 'note',
      projectId INTEGER,
      folderId INTEGER,
      userId INTEGER NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE SET NULL,
      FOREIGN KEY (folderId) REFERENCES folders(id) ON DELETE SET NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  
  // Добавляем колонку type, если её нет (для существующих баз)
  db.run(`
    ALTER TABLE notes ADD COLUMN type TEXT DEFAULT 'note'
  `, (err) => {
    // Игнорируем ошибку, если колонка уже существует
  });
  
  // Добавляем колонку userId в notes, если её нет
  db.run(`
    ALTER TABLE notes ADD COLUMN userId INTEGER
  `, (err) => {
    // Игнорируем ошибку, если колонка уже существует
  });

  // Добавляем колонку folderId в notes, если её нет
  db.run(`ALTER TABLE notes ADD COLUMN folderId INTEGER`, (err) => {});
  // Обложка заметки: цвет (#hex) или data URL картинки
  db.run(`ALTER TABLE notes ADD COLUMN cover TEXT`, (err) => {});

  // Добавляем колонку userId в projects, если её нет
  db.run(`
    ALTER TABLE projects ADD COLUMN userId INTEGER
  `, (err) => {
    // Игнорируем ошибку, если колонка уже существует
  });

  // Настройки пользователя (тема, фон, акцент, инструменты)
  db.run(`ALTER TABLE users ADD COLUMN theme TEXT DEFAULT 'dark'`, (err) => {});
  db.run(`ALTER TABLE users ADD COLUMN backgroundImage TEXT DEFAULT ''`, (err) => {});
  db.run(`ALTER TABLE users ADD COLUMN accentColor TEXT DEFAULT 'teal'`, (err) => {});
  db.run(`ALTER TABLE users ADD COLUMN toolsEnabled TEXT DEFAULT '{"calendar":true,"activityFeed":true}'`, (err) => {});
  
  // Таблица участников проектов
  db.run(`
    CREATE TABLE IF NOT EXISTS project_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      userId INTEGER NOT NULL,
      role TEXT DEFAULT 'member',
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(projectId, userId)
    )
  `);
  
  // Создаем индексы для быстрого поиска
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_notes_projectId ON notes(projectId)
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_notes_folderId ON notes(folderId)
  `);
  
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_notes_userId ON notes(userId)
  `);
  
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_projects_userId ON projects(userId)
  `);
  
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_project_members_projectId ON project_members(projectId)
  `);
  
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_project_members_userId ON project_members(userId)
  `);

  // Таблица папок (отдельно от проектов)
  db.run(`
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      userId INTEGER NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Таблица участников папок
  db.run(`
    CREATE TABLE IF NOT EXISTS folder_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      folderId INTEGER NOT NULL,
      userId INTEGER NOT NULL,
      role TEXT DEFAULT 'member',
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (folderId) REFERENCES folders(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(folderId, userId)
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_folders_userId ON folders(userId)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_folder_members_folderId ON folder_members(folderId)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_folder_members_userId ON folder_members(userId)`);
});

module.exports = db;
