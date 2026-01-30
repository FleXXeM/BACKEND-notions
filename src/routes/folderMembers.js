const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// Добавить участника в папку по email
router.post('/:folderId/members', (req, res) => {
  const { folderId } = req.params;
  const { email } = req.body;
  const currentUserId = req.user.userId;

  if (!email) {
    return res.status(400).json({ error: 'Email обязателен' });
  }

  db.get('SELECT userId FROM folders WHERE id = ?', [folderId], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Папка не найдена' });
    if (folder.userId !== currentUserId) {
      return res.status(403).json({ error: 'Только владелец папки может добавлять участников' });
    }

    db.get('SELECT id FROM users WHERE email = ?', [email], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!user) return res.status(404).json({ error: 'Пользователь с таким email не найден' });
      if (user.id === currentUserId) {
        return res.status(400).json({ error: 'Вы уже являетесь владельцем папки' });
      }

      db.get('SELECT * FROM folder_members WHERE folderId = ? AND userId = ?', [folderId, user.id], (err, member) => {
        if (err) return res.status(500).json({ error: err.message });
        if (member) return res.status(400).json({ error: 'Пользователь уже является участником папки' });

        db.run(
          'INSERT INTO folder_members (folderId, userId) VALUES (?, ?)',
          [folderId, user.id],
          function (err) {
            if (err) return res.status(500).json({ error: err.message });
            const insertId = this.lastID;
            db.get('SELECT u.id, u.name, u.email FROM users u WHERE u.id = ?', [user.id], (err, addedUser) => {
              if (err) return res.status(500).json({ error: err.message });
              res.status(201).json({
                id: insertId,
                user: {
                  id: addedUser.id,
                  name: addedUser.name,
                  email: addedUser.email
                }
              });
            });
          }
        );
      });
    });
  });
});

// Получить список участников папки
router.get('/:folderId/members', (req, res) => {
  const { folderId } = req.params;
  const currentUserId = req.user.userId;

  db.get('SELECT userId FROM folders WHERE id = ?', [folderId], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Папка не найдена' });

    db.get('SELECT * FROM folder_members WHERE folderId = ? AND userId = ?', [folderId, currentUserId], (err, member) => {
      if (err) return res.status(500).json({ error: err.message });
      if (folder.userId !== currentUserId && !member) {
        return res.status(403).json({ error: 'Нет доступа к папке' });
      }

      db.get('SELECT id, name, email FROM users WHERE id = ?', [folder.userId], (err, owner) => {
        if (err) return res.status(500).json({ error: err.message });
        db.all(
          `SELECT u.id, u.name, u.email, fm.role, fm.createdAt 
           FROM folder_members fm 
           JOIN users u ON fm.userId = u.id 
           WHERE fm.folderId = ?`,
          [folderId],
          (err, members) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({
              owner: {
                id: owner.id,
                name: owner.name,
                email: owner.email
              },
              members: (members || []).map(m => ({
                id: m.id,
                name: m.name,
                email: m.email,
                role: m.role,
                createdAt: m.createdAt
              }))
            });
          }
        );
      });
    });
  });
});

// Удалить участника из папки
router.delete('/:folderId/members/:userId', (req, res) => {
  const { folderId, userId } = req.params;
  const currentUserId = req.user.userId;

  db.get('SELECT userId FROM folders WHERE id = ?', [folderId], (err, folder) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!folder) return res.status(404).json({ error: 'Папка не найдена' });
    if (folder.userId !== currentUserId) {
      return res.status(403).json({ error: 'Только владелец папки может удалять участников' });
    }

    db.run('DELETE FROM folder_members WHERE folderId = ? AND userId = ?', [folderId, userId], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Участник не найден' });
      res.json({ success: true });
    });
  });
});

module.exports = router;
