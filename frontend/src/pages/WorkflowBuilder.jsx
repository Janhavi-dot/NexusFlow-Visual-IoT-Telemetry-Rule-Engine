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
import { Subject } from "rxjs";
import CustomNode from "../nodes/CustomNode";
import { compileWorkflow } from "../utils/logicCompiler";
import socket from "../socket/socket";
import { apiRequest } from "../hooks/useApi";

import "@xyflow/react/dist/style.css";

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
      icon: "TEMP",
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
      icon: "AVG",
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
      icon: "IF",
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
      icon: "SMS",
      category: "Action Trigger",
      description: "Triggers an SMS notification",
      accentColor: "#10b981",
    },
  },
];

// Initial workflow connections
const initialEdges = [
  { id: "e1-2", source: "1", target: "2", animated: true },
  { id: "e2-4", source: "2", target: "4", animated: true },
  { id: "e4-3", source: "4", target: "3", animated: true },
];

const WORKFLOW_STORAGE_KEY = "nexusflow.workflow.v1";

function loadWorkflow() {
  try {
    const saved = JSON.parse(localStorage.getItem(WORKFLOW_STORAGE_KEY));
    if (Array.isArray(saved?.nodes) && Array.isArray(saved?.edges)) return saved;
  } catch {
    // Ignore malformed or unavailable browser storage and use the starter flow.
  }
  return { nodes: initialNodes, edges: initialEdges };
}

// Node configurations. Icons are short text tokens rendered as styled labels,
// which avoids any emoji/UTF-8 encoding problems across environments.
const nodeStyles = {
  temperature: {
    label: "Temperature Sensor",
    icon: "TEMP",
    category: "Data Source",
    description: "Provides temperature readings",
    accentColor: "#3b82f6",
  },
  humidity: {
    label: "Humidity Sensor",
    icon: "RH",
    category: "Data Source",
    description: "Provides humidity readings",
    accentColor: "#06b6d4",
  },
  motion: {
    label: "Motion Sensor",
    icon: "MOT",
    category: "Data Source",
    description: "Detects movement in an area",
    accentColor: "#8b5cf6",
  },
  light: {
    label: "Light Sensor",
    icon: "LUX",
    category: "Data Source",
    description: "Measures ambient light intensity",
    accentColor: "#f59e0b",
  },
  movingAverage: {
    label: "Moving Average Filter",
    icon: "AVG",
    category: "Math Operation",
    description: "Calculates average sensor values",
    accentColor: "#8b5cf6",
  },
  condition: {
    label: "Condition",
    icon: "IF",
    category: "Logic Operation",
    description: "Checks whether a rule is satisfied",
    accentColor: "#f59e0b",
  },
  sms: {
    label: "SMS Alert",
    icon: "SMS",
    category: "Action Trigger",
    description: "Triggers an SMS notification",
    accentColor: "#10b981",
  },
  add: {
    label: "Add",
    icon: "+",
    category: "Math Operation",
    description: "Adds two input values",
    accentColor: "#10b981",
  },
  subtract: {
    label: "Subtract",
    icon: "-",
    category: "Math Operation",
    description: "Subtracts one input from another",
    accentColor: "#10b981",
  },
  multiply: {
    label: "Multiply",
    icon: "x",
    category: "Math Operation",
    description: "Multiplies input values",
    accentColor: "#10b981",
  },
  divide: {
    label: "Divide",
    icon: "/",
    category: "Math Operation",
    description: "Divides one input by another",
    accentColor: "#10b981",
  },
  email: {
    label: "Email Alert",
    icon: "MAIL",
    category: "Action Trigger",
    description: "Sends an email alert",
    accentColor: "#f59e0b",
  },
  notification: {
    label: "Push Notification",
    icon: "PUSH",
    category: "Action Trigger",
    description: "Sends a push notification",
    accentColor: "#f59e0b",
  },
};

function WorkflowBuilderContent() {
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, deleteElements } = useReactFlow();

  const [initialWorkflow] = useState(loadWorkflow);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialWorkflow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialWorkflow.edges);
  const [activeEdges, setActiveEdges] = useState([]);
  const [liveReadings, setLiveReadings] = useState([]);
  const [executionLogs, setExecutionLogs] = useState([]);
  const [workflowStatus, setWorkflowStatus] = useState("Idle");
  const [workflowName, setWorkflowName] = useState(initialWorkflow.name || "Temperature alert");
  const [workflowId, setWorkflowId] = useState(initialWorkflow.id || "");
  const [savedWorkflows, setSavedWorkflows] = useState([]);
  const [workflowMessage, setWorkflowMessage] = useState("");
  const importInputRef = useRef(null);
  const telemetrySubject = useRef(null);
  const workflowRef = useRef(null);
  const startedAtRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(WORKFLOW_STORAGE_KEY, JSON.stringify({
        name: workflowName,
        id: workflowId,
        nodes: nodes.map(({ selected, dragging, ...node }) => node),
        edges: edges.map(({ selected, ...edge }) => edge),
      }));
    } catch (error) {
      console.warn("Could not save workflow in this browser:", error);
    }
  }, [nodes, edges, workflowName, workflowId]);

  if (!telemetrySubject.current) {
    telemetrySubject.current = new Subject();
  }

  // Listen for live sensor readings over Socket.IO
  useEffect(() => {
    const handleSensorData = (reading) => {
      telemetrySubject.current.next(reading);
      setLiveReadings((prev) => [...prev.slice(-499), reading]);
    };

    socket.on("sensor-data", handleSensorData);

    return () => {
      socket.off("sensor-data", handleSensorData);
    };
  }, []);

  const refreshSavedWorkflows = useCallback(async () => {
    const response = await apiRequest("/api/workflows");
    setSavedWorkflows(response.data || []);
  }, []);

  useEffect(() => {
    refreshSavedWorkflows().catch((error) => setWorkflowMessage(`Could not load saved workflows: ${error.message}`));
    apiRequest("/api/sensors/recent?limit=100")
      .then((response) => {
        setLiveReadings((current) => {
          const unique = new Map();
          [...response.data, ...current].forEach((reading) => {
            const key = reading._id || `${reading.metadata?.sensorId}-${reading.timestamp}`;
            unique.set(String(key), reading);
          });
          return [...unique.values()].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)).slice(-500);
        });
      })
      .catch(() => setWorkflowMessage("Could not load telemetry history; live streams still work."));
  }, [refreshSavedWorkflows]);

  const saveWorkflow = async () => {
    try {
      const response = await apiRequest(workflowId ? `/api/workflows/${workflowId}` : "/api/workflows", {
        method: workflowId ? "PUT" : "POST",
        body: { name: workflowName, nodes, edges },
      });
      setWorkflowId(response.data._id);
      setWorkflowMessage("Workflow saved to MongoDB.");
      await refreshSavedWorkflows();
    } catch (error) {
      setWorkflowMessage(`Save failed: ${error.message}`);
    }
  };

  const saveExecution = async () => {
    const status = workflowStatus === "Running"
      ? "running"
      : workflowStatus === "Compilation Failed"
        ? "failed"
        : "completed";
    try {
      await apiRequest("/api/executions", {
        method: "POST",
        body: {
          workflowId: workflowId || "",
          workflowName: workflowName || "Untitled workflow",
          logs: executionLogs.length ? executionLogs : ["No execution logs captured yet."],
          status,
          startedAt: startedAtRef.current || new Date().toISOString(),
          endedAt: new Date().toISOString(),
        },
      });
      setWorkflowMessage("Execution log saved to MongoDB. Review it on the Analytics page.");
    } catch (error) {
      setWorkflowMessage(`Saving execution failed: ${error.message}`);
    }
  };

  const createBlankWorkflow = () => {
    if (!window.confirm("Start a blank workflow? Unsaved canvas changes will be replaced.")) return;
    workflowRef.current?.stop();
    workflowRef.current = null;
    setNodes([]);
    setEdges([]);
    setWorkflowName("New workflow");
    setWorkflowId("");
    setWorkflowStatus("Idle");
    setExecutionLogs([]);
    setWorkflowMessage("Blank workflow created.");
  };

  const loadSavedWorkflow = async () => {
    if (!workflowId) return;
    try {
      const response = await apiRequest(`/api/workflows/${workflowId}`);
      setNodes(response.data.nodes);
      setEdges(response.data.edges);
      setWorkflowName(response.data.name);
      setWorkflowMessage(`Loaded "${response.data.name}".`);
      workflowRef.current?.stop();
      workflowRef.current = null;
      setWorkflowStatus("Idle");
    } catch (error) {
      setWorkflowMessage(`Load failed: ${error.message}`);
    }
  };

  const deleteSavedWorkflow = async () => {
    if (!workflowId || !window.confirm("Delete this saved workflow?")) return;
    try {
      await apiRequest(`/api/workflows/${workflowId}`, { method: "DELETE" });
      setWorkflowId("");
      setWorkflowMessage("Saved workflow deleted.");
      await refreshSavedWorkflows();
    } catch (error) {
      setWorkflowMessage(`Delete failed: ${error.message}`);
    }
  };

  const exportWorkflow = () => {
    const blob = new Blob([JSON.stringify({ name: workflowName, nodes, edges }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${workflowName.trim().replace(/[^a-z0-9-_]+/gi, "-") || "workflow"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importWorkflow = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!Array.isArray(imported.nodes) || !Array.isArray(imported.edges)) throw new Error("The file must contain nodes and edges arrays.");
      const validation = compileWorkflow(imported.nodes, imported.edges, telemetrySubject.current);
      if (!validation.success) throw new Error(validation.logs.join(" "));
      workflowRef.current?.stop();
      workflowRef.current = null;
      setNodes(imported.nodes);
      setEdges(imported.edges);
      setWorkflowName(typeof imported.name === "string" ? imported.name.slice(0, 80) : "Imported workflow");
      setWorkflowId("");
      setWorkflowStatus("Idle");
      setWorkflowMessage("Workflow imported. Save it to keep it in MongoDB.");
    } catch (error) {
      setWorkflowMessage(`Import failed: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  };

  const runWorkflow = () => {
    workflowRef.current?.stop();
    startedAtRef.current = new Date().toISOString();

    const compiled = compileWorkflow(
      nodes,
      edges,
      telemetrySubject.current,
      (edgeId) => {
        setActiveEdges([edgeId]);
        setTimeout(() => setActiveEdges([]), 600);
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
      setExecutionLogs(["Workflow compiled successfully.", ...logs.slice(-99)]);
    });
  };

  const stopWorkflow = () => {
    workflowRef.current?.stop();
    workflowRef.current = null;
    setWorkflowStatus("Stopped");
    setExecutionLogs((prev) => [...prev, "Workflow stopped."]);
  };

  const selectedNode = nodes.find((node) => node.selected);
  const updateSelectedNode = (changes) => {
    if (!selectedNode) return;
    setNodes((current) => current.map((node) => node.id === selectedNode.id
      ? { ...node, data: { ...node.data, ...changes } }
      : node));
  };

  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const onDragStart = (event, nodeType) => {
    event.dataTransfer.setData("application/reactflow", nodeType);
    event.dataTransfer.effectAllowed = "move";
  };

  const buildNodeData = (nodeType) => {
    const config = nodeStyles[nodeType];
    if (!config) return null;
    return {
      label: config.label,
      icon: config.icon,
      category: config.category,
      description: config.description,
      accentColor: config.accentColor,
      ...(nodeType === "condition" ? { operator: ">", threshold: 30 } : {}),
      ...(nodeType === "movingAverage" ? { windowSize: 5 } : {}),
    };
  };

  const addNodeToCanvas = (nodeType) => {
    const bounds = reactFlowWrapper.current?.getBoundingClientRect();
    const position = screenToFlowPosition({
      x: bounds ? bounds.left + bounds.width / 2 : window.innerWidth / 2,
      y: bounds ? bounds.top + bounds.height / 2 : window.innerHeight / 2,
    });
    const data = buildNodeData(nodeType);
    if (!data) return;
    const newNode = { id: crypto.randomUUID(), type: "custom", position, data };
    setNodes((current) => current.map((node) => ({ ...node, selected: false })).concat({ ...newNode, selected: true }));
  };

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const nodeType = event.dataTransfer.getData("application/reactflow");
      const data = nodeType && nodeStyles[nodeType] ? buildNodeData(nodeType) : null;
      if (!data) return;

      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      setNodes((current) => current.concat({ id: crypto.randomUUID(), type: "custom", position, data }));
    },
    [screenToFlowPosition, setNodes]
  );

  return (
    <div className="builder-page">
      <div className="workspace builder-workspace">
        <aside className="sidebar builder-sidebar">
          <h2>Node Library</h2>
          <p>Workflow Components</p>

          {Object.entries(nodeStyles).map(([nodeType, node]) => (
            <button
              key={nodeType}
              type="button"
              className="node-item"
              draggable
              aria-label={`Add ${node.label} node to the canvas`}
              onDragStart={(event) => onDragStart(event, nodeType)}
              onClick={() => addNodeToCanvas(nodeType)}
            >
              <span className="node-item-icon" aria-hidden="true">{node.icon}</span>
              <span className="node-item-copy">
                <strong>{node.label}</strong>
                <small>{node.category}</small>
              </span>
            </button>
          ))}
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

            <div className="canvas-actions">
              <button
                className="btn btn-secondary"
                onClick={() => deleteElements({ nodes: nodes.filter((node) => node.selected) })}
                disabled={!nodes.some((node) => node.selected)}
              >
                Delete Selected
              </button>

              <button className="btn btn-success" onClick={runWorkflow} disabled={workflowStatus === "Running"}>
                Run Workflow
              </button>

              <button className="btn btn-danger" onClick={stopWorkflow} disabled={workflowStatus !== "Running"}>
                Stop
              </button>

              <span className="canvas-badge">{workflowStatus}</span>
            </div>
          </div>

          <section className="workflow-toolbar" aria-label="Workflow file controls">
            <label className="workflow-name-label">Name
              <input aria-label="Workflow name" maxLength={80} value={workflowName} onChange={(event) => setWorkflowName(event.target.value)} />
            </label>
            <button className="btn btn-primary" onClick={saveWorkflow} disabled={!workflowName.trim()}>Save</button>
            <button className="btn btn-secondary" onClick={createBlankWorkflow}>New</button>
            <label className="workflow-picker-label">Saved workflows
              <select value={workflowId} onChange={(event) => setWorkflowId(event.target.value)}>
                <option value="">Choose workflow...</option>
                {savedWorkflows.map((workflow) => <option key={workflow._id} value={workflow._id}>{workflow.name}</option>)}
              </select>
            </label>
            <button className="btn btn-secondary" onClick={loadSavedWorkflow} disabled={!workflowId}>Load</button>
            <button className="btn btn-danger" onClick={deleteSavedWorkflow} disabled={!workflowId}>Delete</button>
            <button className="btn btn-secondary" onClick={exportWorkflow}>Export</button>
            <button className="btn btn-secondary" onClick={() => importInputRef.current?.click()}>Import</button>
            <button className="btn btn-ghost" onClick={saveExecution}>Save Execution</button>
            <input ref={importInputRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={importWorkflow} />
            {workflowMessage && <span className="workflow-message" role="status">{workflowMessage}</span>}
          </section>

          {selectedNode && (selectedNode.data.label === "Condition" || selectedNode.data.label.includes("Moving Average")) && (
            <section className="node-settings" aria-label="Selected node settings">
              <strong>{selectedNode.data.label} settings</strong>
              {selectedNode.data.label === "Condition" ? (
                <>
                  <label>Operator
                    <select value={selectedNode.data.operator || ">"} onChange={(event) => updateSelectedNode({ operator: event.target.value })}>
                      {[">", ">=", "<", "<=", "==="].map((operator) => <option key={operator} value={operator}>{operator}</option>)}
                    </select>
                  </label>
                  <label>Threshold
                    <input type="number" value={selectedNode.data.threshold ?? 30} onChange={(event) => updateSelectedNode({ threshold: Number(event.target.value) })} />
                  </label>
                </>
              ) : (
                <label>Window size
                  <input type="number" min="1" max="1000" value={selectedNode.data.windowSize ?? 5} onChange={(event) => updateSelectedNode({ windowSize: Math.max(1, Math.min(1000, Number(event.target.value) || 1)) })} />
                </label>
              )}
              <span>Changes are saved automatically. Stop and run the workflow again to apply them.</span>
            </section>
          )}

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
                  ? { stroke: "#16a34a", strokeWidth: 3, filter: "drop-shadow(0 0 5px #16a34a88)" }
                  : { stroke: "#d1d5db", strokeWidth: 2 },
              }))}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              fitView
              fitViewOptions={{ padding: 0.2 }}
            >
              <Background color="#d1d5db" gap={20} size={1} />
              <Controls />
              <MiniMap />
            </ReactFlow>
          </div>

          <div className="execution-log-panel">
            <div className="execution-log-head">
              <h3>Execution Log</h3>
              <span className="canvas-badge">{liveReadings.length} live readings buffered</span>
            </div>

            {executionLogs.length === 0 ? (
              <p className="empty-state">Click Run Workflow to execute your pipeline.</p>
            ) : (
              <div>
                {executionLogs.map((log, index) => (
                  <p key={index}>{log}</p>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

// ReactFlowProvider is required for useReactFlow()
function WorkflowBuilder() {
  return (
    <ReactFlowProvider>
      <WorkflowBuilderContent />
    </ReactFlowProvider>
  );
}

export default WorkflowBuilder;
