const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Ensure data directory exists for persistent Docker volumes
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

// Initialize SQLite Database
const dbPath = path.join(dataDir, 'tracker.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Database connection error:', err);
  else console.log('Connected to SQLite database.');
});

// Setup schema
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL
  )`);
  
  db.run(`CREATE TABLE IF NOT EXISTS completions (
    date TEXT NOT NULL,
    task_id TEXT NOT NULL,
    PRIMARY KEY (date, task_id)
  )`);
});

// GET: Retrieve all tasks and completions
app.get('/api/data', (req, res) => {
  db.all('SELECT * FROM tasks', [], (err, taskRows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    db.all('SELECT * FROM completions', [], (err, compRows) => {
      if (err) return res.status(500).json({ error: err.message });
      
      // Transform completions rows into our Frontend Map structure: { "YYYY-MM-DD": ["taskId", ...] }
      const completions = {};
      compRows.forEach(row => {
        if (!completions[row.date]) completions[row.date] = [];
        completions[row.date].push(row.task_id);
      });
      
      res.json({ tasks: taskRows, completions });
    });
  });
});

// POST: Add a new task
app.post('/api/tasks', (req, res) => {
  const { id, name } = req.body;
  db.run('INSERT INTO tasks (id, name) VALUES (?, ?)', [id, name], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// DELETE: Remove a task
app.delete('/api/tasks/:id', (req, res) => {
  const { id } = req.params;
  
  db.serialize(() => {
    db.run('DELETE FROM tasks WHERE id = ?', id, function(err) {
      if (err) return res.status(500).json({ error: err.message });
    });
    // Also remove any completions associated with this task
    db.run('DELETE FROM completions WHERE task_id = ?', id, function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    });
  });
});

// POST: Toggle a task completion for a specific date
app.post('/api/completions/toggle', (req, res) => {
  const { date, taskId, isCompleted } = req.body;
  
  if (isCompleted) {
    // It was completed, so the user is un-checking it -> DELETE
    db.run('DELETE FROM completions WHERE date = ? AND task_id = ?', [date, taskId], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ action: 'removed' });
    });
  } else {
    // It wasn't completed, user is checking it -> INSERT
    db.run('INSERT INTO completions (date, task_id) VALUES (?, ?)', [date, taskId], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ action: 'added' });
    });
  }
});

// Serve the React app in production
app.use(express.static(path.join(__dirname, 'build')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'build', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

