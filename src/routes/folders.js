const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// GET все папки (включая папки, где пользователь является участником)
router.get('/', (req, res) => {
  const userId = req.user.userId;
  db.all(
    `SELECT DISTINCT f.* 
     FROM folders f 
     LEFT JOIN folder_members fm ON f.id = fm.folderId 
     WHERE f.userId = ? OR fm.userId = ? 
     ORDER BY f.createdAt DESC`,
    [userId, userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// GET одна папка
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  db.get('SELECT * FROM folders WHERE id = ?', [id], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Папка не найдена' });

    if (folder.userId !== userId) {
      db.get('SELECT * FROM folder_members WHERE folderId = ? AND userId = ?', [id, userId], (err, member) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!member) return res.status(403).json({ error: 'Нет доступа к папке' });

        db.all('SELECT * FROM notes WHERE folderId = ? ORDER BY createdAt DESC', [id], (err, notes) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ ...folder, notes });
        });
      });
    } else {
      db.all('SELECT * FROM notes WHERE folderId = ? ORDER BY createdAt DESC', [id], (err, notes) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ...folder, notes });
      });
    }
  });
});

// POST создать папку
router.post('/', (req, res) => {
  const { title } = req.body;
  const userId = req.user.userId;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Название папки обязательно' });
  }

  db.run(
    'INSERT INTO folders (title, userId) VALUES (?, ?)',
    [title.trim(), userId],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        id: this.lastID,
        title: title.trim(),
        userId,
        createdAt: new Date().toISOString()
      });
    }
  );
});

// PUT обновить папку (только владелец)
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { title } = req.body;
  const userId = req.user.userId;

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Название папки обязательно' });
  }

  db.get('SELECT userId FROM folders WHERE id = ?', [id], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Папка не найдена' });

    if (folder.userId !== userId) {
      return res.status(403).json({ error: 'Только владелец папки может редактировать её' });
    }

    db.run(
      'UPDATE folders SET title = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [title.trim(), id],
      function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Папка не найдена' });
        res.json({ success: true });
      }
    );
  });
});

// DELETE удалить папку (только владелец)
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  db.get('SELECT userId FROM folders WHERE id = ?', [id], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Папка не найдена' });

    if (folder.userId !== userId) {
      return res.status(403).json({ error: 'Только владелец папки может удалить её' });
    }

    db.run('UPDATE notes SET folderId = NULL WHERE folderId = ?', [id], (err) => {
      if (err) return res.status(500).json({ error: err.message });

      db.run('DELETE FROM folder_members WHERE folderId = ?', [id], (err) => {
        if (err) return res.status(500).json({ error: err.message });

        db.run('DELETE FROM folders WHERE id = ?', [id], function(err) {
          if (err) return res.status(500).json({ error: err.message });
          if (this.changes === 0) return res.status(404).json({ error: 'Папка не найдена' });
          res.json({ success: true, deletedId: parseInt(id) });
        });
      });
    });
  });
});

module.exports = router;
