const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./notes.db');  // путь к файлу

db.serialize(() => {
  // ✅ ПРАВИЛЬНЫЙ синтаксис БЕЗ backticks
  db.run(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME
    )
  `);
});

module.exports = db;
