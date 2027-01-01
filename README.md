# NexusFlow

NexusFlow is a browser based visual IoT workflow editor. Users can connect sensor, math, condition, and alert nodes, execute the graph against incoming telemetry, and inspect live readings.

## Current capabilities

- Drag and connect nodes on a React Flow canvas. The default graph demonstrates temperature readings flowing through a rolling average, a condition, and an SMS alert action.
- Compile and execute supported nodes in the browser with RxJS. The compiler reports unsupported nodes, invalid connections, and cycles before execution.
- Receive sensor readings through `POST /api/sensors/ingest`, save them to MongoDB, and broadcast them to connected browsers over Socket.IO.
- Send a mock SMS event to the backend from an SMS alert node. This logs a simulated alert; it does not connect to a real messaging provider.
- Keep the current graph in browser local storage.
- View recent telemetry in the live chart below the canvas.

Email and push notification nodes are available in the library but do not yet have delivery integrations. Webhook actions, workflow server-side execution, user accounts, workflow import/export, and persisted workflow storage are not implemented.

## Run locally

Install dependencies in `backend` and `frontend`, then start each package in a separate terminal:

```bash
cd backend
npm install
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

Copy `backend/.env.example` to `backend/.env`, then set `MONGODB_URI` to your MongoDB connection string. `PORT` defaults to `5000`; `CLIENT_ORIGIN` lists allowed frontend origins. The frontend defaults to `http://localhost:5000`; set `VITE_API_URL` in `frontend/.env` when the backend runs elsewhere.

## Main paths

- `frontend/src/App.jsx` — editor layout, node library, telemetry connection, and workflow controls
- `frontend/src/utils/logicCompiler.js` — graph validation and RxJS execution
- `frontend/src/components/LiveDashboard.jsx` — telemetry chart
- `backend/server.js` — Express and Socket.IO server
- `backend/routes/sensorRoutes.js` — ingestion, MongoDB persistence, and broadcast
- `backend/routes/alertRoutes.js` — mock SMS endpoint
- `backend/models/SensorReading.js` — MongoDB reading schema
