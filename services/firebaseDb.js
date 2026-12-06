/**
 * Cloud database persistence layer backed by Firebase Realtime Database.
 * Uses FIREBASE_DATABASE_URL (defaults to the Smart Buoy Firebase RTDB)
 * and optional FIREBASE_AUTH_TOKEN if database rules require a token.
 */

const DEFAULT_DB_URL = 'https://smart-buoy-cloud-default-rtdb.asia-southeast1.firebasedatabase.app';
const DEFAULT_COLLECTION = 'observation_logs';

function getConfig() {
    const baseUrl = (process.env.FIREBASE_DATABASE_URL || DEFAULT_DB_URL).replace(/\/+$/, '');
    const collection = (process.env.FIREBASE_COLLECTION || DEFAULT_COLLECTION).replace(/^\/+|\/+$/g, '');
    const authToken = process.env.FIREBASE_AUTH_TOKEN || '';
    return { baseUrl, collection, authToken };
}

function buildUrl(path = '') {
    const { baseUrl, collection, authToken } = getConfig();
    const cleanPath = path ? `/${path.replace(/^\/+/, '')}` : '';
    const authQuery = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
    return `${baseUrl}/${collection}${cleanPath}.json${authQuery}`;
}

async function firebaseRequest(url, options = {}) {
    const response = await fetch(url, {
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        },
        ...options
    });

    const text = await response.text();
    let parsed = null;
    if (text) {
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = text;
        }
    }

    if (!response.ok) {
        const message =
            (parsed && typeof parsed === 'object' && parsed.error) ||
            `Firebase RTDB request failed with HTTP ${response.status}`;
        const err = new Error(message);
        err.statusCode = response.status;
        throw err;
    }

    return parsed;
}

/**
 * Retrieves all persisted records from Firebase RTDB, newest first.
 */
async function getAllItems() {
    const data = await firebaseRequest(buildUrl());
    if (!data || typeof data !== 'object') {
        return [];
    }

    return Object.entries(data)
        .map(([id, record]) => ({ id, ...record }))
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

/**
 * Retrieves a single record by its Firebase push key.
 */
async function getItemById(id) {
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) {
        return null;
    }
    const record = await firebaseRequest(buildUrl(id));
    if (!record || typeof record !== 'object') {
        return null;
    }
    return { id, ...record };
}

/**
 * Persists a new record into Firebase RTDB and returns the stored object with its ID.
 */
async function createItem(record) {
    const result = await firebaseRequest(buildUrl(), {
        method: 'POST',
        body: JSON.stringify(record)
    });

    const id = result && result.name;
    if (!id) {
        throw new Error('Firebase RTDB did not return a record ID.');
    }

    return { id, ...record };
}

/**
 * Deletes a record by ID. Returns true if deleted, false if not found.
 */
async function deleteItem(id) {
    const existing = await getItemById(id);
    if (!existing) {
        return false;
    }

    await firebaseRequest(buildUrl(id), {
        method: 'DELETE'
    });
    return true;
}

/**
 * Updates live /sensor_data in Firebase RTDB when observation metrics are submitted.
 */
async function updateSensorSnapshot({ temperature, pH, turbidity }) {
    const patch = {};
    if (temperature !== null && temperature !== undefined) patch.temperature = temperature;
    if (pH !== null && pH !== undefined) patch.pH = pH;
    if (turbidity !== null && turbidity !== undefined) patch.turbidity = turbidity;

    if (Object.keys(patch).length === 0) {
        return null;
    }

    patch.heartbeat = Math.floor(Date.now() / 1000);

    const { baseUrl, authToken } = getConfig();
    const authQuery = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
    return firebaseRequest(`${baseUrl}/sensor_data.json${authQuery}`, {
        method: 'PATCH',
        body: JSON.stringify(patch)
    });
}

module.exports = {
    getAllItems,
    getItemById,
    createItem,
    deleteItem,
    updateSensorSnapshot,
    getConfig
};
