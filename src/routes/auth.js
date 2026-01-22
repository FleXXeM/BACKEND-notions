const express = require('express');
const db = require('../../db');
const router = express.Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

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
          user: {
            id: this.lastID,
            name,
            email
          }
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
      user: {
        id: row.id,
        name: row.name,
        email: row.email
      }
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
    
    db.get('SELECT id, name, email FROM users WHERE id = ?', [decoded.userId], (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!row) {
        return res.status(401).json({ error: 'Пользователь не найден' });
      }

      res.json({
        user: {
          id: row.id,
          name: row.name,
          email: row.email
        }
      });
    });
  } catch (error) {
    return res.status(401).json({ error: 'Недействительный токен' });
  }
});

module.exports = router;
