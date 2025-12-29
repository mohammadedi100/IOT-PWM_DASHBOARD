const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;
const db = new sqlite3.Database('sensor_data.db'); 

// Middleware
app.use(cors());
app.use(bodyParser.json()); 
app.use(express.urlencoded({ extended: true }));
app.use('/', express.static(path.join(__dirname, 'public'))); // Serve frontend

// Status LED (Desired State) disimpan di memory
const ledState = {
    led1: false,
    led2: false
};

// --- Inisialisasi Database SQLite (Hanya PWM) ---
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pwm_value INTEGER,  
        timestamp TEXT
    )`);
    console.log("Database 'readings' (PWM) siap.");
});

// ------------------------------------
// ROUTES: API LED (Kontrol dari Web)
// ------------------------------------

// 1. ESP32 GET: Mengambil perintah LED (Polling)
app.get('/api/led/status', (req, res) => {
    res.json(ledState);
});

// 2. Dashboard POST: Mengirim perintah set LED dari browser
app.post('/api/led/set', (req, res) => {
    const body = req.body || {};
    if (typeof body.led1 === 'boolean') ledState.led1 = body.led1;
    if (typeof body.led2 === 'boolean') ledState.led2 = body.led2;
    console.log('[Dashboard -> server] LED set:', ledState);
    res.json({ status: 'ok', ledState });
});

// ------------------------------------
// ROUTES: API Data Sensor (PWM Charting)
// ------------------------------------

// 3. ESP32 POST: Menerima data PWM
app.post('/api/sensor/data', (req, res) => {
    const { pwm_value } = req.body; // HANYA pwm_value
    const timestamp = new Date().toISOString(); 
    
    if (pwm_value !== undefined) {
        db.run('INSERT INTO readings (pwm_value, timestamp) VALUES (?, ?)', 
            [pwm_value, timestamp], 
            (err) => {
                if (err) {
                    console.error('Error saving to DB:', err.message);
                    return res.status(500).json({ status: 'error', message: 'DB Error' });
                }
                console.log(`[ESP32 -> Server] Data disimpan: PWM=${pwm_value}`);
                res.status(200).json({ status: 'ok', message: 'Data saved' });
            }
        );
    } else {
        res.status(400).json({ status: 'error', message: 'Payload tidak valid' });
    }
});

// 4. Dashboard GET: Menyediakan data historis untuk Charting
app.get('/api/history', (req, res) => {
    // HANYA SELECT pwm_value
    db.all('SELECT pwm_value, timestamp FROM readings ORDER BY id DESC LIMIT 10', [], (err, rows) => {
        if (err) {
            console.error('Error fetching history:', err.message);
            return res.status(500).json({ status: 'error', message: 'DB Error' });
        }
        res.json(rows.reverse());
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
    console.log("Arsitektur Sistem IoT: ");
});

