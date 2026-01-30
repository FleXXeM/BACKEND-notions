const express = require('express');
const db = require('../../db');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

// Применяем middleware ко всем маршрутам
router.use(authenticateToken);

// GET (включая заметки из проектов и папок, где пользователь участник)
router.get('/', (req, res) => {
  const userId = req.user.userId;
  db.all(
    `SELECT DISTINCT n.* 
     FROM notes n 
     LEFT JOIN projects p ON n.projectId = p.id 
     LEFT JOIN project_members pm ON n.projectId = pm.projectId 
     LEFT JOIN folders f ON n.folderId = f.id 
     LEFT JOIN folder_members fm ON n.folderId = fm.folderId 
     WHERE n.userId = ? 
       OR (n.projectId IS NOT NULL AND (p.userId = ? OR pm.userId = ?))
       OR (n.folderId IS NOT NULL AND (f.userId = ? OR fm.userId = ?))
     ORDER BY n.createdAt DESC`,
    [userId, userId, userId, userId, userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// POST
router.post('/', (req, res) => {
  const { title, content, projectId, folderId, type } = req.body;
  const userId = req.user.userId;
  const noteType = type || 'note';

  const insertNote = (pId, fId, cb) => {
    db.run(
      'INSERT INTO notes (title, content, projectId, folderId, type, userId) VALUES (?, ?, ?, ?, ?, ?)',
      [title, content, pId || null, fId || null, noteType, userId],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({
          id: this.lastID,
          title,
          content,
          projectId: pId || null,
          folderId: fId || null,
          type: noteType,
          userId
        });
        if (cb) cb();
      }
    );
  };

  if (projectId) {
    db.get('SELECT userId FROM projects WHERE id = ?', [projectId], (err, project) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!project) return res.status(404).json({ error: 'Проект не найден' });
      if (project.userId !== userId) {
        db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [projectId, userId], (err, member) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!member) return res.status(403).json({ error: 'Нет доступа к проекту' });
          insertNote(projectId, folderId || null);
        });
      } else {
        insertNote(projectId, folderId || null);
      }
    });
  } else if (folderId) {
    db.get('SELECT userId FROM folders WHERE id = ?', [folderId], (err, folder) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!folder) return res.status(404).json({ error: 'Папка не найдена' });
      if (folder.userId !== userId) {
        db.get('SELECT * FROM folder_members WHERE folderId = ? AND userId = ?', [folderId, userId], (err, member) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!member) return res.status(403).json({ error: 'Нет доступа к папке' });
          insertNote(null, folderId);
        });
      } else {
        insertNote(null, folderId);
      }
    });
  } else {
    insertNote(null, null);
  }
});

// PUT
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { title, content, projectId, folderId, type } = req.body;
  const userId = req.user.userId;

  const doUpdate = () => {
    db.run(
      'UPDATE notes SET title = ?, content = ?, projectId = ?, folderId = ?, type = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [title, content, projectId !== undefined ? projectId : null, folderId !== undefined ? folderId : null, type || 'note', id],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
        res.json({ success: true });
      }
    );
  };

  db.get('SELECT * FROM notes WHERE id = ?', [id], (err, note) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!note) return res.status(404).json({ error: 'Заметка не найдена' });

    if (note.userId === userId) {
      doUpdate();
    } else if (note.projectId) {
      db.get('SELECT userId FROM projects WHERE id = ?', [note.projectId], (err, project) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!project) return res.status(404).json({ error: 'Проект не найден' });
        if (project.userId === userId) return doUpdate();
        db.get('SELECT * FROM project_members WHERE projectId = ? AND userId = ?', [note.projectId, userId], (err, member) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!member) return res.status(403).json({ error: 'Нет доступа к заметке' });
          doUpdate();
        });
      });
    } else if (note.folderId) {
      db.get('SELECT userId FROM folders WHERE id = ?', [note.folderId], (err, folder) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!folder) return res.status(404).json({ error: 'Папка не найдена' });
        if (folder.userId === userId) return doUpdate();
        db.get('SELECT * FROM folder_members WHERE folderId = ? AND userId = ?', [note.folderId, userId], (err, member) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!member) return res.status(403).json({ error: 'Нет доступа к заметке' });
          doUpdate();
        });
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
    } else if (note.folderId) {
      db.get('SELECT userId FROM folders WHERE id = ?', [note.folderId], (err, folder) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!folder) return res.status(404).json({ error: 'Папка не найдена' });
        if (folder.userId !== userId) return res.status(403).json({ error: 'Только владелец папки может удалять заметки других участников' });
        db.run('DELETE FROM notes WHERE id = ?', [id], function (err) {
          if (err) return res.status(500).json({ error: err.message });
          if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
          res.json({ success: true, deletedId: parseInt(id) });
        });
      });
    } else {
      return res.status(403).json({ error: 'Нет доступа к заметке' });
    }
  });
});

module.exports = router;
