const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

// Применяем middleware ко всем маршрутам
router.use(authenticateToken);

// GET все проекты (включая проекты, где пользователь является участником)
router.get('/', (req, res) => {
  const userId = req.user.userId;
  db.all(
    `SELECT DISTINCT p.* 
     FROM projects p 
     LEFT JOIN project_members pm ON p.id = pm.projectId 
     WHERE p.userId = ? OR pm.userId = ? 
     ORDER BY p.createdAt DESC`,
    [userId, userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// GET один проект с заметками
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;
  
  // Проверяем, является ли пользователь владельцем или участником проекта
  db.get('SELECT * FROM projects WHERE id = ?', [id], (err, project) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!project) return res.status(404).json({ error: 'Проект не найден' });
    
    // Проверяем доступ
    if (project.userId !== userId) {
      // Проверяем, является ли пользователь участником
      db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [id, userId], (err, member) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!member) return res.status(403).json({ error: 'Нет доступа к проекту' });
        
        // Получаем заметки проекта (все заметки проекта, не только пользователя)
        db.all('SELECT * FROM notes WHERE projectId = ? ORDER BY createdAt DESC', [id], (err, notes) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ ...project, notes });
        });
      });
    } else {
      // Владелец - получаем все заметки проекта
      db.all('SELECT * FROM notes WHERE projectId = ? ORDER BY createdAt DESC', [id], (err, notes) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ...project, notes });
      });
    }
  });
});

// POST создать проект
router.post('/', (req, res) => {
  const { title } = req.body;
  const userId = req.user.userId;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Название проекта обязательно' });
  }
  
  db.run(
    'INSERT INTO projects (title, userId) VALUES (?, ?)',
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

// PUT обновить проект (только владелец)
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { title } = req.body;
  const userId = req.user.userId;
  
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Название проекта обязательно' });
  }
  
  // Проверяем, что пользователь является владельцем проекта
  db.get('SELECT userId FROM projects WHERE id = ?', [id], (err, project) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!project) return res.status(404).json({ error: 'Проект не найден' });
    
    if (project.userId !== userId) {
      return res.status(403).json({ error: 'Только владелец проекта может редактировать его' });
    }
    
    db.run(
      'UPDATE projects SET title = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [title.trim(), id],
      function(err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Проект не найден' });
        res.json({ success: true });
      }
    );
  });
});

// DELETE удалить проект (только владелец)
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;
  
  // Проверяем, что пользователь является владельцем проекта
  db.get('SELECT userId FROM projects WHERE id = ?', [id], (err, project) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!project) return res.status(404).json({ error: 'Проект не найден' });
    
    if (project.userId !== userId) {
      return res.status(403).json({ error: 'Только владелец проекта может удалить его' });
    }
    
    // Сначала удаляем все заметки проекта (или обнуляем projectId)
    db.run('UPDATE notes SET projectId = NULL WHERE projectId = ?', [id], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      
      // Удаляем всех участников проекта
      db.run('DELETE FROM project_members WHERE projectId = ?', [id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        
        // Затем удаляем проект
        db.run('DELETE FROM projects WHERE id = ?', [id], function(err) {
          if (err) return res.status(500).json({ error: err.message });
          if (this.changes === 0) return res.status(404).json({ error: 'Проект не найден' });
          res.json({ success: true, deletedId: parseInt(id) });
        });
      });
    });
  });
});

module.exports = router;
