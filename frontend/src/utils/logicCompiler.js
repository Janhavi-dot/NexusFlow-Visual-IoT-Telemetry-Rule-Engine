import { combineLatest, EMPTY } from "rxjs";
import { filter, map } from "rxjs/operators";

const SENSOR_LABELS = [
  "Temperature Sensor",
  "Humidity Sensor",
  "Motion Sensor",
  "Light Sensor",
];

const MATH_LABELS = [
  "Add",
  "Subtract",
  "Multiply",
  "Divide",
  "Moving Average Filter",
  "Moving Average",
];

const ACTION_LABELS = [
  "SMS Alert",
  "Email Alert",
  "Push Notification",
];

const CONDITION_LABELS = ["Condition"];

function generateSensorValue(label, liveReadings = []) {
  const sensorTypeMap = {
    "Temperature Sensor": "temperature",
    "Humidity Sensor": "humidity",
    "Motion Sensor": "motion",
    "Light Sensor": "light",
  };

  const sensorType = sensorTypeMap[label];

  const matchingReading = [...liveReadings]
    .reverse()
    .find(
      (reading) =>
        reading.metadata?.sensorType?.toLowerCase() === sensorType ||
        reading.sensorType?.toLowerCase() === sensorType
    );

  if (matchingReading) {
    if (matchingReading.value !== undefined) {
      return matchingReading.value;
    }

    if (matchingReading.temperature !== undefined && sensorType === "temperature") {
      return matchingReading.temperature;
    }

    if (matchingReading.humidity !== undefined && sensorType === "humidity") {
      return matchingReading.humidity;
    }
  }

  return null;
}

function calculate(label, values) {
  switch (label) {
    case "Add":
      return values.reduce((a, b) => a + b, 0);

    case "Subtract":
      return values.length >= 2
        ? values[0] - values[1]
        : values[0];

    case "Multiply":
      return values.reduce((a, b) => a * b, 1);

    case "Divide":
      if (values.length < 2) return values[0];
      if (values[1] === 0) return NaN;
      return values[0] / values[1];

    case "Moving Average Filter":
    case "Moving Average":
      return values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : undefined;

    default:
      return undefined;
  }
}

function evaluateCondition(value, operator, threshold) {
  switch (operator) {
    case ">":
      return value > threshold;
    case "<":
      return value < threshold;
    case ">=":
      return value >= threshold;
    case "<=":
      return value <= threshold;
    case "===":
      return value === threshold;
    default:
      return false;
  }
}

export function compileWorkflow(nodes, edges, telemetry$, onEdgeActivity = () => {}) {  const logs = [];
  let notifyLogs = () => {};
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const incoming = {};
  const streams = new Map();

  edges.forEach((edge) => {
    if (!incoming[edge.target]) {
      incoming[edge.target] = [];
    }

    incoming[edge.target].push(edge.source);
  });

  const supportedLabels = [
  ...SENSOR_LABELS,
  ...MATH_LABELS,
  ...CONDITION_LABELS,
  ...ACTION_LABELS,
];

  const unsupported = nodes.filter(
    (node) => !supportedLabels.includes(node.data.label)
  );

  if (unsupported.length) {
    return {
      success: false,
      logs: [
        `Unsupported nodes: ${unsupported
          .map((node) => node.data.label)
          .join(", ")}`,
      ],
      execute: () => [],
      stop: () => {},
    };
  }

  if (!nodes.some((node) => SENSOR_LABELS.includes(node.data.label))) {
    return {
      success: false,
      logs: ["No sensor nodes found in the workflow."],
      execute: () => [],
      stop: () => {},
    };
  }

  // Validate connections
  const invalidEdges = edges.filter(
    (edge) => !nodeMap.has(edge.source) || !nodeMap.has(edge.target)
  );

  if (invalidEdges.length) {
    return {
      success: false,
      logs: ["Workflow contains invalid connections."],
      execute: () => [],
      stop: () => {},
    };
  }

  // Detect circular dependencies
  const visiting = new Set();
  const visited = new Set();

  function hasCycle(nodeId) {
    if (visiting.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;

    visiting.add(nodeId);

    for (const sourceId of incoming[nodeId] || []) {
      if (hasCycle(sourceId)) return true;
    }

    visiting.delete(nodeId);
    visited.add(nodeId);

    return false;
  }

  for (const node of nodes) {
    if (hasCycle(node.id)) {
      return {
        success: false,
        logs: ["Circular dependency detected in workflow."],
        execute: () => [],
        stop: () => {},
      };
    }
  }

  // Build RxJS streams for each node
  function buildStream(nodeId) {
    if (streams.has(nodeId)) {
      return streams.get(nodeId);
    }

    const node = nodeMap.get(nodeId);

    if (!node) return null;

    const label = node.data.label;
    const sourceIds = incoming[nodeId] || [];


        // Sensor nodes listen continuously for matching telemetry
    if (SENSOR_LABELS.includes(label)) {
      const sensorTypeMap = {
        "Temperature Sensor": "temperature",
        "Humidity Sensor": "humidity",
        "Motion Sensor": "motion",
        "Light Sensor": "light",
      };

      const sensorType = sensorTypeMap[label];

      const sensorStream = telemetry$.pipe(
        filter((reading) => {
          const readingType =
            reading.metadata?.sensorType?.toLowerCase() ||
            reading.sensorType?.toLowerCase();

          return readingType === sensorType;
        }),
        map((reading) => {
  const value =
    reading.value ??
    (sensorType === "temperature" ? reading.temperature : undefined) ??
    (sensorType === "humidity" ? reading.humidity : undefined);

  logs.push(`${label}: ${value}`);

  edges
    .filter((edge) => edge.source === nodeId)
    .forEach((edge) => onEdgeActivity(edge.id));

  return value;
})
      );

      streams.set(nodeId, sensorStream);
      return sensorStream;
    }

    const sourceStreams = sourceIds
      .map((sourceId) => buildStream(sourceId))
      .filter(Boolean);

    if (!sourceStreams.length) {
      return null;
    }

    // Condition nodes allow values through only when the rule is true
if (CONDITION_LABELS.includes(label)) {
  const conditionStream = combineLatest(sourceStreams).pipe(
    map((values) => {
      const value = values[0];

      const passed = evaluateCondition(
        value,
        node.data.operator || ">",
        Number(node.data.threshold ?? 30)
      );

      logs.push(
        `Condition: ${value} ${node.data.operator || ">"} ${node.data.threshold ?? 30} = ${passed}`
      );
      notifyLogs([...logs]);

      return { value, passed };
    }),
    filter((result) => result.passed),
    map(({ value }) => {
      edges
        .filter((edge) => edge.source === nodeId)
        .forEach((edge) => onEdgeActivity(edge.id));

      return value;
    })
  );

  streams.set(nodeId, conditionStream);
  return conditionStream;
}

    // Math nodes combine input streams and calculate results
    if (MATH_LABELS.includes(label)) {
      const mathStream = combineLatest(sourceStreams).pipe(
        map((values) => {
          const result = calculate(label, values);
          edges
  .filter((edge) => edge.source === nodeId)
  .forEach((edge) => onEdgeActivity(edge.id));

          if (typeof result === "number" && Number.isFinite(result)) {
            const formatted = Number(result.toFixed(2));
            logs.push(`${label}: ${formatted}`);
            return formatted;
          }

          logs.push(`${label}: Unable to calculate`);
          return result;
        })
      );

      streams.set(nodeId, mathStream);
      return mathStream;
    }

    // Action nodes consume values from upstream streams
if (ACTION_LABELS.includes(label)) {
  const actionStream = combineLatest(sourceStreams).pipe(
    map((values) => {
      const value = values[0];

      logs.push(`${label} triggered with value: ${value}`);

      if (label === "SMS Alert") {
        fetch("http://localhost:5000/api/alerts/mock-sms", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: `NexusFlow alert: sensor workflow produced value ${value}`,
            sensorType: "generic",
            value,
          }),
        })
          .then((response) => {
            if (!response.ok) {
              throw new Error(`Alert request failed: ${response.status}`);
            }
            return response.json();
          })
          .then((result) => {
            console.log("Mock SMS alert response:", result);
          })
          .catch((error) => {
            console.error("Mock SMS alert failed:", error);
          });
      }

      return value;
    })
  );

  streams.set(nodeId, actionStream);
  return actionStream;
}

    return null;
  }

  nodes.forEach((node) => buildStream(node.id));

    let activeSubscriptions = [];

  return {
    success: true,
    logs: ["Workflow compiled successfully."],

    execute(onLogs = () => {}) {
      notifyLogs = onLogs;
      // Stop any previous run before starting another
      activeSubscriptions.forEach((subscription) =>
        subscription.unsubscribe()
      );
      activeSubscriptions = [];

      logs.length = 0;

      const actionNodes = nodes.filter((node) =>
        ACTION_LABELS.includes(node.data.label)
      );

      const targets = actionNodes.length
        ? actionNodes
        : nodes.filter(
            (node) => !edges.some((edge) => edge.source === node.id)
          );

      targets.forEach((node) => {
        const stream = buildStream(node.id);

        if (stream) {
          activeSubscriptions.push(
            stream.subscribe({
              next: () => onLogs([...logs]),
              error: (error) => {
                logs.push(`Execution error: ${error.message}`);
                onLogs([...logs]);
              },
            })
          );
        }
      });

      onLogs([...logs]);
    },

    stop() {
      activeSubscriptions.forEach((subscription) =>
        subscription.unsubscribe()
      );
      activeSubscriptions = [];
    },
  };
}