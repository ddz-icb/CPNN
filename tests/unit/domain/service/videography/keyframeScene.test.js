import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  interpolateKeyframePhysics,
  reuseEquivalentGraphSnapshot,
} from "../../../../../src/components/domain/service/videography/keyframeScene.js";

describe("keyframe scene data", () => {
  test("interpolates numeric physics while switching boolean forces at the transition", () => {
    const from = { scene: { physicsSnapshot: { linkLength: 100, linkLengthText: "100", elevationStrength: 2, linkForce: true } } };
    const to = { scene: { physicsSnapshot: { linkLength: 300, linkLengthText: "300", elevationStrength: 6, linkForce: false } } };

    assert.deepEqual(interpolateKeyframePhysics(from, to, 0.25), {
      linkLength: 150,
      linkLengthText: "150",
      elevationStrength: 3,
      elevationStrengthText: "3",
      linkForce: false,
    });
    assert.equal(interpolateKeyframePhysics(from, to, 2).linkLength, 300);
    assert.equal(from.scene.physicsSnapshot.linkLength, 100);
  });

  test("reuses unchanged graph snapshots but preserves changes to link data", () => {
    const previousGraph = {
      nodes: [{ id: "A", x: 1, y: 2, attribs: ["kinase"] }, { id: "B", x: 3, y: 4 }],
      links: [{ source: "A", target: "B", weight: 0.4, directed: false }],
    };
    const previousScene = { graphSnapshot: previousGraph };
    const sameGraph = structuredClone(previousGraph);
    assert.equal(reuseEquivalentGraphSnapshot({ graphSnapshot: sameGraph }, previousScene).graphSnapshot, previousGraph);

    const changedGraph = structuredClone(previousGraph);
    changedGraph.links[0].weight = 0.9;
    assert.equal(reuseEquivalentGraphSnapshot({ graphSnapshot: changedGraph }, previousScene).graphSnapshot, changedGraph);
  });
});
