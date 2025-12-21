const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '../jobs.db'));

// crear tabla de ofertas
db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id TEXT UNIQUE,
    title TEXT NOT NULL,
    company TEXT,
    location TEXT,
    salary TEXT,
    description TEXT,
    url TEXT,
    posted_date TEXT,
    is_new INTEGER DEFAULT 1,
    is_filtered INTEGER DEFAULT 0,
    match_score INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// crear tabla de filtros avanzados
db.exec(`
  CREATE TABLE IF NOT EXISTS filters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    required_keywords TEXT,
    excluded_keywords TEXT,
    locations TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// ffunciones para manejar ofertas
const jobQueries = {
  insert: db.prepare(`
    INSERT OR IGNORE INTO jobs (job_id, title, company, location, salary, description, url, posted_date, is_filtered, match_score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  
  getAll: db.prepare('SELECT * FROM jobs WHERE is_filtered = 0 ORDER BY created_at DESC'),
  
  getNew: db.prepare('SELECT * FROM jobs WHERE is_new = 1 AND is_filtered = 0 ORDER BY created_at DESC'),
  
  getFiltered: db.prepare('SELECT * FROM jobs WHERE is_filtered = 1 ORDER BY created_at DESC LIMIT 50'),
  
  markAsRead: db.prepare('UPDATE jobs SET is_new = 0 WHERE id = ?'),
  
  markAllAsRead: db.prepare('UPDATE jobs SET is_new = 0 WHERE is_filtered = 0'),
  
  deleteJob: db.prepare('DELETE FROM jobs WHERE id = ?'),
  
  countNew: db.prepare('SELECT COUNT(*) as count FROM jobs WHERE is_new = 1 AND is_filtered = 0'),
  
  countTotal: db.prepare('SELECT COUNT(*) as count FROM jobs WHERE is_filtered = 0'),
  
  countFiltered: db.prepare('SELECT COUNT(*) as count FROM jobs WHERE is_filtered = 1'),
  
  getStats: db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN is_new = 1 THEN 1 ELSE 0 END) as new_count,
      SUM(CASE WHEN is_filtered = 0 THEN 1 ELSE 0 END) as active,
      SUM(CASE WHEN is_filtered = 1 THEN 1 ELSE 0 END) as filtered
    FROM jobs
  `)
};

// funciones para manejar filtros
const filterQueries = {
  insert: db.prepare(`
    INSERT INTO filters (name, required_keywords, excluded_keywords, locations, is_active)
    VALUES (?, ?, ?, ?, ?)
  `),
  
  getAll: db.prepare('SELECT * FROM filters ORDER BY created_at DESC'),
  
  getActive: db.prepare('SELECT * FROM filters WHERE is_active = 1'),
  
  toggle: db.prepare('UPDATE filters SET is_active = ? WHERE id = ?'),
  
  delete: db.prepare('DELETE FROM filters WHERE id = ?'),
  
  update: db.prepare(`
    UPDATE filters 
    SET name = ?, required_keywords = ?, excluded_keywords = ?, locations = ?
    WHERE id = ?
  `)
};

module.exports = {
  db,
  jobQueries,
  filterQueries
};