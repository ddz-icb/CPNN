import assert from "node:assert/strict";
import { test } from "node:test";

import { ADDITIONAL_LINK_ATTRIBS } from "../../../../../src/components/domain/service/enrichment/additionalLinkEnrichment.js";
import { drawLineCanvas } from "../../../../../src/components/domain/service/canvas_drawing/canvasLinkRenderer.js";

function createRecordingContext() {
  const strokes = [];
  let path = [];
  let dash = [];
  return {
    strokes,
    globalAlpha: 1,
    beginPath() { path = []; },
    moveTo(x, y) { path.push(["move", x, y]); },
    lineTo(x, y) { path.push(["line", x, y]); },
    setLineDash(value) { dash = [...value]; },
    stroke() { strokes.push({ path: [...path], dash: [...dash], width: this.lineWidth }); },
    closePath() {},
    save() {},
    restore() {},
  };
}

test("canvas links keep dotted bodies and directed chevrons separate", () => {
  const ctx = createRecordingContext();
  const link = {
    source: { x: 0, y: 0 },
    target: { x: 100, y: 0 },
    attrib: ADDITIONAL_LINK_ATTRIBS[0],
    directed: true,
  };

  drawLineCanvas(ctx, link, 2, ["#123456"], { [link.attrib]: 0 });

  assert.equal(ctx.strokes.length, 2);
  assert.deepEqual(ctx.strokes[0].path, [["move", 0, 0], ["line", 100, 0]]);
  assert.ok(ctx.strokes[0].dash.length > 0);
  assert.deepEqual(ctx.strokes[1].dash, []);
  assert.ok(ctx.strokes[1].path.length > 0);
});

test("canvas links use the assigned parallel lane without changing the source link", () => {
  const ctx = createRecordingContext();
  const link = { source: { x: 0, y: 0 }, target: { x: 100, y: 0 }, attrib: "primary", directed: false };

  drawLineCanvas(ctx, link, 2, ["#123456"], { primary: 0 }, { layout: { laneOffset: 1 }, drawChevron: false });

  assert.deepEqual(ctx.strokes.map(({ path }) => path), [[["move", 0, 2], ["line", 100, 2]]]);
  assert.deepEqual(link.source, { x: 0, y: 0 });
});
