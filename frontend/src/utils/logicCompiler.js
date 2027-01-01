import { combineLatest } from "rxjs";
import { filter, map, scan, shareReplay } from "rxjs/operators";
import { API_BASE_URL } from "../config";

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

export function compileWorkflow(nodes, edges, telemetry$, onEdgeActivity = () => {}) {
  const logs = [];
  const pushLog = (message) => {
    logs.push(message);
    if (logs.length > 200) logs.splice(0, logs.length - 200);
  };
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

  const invalidInputs = nodes.filter((node) => {
    const label = node.data.label;
    const count = (incoming[node.id] || []).length;
    if (SENSOR_LABELS.includes(label)) return count > 0;
    if (ACTION_LABELS.includes(label) || CONDITION_LABELS.includes(label)) return count !== 1;
    if (MATH_LABELS.includes(label)) {
      const movingAverage = label === "Moving Average" || label === "Moving Average Filter";
      return movingAverage ? count !== 1 : count === 0 || count > 2;
    }
    return false;
  });

  if (invalidInputs.length) {
    return {
      success: false,
      logs: invalidInputs.map((node) => {
        const label = node.data.label;
        const count = (incoming[node.id] || []).length;
        if (SENSOR_LABELS.includes(label)) return `${label} cannot have incoming connections.`;
        if (ACTION_LABELS.includes(label) || CONDITION_LABELS.includes(label)) return `${label} needs exactly one input connection.`;
        return `${label} needs ${count === 0 ? "at least one" : "no more than two"} input connections.`;
      }),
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

  pushLog(`${label}: ${value}`);

  edges
    .filter((edge) => edge.source === nodeId)
    .forEach((edge) => onEdgeActivity(edge.id));

  return value;
})
      ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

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

      pushLog(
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
  ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  streams.set(nodeId, conditionStream);
  return conditionStream;
}

    // Math nodes combine input streams and calculate results
    if (MATH_LABELS.includes(label)) {
      const isMovingAverage = label === "Moving Average" || label === "Moving Average Filter";
      const mathStream = isMovingAverage
        ? sourceStreams[0].pipe(
          filter((value) => typeof value === "number" && Number.isFinite(value)),
          scan((history, value) => {
            const windowSize = Math.max(1, Math.min(1000, Number(node.data.windowSize) || 5));
            const next = [...history, value].slice(-windowSize);
            return { history: next, average: next.reduce((sum, sample) => sum + sample, 0) / next.length };
          }, { history: [], average: 0 }),
          map(({ average }) => Number(average.toFixed(2))),
          map((value) => {
            pushLog(`${label}: ${value}`);
            edges.filter((edge) => edge.source === nodeId).forEach((edge) => onEdgeActivity(edge.id));
            notifyLogs([...logs]);
            return value;
          }),
          shareReplay({ bufferSize: 1, refCount: true })
        )
        : combineLatest(sourceStreams).pipe(
        map((values) => {
          const result = calculate(label, values);
          edges
  .filter((edge) => edge.source === nodeId)
  .forEach((edge) => onEdgeActivity(edge.id));

          if (typeof result === "number" && Number.isFinite(result)) {
            const formatted = Number(result.toFixed(2));
            pushLog(`${label}: ${formatted}`);
            return formatted;
          }

          pushLog(`${label}: Unable to calculate`);
          return undefined;
        })
      ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

      streams.set(nodeId, mathStream);
      return mathStream;
    }

    // Action nodes consume values from upstream streams
if (ACTION_LABELS.includes(label)) {
  const actionStream = combineLatest(sourceStreams).pipe(
    map((values) => {
      const value = values[0];

      pushLog(`${label} triggered with value: ${value}`);

      if (label === "SMS Alert") {
        fetch(`${API_BASE_URL}/api/alerts/mock-sms`, {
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
            pushLog(result.message || "Mock SMS alert accepted by backend.");
            notifyLogs([...logs]);
          })
          .catch((error) => {
            pushLog(`Alert delivery failed: ${error.message}`);
            notifyLogs([...logs]);
          });
      } else {
        pushLog(`${label} is not configured yet; no notification was sent.`);
        notifyLogs([...logs]);
      }

      return value;
    })
  ).pipe(shareReplay({ bufferSize: 1, refCount: true }));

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
                pushLog(`Execution error: ${error.message}`);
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
