import assert from "node:assert/strict";
import { test } from "node:test";

import { buildTransitionGraphData } from "../../../../../src/components/domain/service/videography/graphTransitionData.js";
import { createVideoFrameSchedule, getFrameScheduleDurationMs } from "../../../../../src/components/domain/service/videography/videoCanvas.js";

test("video frame schedule gives encoders monotonic timestamps, positive durations and periodic keyframes", () => {
  const frames = createVideoFrameSchedule(2500, 10);

  assert.equal(frames.length, 26);
  assert.equal(frames[0].timestampUs, 0);
  assert.equal(frames.at(-1).timeMs, 2500);
  assert.deepEqual(frames.flatMap((frame, index) => frame.keyFrame ? [index] : []), [0, 20, 25]);
  assert.ok(frames.every((frame) => frame.durationUs > 0));
  assert.ok(frames.slice(1).every((frame, index) => frame.timestampUs > frames[index].timestampUs));
  assert.ok(getFrameScheduleDurationMs(frames) > 2500);
});

test("graph transition moves shared nodes and fades links with their endpoints", () => {
  const from = {
    nodes: [{ id: "A", x: 0, y: 0 }, { id: "B", x: 10, y: 0 }],
    links: [{ source: "A", target: "B", attrib: "old" }],
  };
  const to = {
    nodes: [{ id: "A", x: 20, y: 0 }, { id: "C", x: 30, y: 0 }],
    links: [{ source: "A", target: "C", attrib: "new" }],
  };

  const quarter = buildTransitionGraphData(from, to, 0.25);
  const nodes = Object.fromEntries(quarter.nodes.map((node) => [node.id, node]));
  const links = Object.fromEntries(quarter.links.map((link) => [link.attrib, link]));

  assert.equal(nodes.A.x, 5);
  assert.equal(nodes.A.__alpha, 1);
  assert.equal(nodes.C.__alpha, 0.15625);
  assert.ok(nodes.B.__alpha > nodes.C.__alpha && nodes.B.__alpha < 0.5);
  assert.equal(links.new.__alpha, nodes.C.__alpha);
  assert.equal(links.old.__alpha, nodes.B.__alpha);
  assert.equal(from.nodes[0].x, 0);
  assert.equal(to.nodes[0].x, 20);
});
