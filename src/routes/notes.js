const express = require('express');
const db = require('../../db');
const router = express.Router();

// GET
router.get('/', (req, res) => {
  db.all('SELECT * FROM notes ORDER BY createdAt DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// POST ✅ уже работает
router.post('/', (req, res) => {
  const { title, content } = req.body;
  db.run(
    'INSERT INTO notes (title, content) VALUES (?, ?)',
    [title, content],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        id: this.lastID,
        title,
        content
      });
    }
  );
});

// PUT ← ДОБАВИТЬ!
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { title, content } = req.body;
  
  console.log('PUT:', id, title);  // деbag
  
  db.run(
    'UPDATE notes SET title = ?, content = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
    [title, content, id],
    function(err) {
      console.log('UPDATE changes:', this.changes);  // деbag
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
      res.json({ success: true });
    }
  );
});

// DELETE ← ДОБАВИТЬ!
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  console.log('DELETE:', id);  // деbag
  
  db.run('DELETE FROM notes WHERE id = ?', [id], function(err) {
    console.log('DELETE changes:', this.changes);  // деbag
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Заметка не найдена' });
    res.json({ success: true, deletedId: parseInt(id) });
  });
});

module.exports = router;
