import assert from "node:assert/strict";
import { test } from "node:test";

import { build2DFrameGraphData } from "../../../../../src/components/domain/service/download/frameGraphData.js";

test("video frame data rebinds links to rendered nodes and discards missing endpoints", () => {
  const graph = {
    nodes: [{ id: "A", x: 10, y: 20 }, { id: "B", x: 40, y: 60 }],
    links: [
      { source: { id: "A" }, target: { id: "B" }, weight: 0.8 },
      { source: "A", target: "missing", weight: 0.2 },
    ],
  };
  const nodeMap = { A: { nodeLabel: { text: "Alpha", _fontSize: 15 } } };

  const frame = build2DFrameGraphData(graph, nodeMap, { showNodeLabels: true });

  assert.equal(frame.nodes[0].labelText, "Alpha");
  assert.equal(frame.nodes[0].labelFontSize, 15);
  assert.equal(frame.nodes[0].labelVisible, true);
  assert.deepEqual(frame.links, [{
    source: { x: 10, y: 20, scale: 1, depth: 0 },
    target: { x: 40, y: 60, scale: 1, depth: 0 },
    weight: 0.8,
    __linkIndex: 0,
    __sourceId: "A",
    __targetId: "B",
    depth: 0,
  }]);
  assert.deepEqual(graph.links[0].source, { id: "A" });
});
