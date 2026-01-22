const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

// Применяем middleware ко всем маршрутам
router.use(authenticateToken);

// Добавить участника в проект
router.post('/:projectId/members', (req, res) => {
  const { projectId } = req.params;
  const { email } = req.body;
  const currentUserId = req.user.userId;

  if (!email) {
    return res.status(400).json({ error: 'Email обязателен' });
  }

  // Проверяем, что текущий пользователь является владельцем проекта
  db.get('SELECT userId FROM projects WHERE id = ?', [projectId], (err, project) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!project) {
      return res.status(404).json({ error: 'Проект не найден' });
    }

    if (project.userId !== currentUserId) {
      return res.status(403).json({ error: 'Только владелец проекта может добавлять участников' });
    }

    // Находим пользователя по email
    db.get('SELECT id FROM users WHERE email = ?', [email], (err, user) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!user) {
        return res.status(404).json({ error: 'Пользователь с таким email не найден' });
      }

      if (user.id === currentUserId) {
        return res.status(400).json({ error: 'Вы уже являетесь владельцем проекта' });
      }

      // Проверяем, не является ли пользователь уже участником
      db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [projectId, user.id], (err, member) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        if (member) {
          return res.status(400).json({ error: 'Пользователь уже является участником проекта' });
        }

        // Добавляем участника
        db.run(
          'INSERT INTO project_members (projectId, userId) VALUES (?, ?)',
          [projectId, user.id],
          function(err) {
            if (err) {
              return res.status(500).json({ error: err.message });
            }

            // Возвращаем информацию о добавленном участнике
            db.get('SELECT u.id, u.name, u.email FROM users u WHERE u.id = ?', [user.id], (err, addedUser) => {
              if (err) {
                return res.status(500).json({ error: err.message });
              }

              res.status(201).json({
                id: this.lastID,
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

// Получить список участников проекта
router.get('/:projectId/members', (req, res) => {
  const { projectId } = req.params;
  const currentUserId = req.user.userId;

  // Проверяем, что пользователь является владельцем или участником проекта
  db.get('SELECT userId FROM projects WHERE id = ?', [projectId], (err, project) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!project) {
      return res.status(404).json({ error: 'Проект не найден' });
    }

    // Проверяем, является ли пользователь участником
    db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [projectId, currentUserId], (err, member) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (project.userId !== currentUserId && !member) {
        return res.status(403).json({ error: 'Нет доступа к проекту' });
      }

      // Получаем владельца проекта
      db.get('SELECT id, name, email FROM users WHERE id = ?', [project.userId], (err, owner) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        // Получаем всех участников
        db.all(
          `SELECT u.id, u.name, u.email, pm.role, pm.createdAt 
           FROM project_members pm 
           JOIN users u ON pm.userId = u.id 
           WHERE pm.projectId = ?`,
          [projectId],
          (err, members) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }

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

// Удалить участника из проекта
router.delete('/:projectId/members/:userId', (req, res) => {
  const { projectId, userId } = req.params;
  const currentUserId = req.user.userId;

  // Проверяем, что текущий пользователь является владельцем проекта
  db.get('SELECT userId FROM projects WHERE id = ?', [projectId], (err, project) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!project) {
      return res.status(404).json({ error: 'Проект не найден' });
    }

    if (project.userId !== currentUserId) {
      return res.status(403).json({ error: 'Только владелец проекта может удалять участников' });
    }

    // Удаляем участника
    db.run('DELETE FROM project_members WHERE projectId = ? AND userId = ?', [projectId, userId], function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Участник не найден' });
      }

      res.json({ success: true });
    });
  });
});

module.exports = router;
