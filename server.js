const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));

// Add CORS headers to fix connection issues
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, PUT');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
});

const db = new sqlite3.Database('./event_registration.db');

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS registrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            event TEXT NOT NULL,
            registered_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS admin (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    `);

    db.get(`SELECT * FROM admin WHERE username = 'admin'`, (err, row) => {
        if (err) {
            console.log('Error checking admin:', err);
            return;
        }
        if (!row) {
            const hashedPassword = bcrypt.hashSync('admin123', 10);
            db.run(`INSERT INTO admin (username, password) VALUES (?, ?)`, ['admin', hashedPassword], (err) => {
                if (err) console.log('Error creating admin:', err);
                else console.log('Admin user created successfully');
            });
        }
    });
});

app.post('/api/register', (req, res) => {
    const { name, event } = req.body;
    console.log('Registration request:', { name, event });
    
    if (!name || !event) {
        return res.status(400).json({ error: 'Name and event are required' });
    }
    
    db.run(`INSERT INTO registrations (name, event) VALUES (?, ?)`, [name, event], function(err) {
        if (err) {
            console.log('Database error:', err);
            return res.status(500).json({ error: err.message });
        }
        console.log('Registration saved with ID:', this.lastID);
        res.json({ 
            success: true, 
            id: this.lastID,
            message: 'Registration successful' 
        });
    });
});

app.get('/api/registrations', (req, res) => {
    console.log('Fetching all registrations');
    db.all(`SELECT * FROM registrations ORDER BY registered_at DESC`, [], (err, rows) => {
        if (err) {
            console.log('Database error:', err);
            return res.status(500).json({ error: err.message });
        }
        console.log(`Returning ${rows.length} registrations`);
        res.json(rows);
    });
});

app.delete('/api/registrations/:id', (req, res) => {
    const { id } = req.params;
    console.log('Deleting registration ID:', id);
    
    db.run(`DELETE FROM registrations WHERE id = ?`, [id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Registration not found' });
        }
        res.json({ success: true, message: 'Deleted successfully' });
    });
});

app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body;
    console.log('Login attempt:', username);
    
    db.get(`SELECT * FROM admin WHERE username = ?`, [username], (err, user) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!user) {
            console.log('User not found:', username);
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const isValid = bcrypt.compareSync(password, user.password);
        if (!isValid) {
            console.log('Invalid password for:', username);
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        console.log('Login successful:', username);
        res.json({ success: true, message: 'Login successful' });
    });
});

app.listen(PORT, () => {
    console.log(`\n=================================`);
    console.log(`🚀 Server is running!`);
    console.log(`📡 URL: http://localhost:${PORT}`);
    console.log(`🔑 Admin Login: admin / admin123`);
    console.log(`=================================\n`);
});