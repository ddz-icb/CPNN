import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createCameraKeyframe,
  moveKeyframeById,
  removeKeyframeById,
  updateKeyframeById,
} from "../../../../../src/components/domain/service/videography/cameraPathKeyframes.js";

test("capturing a keyframe preserves its view when the live capture changes", () => {
  const captured = {
    mode: "3d",
    view: { x: 10, y: 20, z: 30, fov: 500, orientation: { x: 0, y: 0, z: 0, w: 1 }, orbitCenter: { x: 1, y: 2, z: 3 } },
  };
  const keyframe = createCameraKeyframe({ captured, index: 0, transitionSeconds: 2, holdSeconds: 1 });

  captured.view.x = 100;
  captured.view.orbitCenter.x = 9;

  assert.deepEqual(keyframe.view, {
    x: 10, y: 20, z: 30, fov: 500, orientation: { x: 0, y: 0, z: 0, w: 1 }, orbitCenter: { x: 1, y: 2, z: 3 },
  });
});

test("editing and reordering keyframes preserve each frame's graph and scene snapshots", () => {
  const firstScene = { graphSnapshot: { nodes: [{ id: "A", x: 1 }], links: [] }, physicsSnapshot: { linkLength: 100 } };
  const secondScene = { graphSnapshot: { nodes: [{ id: "A", x: 8 }], links: [] }, physicsSnapshot: { linkLength: 200 } };
  const original = [
    { id: "first", scene: firstScene, transitionSeconds: 2 },
    { id: "second", scene: secondScene, transitionSeconds: 3 },
  ];

  const edited = updateKeyframeById(original, "second", { transitionSeconds: 4 });
  const moved = moveKeyframeById(edited, "second", -1);
  const remaining = removeKeyframeById(moved, "first");

  assert.deepEqual(remaining.map(({ id }) => id), ["second"]);
  assert.equal(remaining[0].scene, secondScene);
  assert.equal(remaining[0].scene.graphSnapshot.nodes[0].x, 8);
  assert.equal(moved[1].scene, firstScene);
  assert.equal(original[1].transitionSeconds, 3);
  assert.deepEqual(original.map(({ id }) => id), ["first", "second"]);
});
