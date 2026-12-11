import assert from "node:assert/strict";
import { test } from "node:test";

import { getFrameRenderContext } from "../../../../../src/components/domain/service/videography/cameraPathFrameContext.js";
import { createCameraPathTimeline, sampleCameraPathAtMs } from "../../../../../src/components/domain/service/videography/cameraPathTimeline.js";

test("rendered frames use each keyframe's captured graph and scene instead of changed live data", () => {
  const firstGraph = { nodes: [{ id: "A", x: 1, y: 2, attribs: ["first"] }], links: [], metadata: { revision: 1 } };
  const secondGraph = { nodes: [{ id: "A", x: 9, y: 2, attribs: ["second"] }], links: [], metadata: { revision: 2 } };
  const keyframes = [
    {
      mode: "2d", view: { centerX: 0, centerY: 0, zoom: 1 }, holdSeconds: 1,
      scene: {
        graphSnapshot: firstGraph, viewportSnapshot: { width: 100, height: 80 },
        searchSnapshot: { highlightedNodeIds: ["A"] },
        appearanceSnapshot: { showNodeLabels: true, linkWidth: 2 },
        colorschemeSnapshot: { nodeColorscheme: ["#111111"] },
      },
    },
    {
      mode: "2d", view: { centerX: 10, centerY: 0, zoom: 2 }, transitionSeconds: 1, easing: "linear", holdSeconds: 1,
      scene: {
        graphSnapshot: secondGraph, viewportSnapshot: { width: 200, height: 160 },
        searchSnapshot: { highlightedNodeIds: [] },
        appearanceSnapshot: { showNodeLabels: false, linkWidth: 4 },
        colorschemeSnapshot: { nodeColorscheme: ["#eeeeee"] },
      },
    },
  ];
  const fallback = { graphData: { nodes: [{ id: "live", x: 99 }], links: [] }, nodeMap: { live: {} }, container: { width: 50, height: 50 } };
  const timeline = createCameraPathTimeline(keyframes);
  const frameAt = (timeMs) => getFrameRenderContext(sampleCameraPathAtMs(timeline, timeMs), fallback);

  const first = frameAt(500);
  const transition = frameAt(1500);
  const second = frameAt(2500);

  assert.equal(first.graphData, firstGraph);
  assert.equal(second.graphData, secondGraph);
  assert.equal(first.nodeMap, null);
  assert.deepEqual(first.container, { width: 100, height: 80 });
  assert.deepEqual(second.container, { width: 200, height: 160 });
  assert.deepEqual(first.drawParams.highlightNodeIds, ["A"]);
  assert.deepEqual(second.drawParams.highlightNodeIds, []);
  assert.deepEqual(first.drawParams.nodeColorscheme, ["#111111"]);
  assert.deepEqual(second.drawParams.nodeColorscheme, ["#eeeeee"]);
  assert.equal(transition.graphData.nodes[0].x, 5);
  assert.equal(firstGraph.nodes[0].x, 1);
  assert.equal(secondGraph.nodes[0].x, 9);
});
