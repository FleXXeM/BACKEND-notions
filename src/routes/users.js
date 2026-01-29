const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// GET /api/users/widget-board — настройки виджет-доски для текущего пользователя
router.get('/widget-board', (req, res) => {
  const userId = req.user.userId;
  db.get('SELECT widget_board FROM users WHERE id = ?', [userId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Пользователь не найден' });
    let slots = null;
    if (row.widget_board) {
      try {
        slots = JSON.parse(row.widget_board);
      } catch (e) {
        slots = null;
      }
    }
    res.json({ slots });
  });
});

// PUT /api/users/widget-board — сохранить настройки виджет-доски
router.put('/widget-board', (req, res) => {
  const userId = req.user.userId;
  const { slots } = req.body;
  if (!Array.isArray(slots)) {
    return res.status(400).json({ error: 'slots должен быть массивом' });
  }
  const json = JSON.stringify(slots);
  db.run('UPDATE users SET widget_board = ? WHERE id = ?', [json, userId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Пользователь не найден' });
    res.json({ slots });
  });
});

module.exports = router;
