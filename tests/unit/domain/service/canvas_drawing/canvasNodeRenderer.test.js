import assert from "node:assert/strict";
import { test } from "node:test";

import { drawCircleCanvas } from "../../../../../src/components/domain/service/canvas_drawing/canvasNodeRenderer.js";

test("canvas nodes use rendered coordinates and fill each attribute sector with its mapped color", () => {
  const fills = [];
  const arcs = [];
  const ctx = {
    beginPath() {},
    arc(...args) { arcs.push(args); },
    fill() { fills.push(this.fillStyle); },
    stroke() {},
    moveTo() {},
    closePath() {},
  };

  drawCircleCanvas(
    ctx,
    { x: 1, y: 2, attribs: ["kinase", "membrane"] },
    { x: 10, y: 20 },
    "#000000",
    ["#ff0000", "#00ff00"],
    { kinase: 0, membrane: 1 },
  );

  assert.deepEqual(fills, ["#ff0000", "#00ff00"]);
  assert.deepEqual(arcs.map(([x, y]) => [x, y]), [[10, 20], [10, 20]]);
});
