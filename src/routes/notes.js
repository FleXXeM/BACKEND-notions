const express = require('express');
const path = require('path');  // добавьте
const db = require('../../db');  // ← путь из src/routes/ -> корень
const router = express.Router();

router.get('/', (req, res) => {
  db.all('SELECT * FROM notes ORDER BY createdAt DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

router.post('/', (req, res) => {
  const { iv, data } = req.body;
  db.run('INSERT INTO notes (iv, data) VALUES (?, ?)', [iv, data], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID });
  });
});

router.delete('/:id', (req, res) => {
  db.run('DELETE FROM notes WHERE id = ?', [req.params.id], err => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

router.put('/:id', (req, res) => {
  const { iv, data } = req.body;
  db.run('UPDATE notes SET iv = ?, data = ? WHERE id = ?', [iv, data, req.params.id], err => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

module.exports = router;
