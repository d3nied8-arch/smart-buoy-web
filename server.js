require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

const { validateItemPayload, evaluateAlgaeRisk } = require('./services/buoyLogic');
const firebaseDb = require('./services/firebaseDb');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Handle malformed JSON payloads cleanly with 400 Bad Request
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            success: false,
            error: 'Invalid JSON payload.',
            details: [err.message]
        });
    }
    return next(err);
});

// ============================================================
// REST API ENDPOINTS
// ============================================================

// Health check for Render and API monitoring
app.get('/api/health', (req, res) => {
    const dbConfig = firebaseDb.getConfig();
    res.status(200).json({
        success: true,
        status: 'ok',
        service: 'Smart Buoy Dynamic Web App & API',
        database: 'Firebase Realtime Database',
        collection: dbConfig.collection,
        timestamp: new Date().toISOString()
    });
});

// GET /api/items - Retrieve all observation logs from Firebase RTDB
app.get('/api/items', async (req, res) => {
    try {
        const items = await firebaseDb.getAllItems();
        return res.status(200).json({
            success: true,
            count: items.length,
            data: items
        });
    } catch (error) {
        console.error('GET /api/items error:', error);
        return res.status(502).json({
            success: false,
            error: 'Failed to retrieve records from cloud database.',
            details: error.message
        });
    }
});

// GET /api/items/:id - Retrieve a single observation log by ID
app.get('/api/items/:id', async (req, res) => {
    try {
        const item = await firebaseDb.getItemById(req.params.id);
        if (!item) {
            return res.status(404).json({
                success: false,
                error: 'Observation record not found.'
            });
        }
        return res.status(200).json({
            success: true,
            data: item
        });
    } catch (error) {
        console.error('GET /api/items/:id error:', error);
        return res.status(502).json({
            success: false,
            error: 'Failed to retrieve record from cloud database.',
            details: error.message
        });
    }
});

// POST /api/items - Validate input, execute Smart Buoy business logic, persist to Firebase RTDB
app.post('/api/items', async (req, res) => {
    const { valid, errors, sanitized } = validateItemPayload(req.body);
    if (!valid) {
        return res.status(400).json({
            success: false,
            error: 'Validation failed.',
            details: errors
        });
    }

    const analysis = evaluateAlgaeRisk({
        temperature: sanitized.temperature,
        pH: sanitized.pH,
        turbidity: sanitized.turbidity
    });

    const newRecord = {
        ...sanitized,
        ...analysis,
        createdAt: new Date().toISOString()
    };

    try {
        const created = await firebaseDb.createItem(newRecord);
        await firebaseDb.updateSensorSnapshot({
            temperature: sanitized.temperature,
            pH: sanitized.pH,
            turbidity: sanitized.turbidity
        });
        return res.status(201).json({
            success: true,
            message: 'Observation log saved to Firebase Realtime Database.',
            data: created
        });
    } catch (error) {
        console.error('POST /api/items error:', error);
        return res.status(502).json({
            success: false,
            error: 'Failed to save record to cloud database.',
            details: error.message
        });
    }
});

// DELETE /api/items/:id - Remove an observation log from Firebase RTDB
app.delete('/api/items/:id', async (req, res) => {
    try {
        const deleted = await firebaseDb.deleteItem(req.params.id);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: 'Observation record not found.'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'Observation log deleted from cloud database.'
        });
    } catch (error) {
        console.error('DELETE /api/items/:id error:', error);
        return res.status(502).json({
            success: false,
            error: 'Failed to delete record from cloud database.',
            details: error.message
        });
    }
});

// ============================================================
// SAFE STATIC FRONTEND SERVING
// ============================================================
const PUBLIC_FILES = new Set([
    '/index.html',
    '/style.css',
    '/script.js',
    '/buoy-banner.svg',
    '/bg.jpg',
    '/favicon.ico'
]);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.use((req, res, next) => {
    if (req.method === 'GET' && PUBLIC_FILES.has(req.path)) {
        return res.sendFile(path.join(__dirname, req.path.slice(1)), (err) => {
            if (err) {
                res.status(404).send('Not found');
            }
        });
    }
    return next();
});

// 404 fallback for unknown API or static routes
app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({
            success: false,
            error: `Endpoint ${req.method} ${req.path} not found.`
        });
    }
    return res.status(404).send('Page not found');
});

app.listen(PORT, () => {
    console.log(`Smart Buoy server running on http://localhost:${PORT}`);
});
