import canvasToSvg from "canvas-to-svg";
import { DEFAULT_FONT_SIZE, NODE_LABEL_OFFSET_Y, radius } from "../canvas_drawing/drawingConstants.js";
import { rimRadiusFactor, rimWidthFactor } from "../canvas_drawing/sphereShading.js";
import { getNodeIdName } from "../parsing/nodeIdParsing.js";
import { NODE_HIGHLIGHT_OUTER_RADIUS } from "./exportHighlights.js";

function computeNodeBounds(node, mapEntry, tempCtx) {
  const labelVisible = node.labelVisible ?? mapEntry?.nodeLabel?.visible ?? false;
  const labelText = node.labelText ?? mapEntry?.nodeLabel?.text ?? getNodeIdName(node.id);
  const labelX = node.labelX ?? mapEntry?.nodeLabel?.x ?? node.x;
  const scale = node.scale ?? mapEntry?.circle?.scale?.x ?? 1;
  const labelY = node.labelY ?? mapEntry?.nodeLabel?.y ?? node.y + NODE_LABEL_OFFSET_Y * scale;
  const fontSize = node.labelFontSize ?? mapEntry?.nodeLabel?._fontSize ?? DEFAULT_FONT_SIZE;
  const nodeRadius = radius * scale;
  const rimOuterRadius = nodeRadius * (rimRadiusFactor + rimWidthFactor);
  const highlightRadius = NODE_HIGHLIGHT_OUTER_RADIUS * scale;
  const paddedRadius = Math.max(nodeRadius, rimOuterRadius, highlightRadius) + 2;
  const labelDrawY = labelY + 10;

  if (labelVisible) tempCtx.font = `${fontSize}px sans-serif`;
  const textWidth = labelVisible ? tempCtx.measureText(labelText).width : 0;
  const labelXMin = labelVisible ? labelX - textWidth / 2 : node.x;
  const labelXMax = labelVisible ? labelX + textWidth / 2 : node.x;

  return {
    minX: Math.min(node.x - paddedRadius, labelXMin - 10),
    maxX: Math.max(node.x + paddedRadius, labelXMax + 10),
    minY: Math.min(node.y - paddedRadius, labelDrawY - 10),
    maxY: Math.max(node.y + paddedRadius, labelDrawY + 10),
  };
}

export function measureGraphBounds(graphData, nodeMap, { extraSegments = [] } = {}) {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  const tempCtx = document.createElement("canvas").getContext("2d");

  for (const node of graphData.nodes) {
    const { minX: nx, maxX: nX, minY: ny, maxY: nY } = computeNodeBounds(node, nodeMap?.[node.id], tempCtx);
    minX = Math.min(minX, nx);
    maxX = Math.max(maxX, nX);
    minY = Math.min(minY, ny);
    maxY = Math.max(maxY, nY);
  }

  for (const seg of extraSegments) {
    if (!seg) continue;
    const points = [seg.p1, seg.p2].filter(Boolean);
    for (const p of points) {
      if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
  }

  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

export function createSvgContext(bounds, canvasFactory) {
  const createCtx = canvasFactory || (() => new canvasToSvg(bounds.width, bounds.height));
  const ctx = createCtx();
  const svgElement = ctx.getSvg();
  svgElement.setAttribute("viewBox", `${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`);
  svgElement.setAttribute("width", bounds.width);
  svgElement.setAttribute("height", bounds.height);
  return { ctx, svgElement };
}

