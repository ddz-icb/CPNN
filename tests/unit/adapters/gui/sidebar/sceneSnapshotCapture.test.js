import assert from "node:assert/strict";
import { test } from "node:test";

import { captureGraphSnapshot } from "../../../../../src/components/adapters/gui/sidebar/sceneSnapshotCapture.js";

test("captures rendered node positions and omits hidden nodes with their links", () => {
  const graph = {
    nodes: [{ id: "A", x: 1, y: 2 }, { id: "B", x: 3, y: 4 }, { id: "C", x: 5, y: 6 }],
    links: [
      { source: { id: "A" }, target: { id: "B" }, weight: 0.4 },
      { source: { id: "B" }, target: { id: "C" }, weight: 0.9 },
      { source: { id: "A" }, target: { id: "C" }, weight: 0.7 },
    ],
  };
  const nodeMap = {
    A: { circle: { x: 10, y: 20, visible: true }, nodeLabel: { x: 11, y: 21, text: "Alpha" } },
    B: { circle: { __hiddenByFilter: true } },
    C: { circle: { x: 50, y: 60, visible: true } },
  };

  const snapshot = captureGraphSnapshot(graph, nodeMap, "2d");

  assert.deepEqual(snapshot.nodes.map(({ id }) => id), ["A", "C"]);
  assert.deepEqual([snapshot.nodes[0].x, snapshot.nodes[0].y, snapshot.nodes[0].labelText], [10, 20, "Alpha"]);
  assert.deepEqual(snapshot.links, [{ source: "A", target: "C", weight: 0.7 }]);
  assert.equal(graph.nodes[0].x, 1);
});
