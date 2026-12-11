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

test("graph keyframe snapshots retain metadata and attributes without sharing mutable data", () => {
  const graph = {
    nodes: [
      { id: "A", x: 1, y: 2, attribs: [{ name: "role", value: "kinase" }] },
      { id: "B", x: 3, y: 4, attribs: [] },
    ],
    links: [{ source: { id: "A" }, target: { id: "B" }, weight: 0.4, evidence: { source: "assay" } }],
    physics: { linkLength: 100 },
    filter: { selectedNodeIds: ["A"] },
  };

  const snapshot = captureGraphSnapshot(graph, null, "2d");
  graph.nodes[0].attribs[0].value = "changed";
  graph.links[0].evidence.source = "changed";
  graph.physics.linkLength = 200;
  graph.filter.selectedNodeIds.push("B");

  assert.deepEqual(snapshot.nodes[0].attribs, [{ name: "role", value: "kinase" }]);
  assert.deepEqual(snapshot.links[0], { source: "A", target: "B", weight: 0.4, evidence: { source: "assay" } });
  assert.deepEqual(snapshot.physics, { linkLength: 100 });
  assert.deepEqual(snapshot.filter, { selectedNodeIds: ["A"] });

  snapshot.physics.linkLength = 300;
  assert.equal(graph.physics.linkLength, 200);
});

test("3D keyframe snapshots retain projection-hidden nodes and their links", () => {
  const graph = {
    nodes: [{ id: "A", x: 1, y: 2, z: 3 }, { id: "B", x: 4, y: 5, z: 6 }],
    links: [{ source: "A", target: "B", weight: 0.7 }],
  };
  const nodeMap = {
    A: { circle: { visible: false, __hiddenByProjection: true }, node: { x: 1, y: 2, z: 30 } },
    B: { circle: { visible: true }, node: { x: 4, y: 5, z: 60 } },
  };

  const snapshot = captureGraphSnapshot(graph, nodeMap, "3d");

  assert.deepEqual(snapshot.nodes.map(({ id, z }) => [id, z]), [["A", 30], ["B", 60]]);
  assert.deepEqual(snapshot.links, [{ source: "A", target: "B", weight: 0.7 }]);
});
