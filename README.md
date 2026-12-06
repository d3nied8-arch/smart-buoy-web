# Smart Buoy — Dynamic Web App & Cloud API

IoT-Based Smart Buoy for Algae Bloom Detection and Aeration in Fish Cages (Talisay, Batangas), powered by a **Node.js + Express** dynamic backend and **Firebase Realtime Database**.

## Tech Stack
- **Runtime & Backend:** Node.js + Express (`server.js`)
- **Business Logic:** Server-side water quality & algae bloom risk analyzer (`services/buoyLogic.js`)
- **Cloud Database:** Firebase Realtime Database (`services/firebaseDb.js`)
- **Frontend:** HTML, CSS, JavaScript (`index.html`, `style.css`, `script.js`)
- **Deployment Target:** Render Web Service (`.onrender.com`)

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (optional locally — `.env` is already included):
   ```env
   PORT=3000
   FIREBASE_DATABASE_URL=https://smart-buoy-cloud-default-rtdb.asia-southeast1.firebasedatabase.app
   FIREBASE_COLLECTION=observation_logs
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser.

---

## API Endpoints

### 1. Health Check
- **Method & URL:** `GET /api/health`
- **Status Code:** `200 OK`

### 2. Get All Observations
- **Method & URL:** `GET /api/items`
- **Status Code:** `200 OK`
- **Response Example:**
  ```json
  {
    "success": true,
    "count": 1,
    "data": [
      {
        "id": "-NxExampleKey123",
        "title": "Cage A Morning Check",
        "notes": "Slight green tint near surface, aerator activated.",
        "observer": "Field Operator",
        "temperature": 31.2,
        "pH": 8.6,
        "turbidity": 82,
        "riskLevel": "HIGH",
        "waterQualityScore": 35,
        "alerts": [
          "High water temperature (31.2°C) increases algae bloom growth",
          "High turbidity (82 NTU) suggests dense suspended algae/sediment"
        ],
        "recommendedAction": "Activate aerator immediately and inspect fish cage for algae bloom.",
        "createdAt": "2026-12-06T08:55:00.000Z"
      }
    ]
  }
  ```

### 3. Create Observation (Valid Payload)
- **Method & URL:** `POST /api/items`
- **Headers:** `Content-Type: application/json`
- **Body Example:**
  ```json
  {
    "title": "Cage A Morning Check",
    "observer": "Brant",
    "temperature": 31.2,
    "pH": 8.6,
    "turbidity": 82,
    "notes": "Slight green tint near surface, aerator activated."
  }
  ```
- **Status Code:** `201 Created`

### 4. Validation Error Test (Invalid Payload)
- **Method & URL:** `POST /api/items`
- **Headers:** `Content-Type: application/json`
- **Body Example:**
  ```json
  {
    "title": "",
    "pH": 25
  }
  ```
- **Status Code:** `400 Bad Request`
- **Response Example:**
  ```json
  {
    "success": false,
    "error": "Validation failed.",
    "details": [
      "title (or name) is required and must be at least 2 characters.",
      "notes (or description) is required and must be at least 2 characters.",
      "pH must be between 0 and 14."
    ]
  }
  ```

### 5. Delete Observation
- **Method & URL:** `DELETE /api/items/:id`
- **Status Code:** `200 OK` (or `404 Not Found`)

---

## Deploying to Render (Part 2)

1. Push this project to a **public GitHub repository**.
2. Go to [Render](https://render.com) -> **New +** -> **Web Service**.
3. Connect your public GitHub repository.
4. Configure the Web Service:
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Add Environment Variables in Render:
   - `FIREBASE_DATABASE_URL` = `https://smart-buoy-cloud-default-rtdb.asia-southeast1.firebasedatabase.app`
   - `FIREBASE_COLLECTION` = `observation_logs`
6. Click **Create Web Service** and wait for the build to complete to receive your live `.onrender.com` URL.
