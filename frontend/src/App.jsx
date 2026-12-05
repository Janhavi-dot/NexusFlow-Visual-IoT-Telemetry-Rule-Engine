import { useCallback, useRef, useEffect, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
} from "@xyflow/react";
import CustomNode from "./nodes/CustomNode";
import { compileWorkflow } from "./utils/logicCompiler";
import socket from "./socket/socket";
import LiveDashboard from "./components/LiveDashboard";
import { Subject } from "rxjs";

import "@xyflow/react/dist/style.css";
import "./index.css";

// Custom React Flow node types
const nodeTypes = {
  custom: CustomNode,
};

// Initial workflow nodes
const initialNodes = [
  {
    id: "1",
    type: "custom",
    position: { x: 100, y: 150 },
    data: {
      label: "Temperature Sensor",
      icon: "🌡️",
      category: "Data Source",
      description: "Provides temperature readings",
      accentColor: "#3b82f6",
    },
  },
  {
    id: "2",
    type: "custom",
    position: { x: 400, y: 150 },
    data: {
      label: "Moving Average Filter",
      icon: "📊",
      category: "Math Operation",
      description: "Calculates average sensor values",
      accentColor: "#8b5cf6",
    },
  },

  {
  id: "4",
  type: "custom",
  position: { x: 700, y: 300 },
  data: {
    label: "Condition",
    icon: "🔀",
    category: "Logic Operation",
    description: "Checks whether a rule is satisfied",
    accentColor: "#f59e0b",
    operator: ">",
    threshold: 30,
  },
},

  {
    id: "3",
    type: "custom",
    position: { x: 700, y: 150 },
    data: {
      label: "SMS Alert",
      icon: "🔔",
      category: "Action Trigger",
      description: "Triggers an SMS notification",
      accentColor: "#10b981",
    },
  },
];

// Initial workflow connections
const initialEdges = [
  {
    id: "e1-2",
    source: "1",
    target: "2",
    animated: true,
  },
  {
    id: "e2-4",
    source: "2",
    target: "4",
    animated: true,
  },
  {
    id: "e4-3",
    source: "4",
    target: "3",
    animated: true,
  },
];

// Node configurations
const nodeStyles = {
  temperature: {
    label: "Temperature Sensor",
    icon: "🌡️",
    category: "Data Source",
    description: "Provides temperature readings",
    accentColor: "#3b82f6",
  },
  humidity: {
    label: "Humidity Sensor",
    icon: "💧",
    category: "Data Source",
    description: "Provides humidity readings",
    accentColor: "#06b6d4",
  },
  motion: {
    label: "Motion Sensor",
    icon: "🚶",
    category: "Data Source",
    description: "Detects movement in an area",
    accentColor: "#8b5cf6",
  },
  light: {
    label: "Light Sensor",
    icon: "☀️",
    category: "Data Source",
    description: "Measures ambient light intensity",
    accentColor: "#f59e0b",
  },
  movingAverage: {
    label: "Moving Average Filter",
    icon: "📊",
    category: "Math Operation",
    description: "Calculates average sensor values",
    accentColor: "#8b5cf6",
  },
  condition: {
  label: "Condition",
  icon: "🔀",
  category: "Logic Operation",
  description: "Checks whether a rule is satisfied",
  accentColor: "#f59e0b",
},
  sms: {
    label: "SMS Alert",
    icon: "🔔",
    category: "Action Trigger",
    description: "Triggers an SMS notification",
    accentColor: "#10b981",
  },
  add: {
    label: "Add",
    icon: "➕",
    category: "Math Operation",
    description: "Adds two input values",
    accentColor: "#10b981",
  },
  subtract: {
    label: "Subtract",
    icon: "➖",
    category: "Math Operation",
    description: "Subtracts one input from another",
    accentColor: "#10b981",
  },
  multiply: {
    label: "Multiply",
    icon: "✖️",
    category: "Math Operation",
    description: "Multiplies input values",
    accentColor: "#10b981",
  },
  divide: {
    label: "Divide",
    icon: "➗",
    category: "Math Operation",
    description: "Divides one input by another",
    accentColor: "#10b981",
  },
  email: {
    label: "Email Alert",
    icon: "📧",
    category: "Action Trigger",
    description: "Sends an email alert",
    accentColor: "#f59e0b",
  },
  notification: {
    label: "Push Notification",
    icon: "🔔",
    category: "Action Trigger",
    description: "Sends a push notification",
    accentColor: "#f59e0b",
  },
};

function AppContent() {
  const reactFlowWrapper = useRef(null);
  const [backendStatus, setBackendStatus] = useState("Checking...");

  // Check backend connection
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch("http://localhost:5000/health");

        if (!response.ok) {
          throw new Error("Backend unavailable");
        }

        setBackendStatus("Connected");
      } catch (error) {
        console.error("Backend connection failed:", error);
        setBackendStatus("Disconnected");
      }
    };

    checkBackend();
  }, []);

  const { screenToFlowPosition, deleteElements } = useReactFlow();

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [activeEdges, setActiveEdges] = useState([]);
  const [liveReadings, setLiveReadings] = useState([]);
  const [executionLogs, setExecutionLogs] = useState([]);
  const [workflowStatus, setWorkflowStatus] = useState("Idle");
  const telemetrySubject = useRef(null);
  const workflowRef = useRef(null);

  if (!telemetrySubject.current) {
    telemetrySubject.current = new Subject();
  }

  // Listen for live sensor readings over Socket.IO
  useEffect(() => {
    const handleSensorData = (reading) => {
      console.log("LIVE SENSOR DATA RECEIVED:", reading);

      telemetrySubject.current.next(reading);

      setLiveReadings((prev) => [...prev, reading]);
    };

    socket.on("sensor-data", handleSensorData);

    return () => {
      socket.off("sensor-data", handleSensorData);
    };
  }, []);

  const runWorkflow = () => {
    workflowRef.current?.stop();

    const compiled = compileWorkflow(
  nodes,
  edges,
  telemetrySubject.current,
  (edgeId) => {
    setActiveEdges([edgeId]);

    setTimeout(() => {
      setActiveEdges([]);
    }, 600);
  }
);

    if (!compiled.success) {
      workflowRef.current = null;
      setWorkflowStatus("Compilation Failed");
      setExecutionLogs(compiled.logs);
      return;
    }

    workflowRef.current = compiled;
    setWorkflowStatus("Running");
    setExecutionLogs(["Workflow compiled successfully."]);

    compiled.execute((logs) => {
  setExecutionLogs([
    "Workflow compiled successfully.",
    ...logs,
  ]);

  setActiveEdges(edges.map((edge) => edge.id));
});
  };

  const stopWorkflow = () => {
    workflowRef.current?.stop();
    workflowRef.current = null;
    setWorkflowStatus("Stopped");
    setExecutionLogs((prev) => [...prev, "Workflow stopped."]);
  };

  // Connect workflow nodes
  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  // Start dragging a node from the sidebar
  const onDragStart = (event, nodeType) => {
    event.dataTransfer.setData("application/reactflow", nodeType);
    event.dataTransfer.effectAllowed = "move";
  };

  // Allow dropping nodes onto the canvas
  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  // Add a new node when dropped onto the canvas
  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const nodeType = event.dataTransfer.getData("application/reactflow");

      if (!nodeType || !nodeStyles[nodeType]) {
        return;
      }

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode = {
        id: crypto.randomUUID(),
        type: "custom",
        position,
        data: {
  label: nodeStyles[nodeType].label,
  icon: nodeStyles[nodeType].icon,
  category: nodeStyles[nodeType].category,
  description: nodeStyles[nodeType].description,
  accentColor: nodeStyles[nodeType].accentColor,
  ...(nodeType === "condition"
    ? { operator: ">", threshold: 30 }
    : {}),
},
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [screenToFlowPosition, setNodes]
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">N</div>
          <div>
            <h1>NexusFlow</h1>
            <p>Visual IoT Telemetry & Rule Engine</p>
          </div>
        </div>

        <div className="header-status">
          <span
            className="status-dot"
            style={{
              backgroundColor:
                backendStatus === "Connected"
                  ? "#22c55e"
                  : backendStatus === "Disconnected"
                  ? "#ef4444"
                  : "#f59e0b",
            }}
          ></span>
          Backend: {backendStatus}
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar">
          <h2>Node Library</h2>
          <p>Workflow Components</p>

          {/* Temperature Sensor */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "temperature")}
          >
            <span>🌡️</span>
            <div>
              <strong>Temperature Sensor</strong>
              <small>Input Node</small>
            </div>
          </div>

          {/* Humidity Sensor */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "humidity")}
          >
            <span>💧</span>
            <div>
              <strong>Humidity Sensor</strong>
              <small>Input Node</small>
            </div>
          </div>

          {/* Motion Sensor */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "motion")}
          >
            <span>🚶</span>
            <div>
              <strong>Motion Sensor</strong>
              <small>Input Node</small>
            </div>
          </div>

          {/* Light Sensor */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "light")}
          >
            <span>☀️</span>
            <div>
              <strong>Light Sensor</strong>
              <small>Input Node</small>
            </div>
          </div>

          {/* Add */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "add")}
          >
            <span>➕</span>
            <div>
              <strong>Add</strong>
              <small>Math Node</small>
            </div>
          </div>

          {/* Subtract */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "subtract")}
          >
            <span>➖</span>
            <div>
              <strong>Subtract</strong>
              <small>Math Node</small>
            </div>
          </div>

          {/* Multiply */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "multiply")}
          >
            <span>✖️</span>
            <div>
              <strong>Multiply</strong>
              <small>Math Node</small>
            </div>
          </div>

          {/* Divide */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "divide")}
          >
            <span>➗</span>
            <div>
              <strong>Divide</strong>
              <small>Math Node</small>
            </div>
          </div>

          {/* Moving Average */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "movingAverage")}
          >
            <span>📊</span>
            <div>
              <strong>Moving Average</strong>
              <small>Processing Node</small>
            </div>
          </div>

          {/* Condition */}
<div
  className="node-item"
  draggable
  onDragStart={(event) => onDragStart(event, "condition")}
>
  <span>🔀</span>
  <div>
    <strong>Condition</strong>
    <small>Logic Node</small>
  </div>
</div>

          {/* SMS Alert */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "sms")}
          >
            <span>🔔</span>
            <div>
              <strong>SMS Alert</strong>
              <small>Output Node</small>
            </div>
          </div>

          {/* Email Alert */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "email")}
          >
            <span>📧</span>
            <div>
              <strong>Email Alert</strong>
              <small>Output Node</small>
            </div>
          </div>

          {/* Push Notification */}
          <div
            className="node-item"
            draggable
            onDragStart={(event) => onDragStart(event, "notification")}
          >
            <span>🔔</span>
            <div>
              <strong>Push Notification</strong>
              <small>Output Node</small>
            </div>
          </div>

          <div className="sidebar-note">
            Drag nodes and connect them to create your workflow.
          </div>
        </aside>

        <section className="canvas-section">
          <div className="canvas-heading">
            <div>
              <h2>Workflow Canvas</h2>
              <p>Design your IoT automation pipeline</p>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                alignItems: "center",
              }}
            >
              <button
                onClick={() =>
                  deleteElements({
                    nodes: nodes.filter((node) => node.selected),
                  })
                }
                disabled={!nodes.some((node) => node.selected)}
                style={{
                  padding: "8px 14px",
                  background: nodes.some((node) => node.selected)
                    ? "#991b1b"
                    : "#334155",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  cursor: nodes.some((node) => node.selected)
                    ? "pointer"
                    : "not-allowed",
                }}
              >
                Delete Selected
              </button>

              <button
                onClick={runWorkflow}
                style={{
                  padding: "8px 14px",
                  background: "#16a34a",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                ▶ Run Workflow
              </button>

              <button
                onClick={stopWorkflow}
                style={{
                  padding: "8px 14px",
                  background: "#dc2626",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                ⏹ Stop Workflow
              </button>

              <span className="canvas-badge">{workflowStatus}</span>
            </div>
          </div>

          <div
            className="flow-wrapper"
            ref={reactFlowWrapper}
            onDrop={onDrop}
            onDragOver={onDragOver}
          >
            <ReactFlow
              nodes={nodes}
              edges={edges.map((edge) => ({
  ...edge,
  animated: activeEdges.includes(edge.id),
  style: activeEdges.includes(edge.id)
    ? {
        stroke: "#22c55e",
        strokeWidth: 3,
        filter: "drop-shadow(0 0 6px #22c55e)",
      }
    : {
        stroke: "#64748b",
        strokeWidth: 2,
      },
}))}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              fitView
              fitViewOptions={{ padding: 0.2 }}
            >
              <Background color="#64748b" gap={20} size={1} />
              <Controls />
              <MiniMap />
            </ReactFlow>
          </div>

          <div
            style={{
              marginTop: "12px",
              padding: "16px",
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "8px",
              color: "#e2e8f0",
            }}
          >
            <h3 style={{ marginTop: 0 }}>Execution Log</h3>

            {executionLogs.length === 0 ? (
              <p style={{ color: "#94a3b8" }}>
                Click Run Workflow to execute your pipeline.
              </p>
            ) : (
              <div>
                {executionLogs.map((log, index) => (
                  <p key={index} style={{ margin: "6px 0" }}>
                    {log}
                  </p>
                ))}
              </div>
            )}
          </div>

          <LiveDashboard readings={liveReadings} />
        </section>
      </main>
    </div>
  );
}

// ReactFlowProvider is required for useReactFlow()
function App() {
  return (
    <ReactFlowProvider>
      <AppContent />
    </ReactFlowProvider>
  );
}

export default App;