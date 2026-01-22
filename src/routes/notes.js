const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

// Применяем middleware ко всем маршрутам
router.use(authenticateToken);

// GET (включая заметки из проектов, где пользователь является участником)
router.get('/', (req, res) => {
  const userId = req.user.userId;
  db.all(
    `SELECT DISTINCT n.* 
     FROM notes n 
     LEFT JOIN projects p ON n.projectId = p.id 
     LEFT JOIN project_members pm ON n.projectId = pm.projectId 
     WHERE n.userId = ? OR (n.projectId IS NOT NULL AND (p.userId = ? OR pm.userId = ?))
     ORDER BY n.createdAt DESC`,
    [userId, userId, userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// POST ✅ уже работает
router.post('/', (req, res) => {
  const { title, content, projectId, type } = req.body;
  const userId = req.user.userId;
  const noteType = type || 'note';
  
  // Если заметка создается в проекте, проверяем доступ
  if (projectId) {
    db.get('SELECT userId FROM projects WHERE id = ?', [projectId], (err, project) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!project) return res.status(404).json({ error: 'Проект не найден' });
      
      // Проверяем, является ли пользователь владельцем или участником
      if (project.userId !== userId) {
        db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [projectId, userId], (err, member) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!member) return res.status(403).json({ error: 'Нет доступа к проекту' });
          
          // Создаем заметку
          db.run(
            'INSERT INTO notes (title, content, projectId, type, userId) VALUES (?, ?, ?, ?, ?)',
            [title, content, projectId, noteType, userId],
            function(err) {
              if (err) return res.status(500).json({ error: err.message });
              res.status(201).json({
                id: this.lastID,
                title,
                content,
                projectId: projectId,
                type: noteType,
                userId
              });
            }
          );
        });
      } else {
        // Владелец проекта - создаем заметку
        db.run(
          'INSERT INTO notes (title, content, projectId, type, userId) VALUES (?, ?, ?, ?, ?)',
          [title, content, projectId, noteType, userId],
          function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({
              id: this.lastID,
              title,
              content,
              projectId: projectId,
              type: noteType,
              userId
            });
          }
        );
      }
    });
  } else {
    // Заметка без проекта - создаем как обычно
    db.run(
      'INSERT INTO notes (title, content, projectId, type, userId) VALUES (?, ?, ?, ?, ?)',
      [title, content, null, noteType, userId],
      function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({
          id: this.lastID,
          title,
          content,
          projectId: null,
          type: noteType,
          userId
        });
      }
    );
  }
});

// PUT ← ДОБАВИТЬ!
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { title, content, projectId, type } = req.body;
  const userId = req.user.userId;
  
  console.log('PUT:', id, title);  // деbag
  
  // Сначала проверяем, существует ли заметка и есть ли доступ
  db.get('SELECT * FROM notes WHERE id = ?', [id], (err, note) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!note) return res.status(404).json({ error: 'Заметка не найдена' });
    
    // Если заметка принадлежит пользователю - обновляем
    if (note.userId === userId) {
      db.run(
        'UPDATE notes SET title = ?, content = ?, projectId = ?, type = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        [title, content, projectId !== undefined ? projectId : null, type || 'note', id],
        function(err) {
          console.log('UPDATE changes:', this.changes);  // деbag
          if (err) return res.status(500).json({ error: err.message });
          if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
          res.json({ success: true });
        }
      );
    } else if (note.projectId) {
      // Если заметка в проекте, проверяем, является ли пользователь участником
      db.get('SELECT userId FROM projects WHERE id = ?', [note.projectId], (err, project) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!project) return res.status(404).json({ error: 'Проект не найден' });
        
        if (project.userId === userId) {
          // Владелец проекта может редактировать любые заметки
          db.run(
            'UPDATE notes SET title = ?, content = ?, projectId = ?, type = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
            [title, content, projectId !== undefined ? projectId : null, type || 'note', id],
            function(err) {
              if (err) return res.status(500).json({ error: err.message });
              if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
              res.json({ success: true });
            }
          );
        } else {
          // Проверяем, является ли пользователь участником проекта
          db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [note.projectId, userId], (err, member) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!member) return res.status(403).json({ error: 'Нет доступа к заметке' });
            
            // Участник может редактировать заметки в проекте
            db.run(
              'UPDATE notes SET title = ?, content = ?, projectId = ?, type = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
              [title, content, projectId !== undefined ? projectId : null, type || 'note', id],
              function(err) {
                if (err) return res.status(500).json({ error: err.message });
                if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
                res.json({ success: true });
              }
            );
          });
        }
      });
    } else {
      return res.status(403).json({ error: 'Нет доступа к заметке' });
    }
  });
});

// DELETE ← ДОБАВИТЬ!
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;
  
  console.log('DELETE:', id);  // деbag
  
  // Проверяем доступ к заметке
  db.get('SELECT * FROM notes WHERE id = ?', [id], (err, note) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!note) return res.status(404).json({ error: 'Заметка не найдена' });
    
    // Если заметка принадлежит пользователю - удаляем
    if (note.userId === userId) {
      db.run('DELETE FROM notes WHERE id = ?', [id], function(err) {
        console.log('DELETE changes:', this.changes);  // деbag
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
        res.json({ success: true, deletedId: parseInt(id) });
      });
    } else if (note.projectId) {
      // Если заметка в проекте, проверяем, является ли пользователь владельцем проекта
      db.get('SELECT userId FROM projects WHERE id = ?', [note.projectId], (err, project) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!project) return res.status(404).json({ error: 'Проект не найден' });
        
        if (project.userId === userId) {
          // Владелец проекта может удалять любые заметки
          db.run('DELETE FROM notes WHERE id = ?', [id], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
            res.json({ success: true, deletedId: parseInt(id) });
          });
        } else {
          return res.status(403).json({ error: 'Только владелец проекта может удалять заметки других участников' });
        }
      });
    } else {
      return res.status(403).json({ error: 'Нет доступа к заметке' });
    }
  });
});

module.exports = router;
