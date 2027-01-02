# NexusFlow – Visual IoT Telemetry & Rule Engine

NexusFlow is a visual, no-code IoT telemetry and automation platform designed to collect, process, monitor and analyse real-time sensor data through user-defined workflows.

It provides an interactive drag-and-drop interface where users can connect sensor nodes, mathematical operations, condition nodes and action triggers to create automation pipelines without manually writing business logic for every rule.

The platform receives sensor readings through backend APIs, stores telemetry data in MongoDB, processes incoming streams using RxJS and triggers alerts when configured conditions are satisfied.

---

## Key Features

### 1. Visual Workflow Builder
- Interactive drag-and-drop workflow canvas built using React Flow.
- Custom nodes for sensors, mathematical operations, conditions and action triggers.
- Connect nodes to define the flow of sensor data.
- Visual representation of automation pipelines.
- Dynamic workflow execution with Run and Stop controls.

### 2. Sensor Data Ingestion
- Backend APIs for receiving sensor readings.
- Support for temperature, humidity, motion and light sensor categories.
- Structured sensor data containing sensor ID, type, value and location.
- Data validation and processing through Express routes.

### 3. Time-Series Data Management
- MongoDB Atlas for persistent sensor data storage.
- Mongoose models for structured database operations.
- Time-series-oriented storage of sensor readings.
- Support for storing continuous telemetry data.

### 4. Real-Time Communication
- Socket.IO for bidirectional communication between frontend and backend.
- Live broadcasting of incoming sensor readings.
- Real-time updates to the dashboard.
- Continuous sensor data delivery to the workflow execution system.

### 5. Reactive Workflow Execution
- RxJS for reactive stream processing.
- Workflow compiler for converting connected nodes into executable data streams.
- Dynamic processing of incoming sensor values.
- Mathematical operations such as addition, subtraction, multiplication and division.
- Moving average calculations.
- Condition evaluation using operators and threshold values.

### 6. Webhooks and Alerting
- Outbound API integration for workflow actions.
- Mock SMS alert service for demonstrating alert generation.
- Alerts are triggered when workflow conditions evaluate to true.
- Alert information is logged by the backend.

### 7. Live Monitoring Dashboard
- Real-time sensor data visualisation.
- Execution logs showing workflow processing steps.
- Visual feedback through animated workflow connections.
- Backend connection status monitoring.

---

## System Architecture

NexusFlow follows a modular client-server architecture consisting of a React frontend, Node.js backend, MongoDB database and real-time communication layer.

![Nexusflow System Architecture](docs/Nexusflow.png)

### Architecture Components

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React.js, Vite | User interface and application rendering |
| Workflow Builder | React Flow | Visual creation and connection of workflow nodes |
| Stream Processing | RxJS | Reactive processing of sensor data |
| Backend | Node.js, Express.js | Server-side logic and API management |
| Real-Time Communication | Socket.IO | Broadcasting live sensor readings |
| Database | MongoDB Atlas | Persistent storage of sensor readings and application data |
| Database Modelling | Mongoose | Defining schemas and interacting with MongoDB |
| Alerting | Express API, Mock SMS Service | Handling and demonstrating workflow alerts |
| Visualisation | React Dashboard | Displaying sensor readings and execution information |

---

## Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- React Flow (`@xyflow/react`)
- CSS
- Socket.IO Client
- RxJS

### Backend
- Node.js
- Express.js
- Socket.IO
- Mongoose

### Database and Infrastructure
- MongoDB Atlas
- MongoDB Time-Series Collections
- Environment Variables (`dotenv`)

### Development and Testing
- Git and GitHub
- Visual Studio Code
- npm
- Postman
- PowerShell

---

## Mathematical and Logical Operations

NexusFlow supports mathematical and logical processing of sensor readings through connected workflow nodes.

| Operation | Purpose |
|---|---|
| Addition | Adds two input values |
| Subtraction | Calculates the difference between values |
| Multiplication | Multiplies input values |
| Division | Divides one value by another |
| Moving Average | Calculates the average of incoming values |
| Condition | Compares a value against a configured threshold |

### Example Workflow

```text
Temperature Sensor
        |
        v
Moving Average Filter
        |
        v
Condition: Temperature > 30°C
        |
        v
     SMS Alert
```

## Project Objective

The primary objective of NexusFlow is to simplify IoT automation by providing a visual interface for creating, managing and executing data-processing workflows.

Instead of hardcoding individual automation rules, users can visually connect components, define conditions and configure actions to build flexible automation pipelines.

**NexusFlow transforms continuous IoT sensor data into meaningful, rule-based automated actions through a visual and reactive workflow engine.**