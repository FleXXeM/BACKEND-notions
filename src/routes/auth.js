const express = require('express');
const db = require('../../db');
const router = express.Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const authenticateToken = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

function userRowToObject(row) {
  if (!row) return null;
  let toolsEnabled = { calendar: true, activityFeed: true };
  if (row.toolsEnabled) {
    try {
      toolsEnabled = JSON.parse(row.toolsEnabled);
    } catch (_) {}
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    theme: row.theme ?? 'dark',
    backgroundImage: row.backgroundImage ?? '',
    accentColor: row.accentColor ?? 'teal',
    toolsEnabled
  };
}

// Хеширование пароля
const hashPassword = (password) => {
  return crypto.createHash('sha256').update(password).digest('hex');
};

// Регистрация
router.post('/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Все поля обязательны' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
  }

  const hashedPassword = hashPassword(password);

  // Проверяем, существует ли пользователь (только по email, так как имя может повторяться)
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (row) {
      return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
    }

    // Создаем нового пользователя
    db.run(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      [name, email, hashedPassword],
      function(err) {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        // Генерируем токен
        const token = jwt.sign(
          { userId: this.lastID, name, email },
          JWT_SECRET,
          { expiresIn: '30d' }
        );

        res.status(201).json({
          token,
          user: userRowToObject({
            id: this.lastID,
            name,
            email,
            theme: 'dark',
            backgroundImage: '',
            accentColor: 'teal',
            toolsEnabled: '{"calendar":true,"activityFeed":true}'
          })
        });
      }
    );
  });
});

// Вход
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email и пароль обязательны' });
  }

  const hashedPassword = hashPassword(password);

  db.get('SELECT * FROM users WHERE email = ? AND password = ?', [email, hashedPassword], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!row) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    // Генерируем токен
    const token = jwt.sign(
      { userId: row.id, name: row.name, email: row.email },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      token,
      user: userRowToObject(row)
    });
  });
});

// Проверка токена
router.get('/verify', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'Токен не предоставлен' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    db.get('SELECT * FROM users WHERE id = ?', [decoded.userId], (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!row) {
        return res.status(401).json({ error: 'Пользователь не найден' });
      }

      res.json({
        user: userRowToObject(row)
      });
    });
  } catch (error) {
    return res.status(401).json({ error: 'Недействительный токен' });
  }
});

// Получить профиль/настройки пользователя из БД (тема, фон, акцент, инструменты)
router.get('/profile', authenticateToken, (req, res) => {
  const userId = req.user.userId;
  db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    res.json({ user: userRowToObject(row) });
  });
});

// Обновление настроек пользователя (тема, фон, акцент, инструменты)
router.patch('/profile', authenticateToken, (req, res) => {
  const userId = req.user.userId;
  const { theme, backgroundImage, accentColor, toolsEnabled } = req.body;

  const updates = [];
  const values = [];

  if (theme !== undefined) {
    updates.push('theme = ?');
    values.push(String(theme));
  }
  if (backgroundImage !== undefined) {
    updates.push('backgroundImage = ?');
    values.push(String(backgroundImage).trim());
  }
  if (accentColor !== undefined) {
    updates.push('accentColor = ?');
    values.push(String(accentColor));
  }
  if (toolsEnabled !== undefined && typeof toolsEnabled === 'object') {
    updates.push('toolsEnabled = ?');
    values.push(JSON.stringify({
      calendar: toolsEnabled.calendar !== false,
      activityFeed: toolsEnabled.activityFeed !== false
    }));
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'Нет полей для обновления' });
  }

  values.push(userId);
  const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;

  db.run(sql, values, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ user: userRowToObject(row) });
    });
  });
});

module.exports = router;
