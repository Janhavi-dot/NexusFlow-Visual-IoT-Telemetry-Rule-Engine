import { Handle, Position } from "@xyflow/react";

// Map each accent colour to a pastel tint pair that works in the light theme.
const TINTS = {
  "#3b82f6": { bg: "#daeaf8", border: "#bfdbfe", text: "#1d4ed8" }, // blue
  "#8b5cf6": { bg: "#ede9fe", border: "#ddd6fe", text: "#6d28d9" }, // violet
  "#f59e0b": { bg: "#fef3c7", border: "#fde68a", text: "#b45309" }, // amber
  "#10b981": { bg: "#e6f4ee", border: "#bbf7d0", text: "#15803d" }, // green
  "#06b6d4": { bg: "#daeaf8", border: "#a5f3fc", text: "#0e7490" }, // cyan
};

function getTint(hex) {
  return TINTS[hex] || { bg: "#f0f3fb", border: "#d1d5db", text: "#374151" };
}

function CustomNode({ data, selected }) {
  const accent = data.accentColor || "#3b82f6";
  const tint   = getTint(accent);

  return (
    <div
      className="custom-node"
      style={{
        borderColor: selected ? accent : "#d1d5db",
        boxShadow: selected
          ? `0 0 0 2px ${accent}55`
          : "0 2px 8px rgba(0,0,0,.07)",
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: accent, border: "2px solid #ffffff" }}
      />

      <div className="custom-node-head">
        <span
          className="custom-node-icon"
          style={{ color: tint.text, borderColor: tint.border, background: tint.bg }}
          aria-hidden="true"
        >
          {data.icon || "N"}
        </span>

        <div className="custom-node-copy">
          <div className="custom-node-title">{data.label || "Custom Node"}</div>
          <div className="custom-node-category" style={{ color: tint.text }}>
            {data.category || "Workflow Component"}
          </div>
        </div>
      </div>

      {data.description ? (
        <p className="custom-node-description">{data.description}</p>
      ) : null}

      <Handle
        type="source"
        position={Position.Right}
        style={{ background: accent, border: "2px solid #ffffff" }}
      />
    </div>
  );
}

export default CustomNode;
