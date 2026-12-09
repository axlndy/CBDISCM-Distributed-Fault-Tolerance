import { useCallback, useEffect, useState } from "react";
import { getNodeHealth } from "../api/analytics";

export default function NodeStatusBar() {
  const [nodes, setNodes] = useState([]);
  const [gatewayDown, setGatewayDown] = useState(false);

  const poll = useCallback(async () => {
    try {
      const data = await getNodeHealth();
      setNodes(data.nodes || []);
      setGatewayDown(false);
    } catch {
      setGatewayDown(true);
    }
  }, []);

  useEffect(() => {
    poll();
    const id = setInterval(poll, 4000);
    return () => clearInterval(id);
  }, [poll]);

  const upCount = nodes.filter((n) => n.up).length;
  const allUp = !gatewayDown && nodes.length > 0 && upCount === nodes.length;

  return (
    <div className="node-bar" aria-label="Distributed node status">
      <div className="node-bar-inner">
        <span className={`node-summary ${allUp ? "ok" : "warn"}`}>
          {gatewayDown
            ? "Gateway unreachable"
            : nodes.length === 0
            ? "Checking nodes…"
            : `${upCount}/${nodes.length} nodes online`}
        </span>

        <div className="node-pills">
          {nodes.map((node) => (
            <span
              key={node.id}
              className={`node-pill ${node.up ? "up" : "down"}`}
              title={
                node.up
                  ? `${node.label}: online${node.latency_ms != null ? ` (${node.latency_ms} ms)` : ""}`
                  : `${node.label}: offline`
              }
            >
              <span className="node-dot" aria-hidden="true" />
              {node.label}
            </span>
          ))}
        </div>

        <button type="button" className="node-refresh" onClick={poll} title="Refresh node status">
          Refresh
        </button>
      </div>
    </div>
  );
}
