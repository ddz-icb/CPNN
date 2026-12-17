import { radius } from "../canvas_drawing/drawingConstants.js";
import { getFocusLinkWidthScale, getLinkHighlightWidth } from "../canvas_drawing/linkStyle.js";
import { getEndpointIdText, getLinkIdText, getUndirectedLinkKey } from "../graph_calculations/graphLinkUtils.js";

export const NODE_HIGHLIGHT_OUTER_RADIUS = radius + 11.5;
const LINK_HIGHLIGHT_STROKES = [
  { outset: 4.5, alpha: 0.6 },
  { outset: 2, alpha: 0.8 },
];
const SVG_LINK_HIGHLIGHT_ALPHA_SCALE = 0.7;
const LINK_HIGHLIGHT_ENDPOINT_INSET = radius + 1;

export function drawNodeHighlightIfActive(ctx, node, nodeIdSet, color, scale = 1, alpha = 1) {
  if (!node || !nodeIdSet?.has?.(String(node.id)) || !color) return;

  const centerX = node.x ?? 0;
  const centerY = node.y ?? 0;
  const safeScale = Number.isFinite(scale) ? scale : 1;
  const rings = [
    { radius: radius + 4, width: 3, alpha: 1 },
    { radius: radius + 8, width: 2, alpha: 0.7 },
    { radius: radius + 11, width: 1, alpha: 0.4 },
  ];

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = color;
  for (const ring of rings) {
    ctx.beginPath();
    ctx.globalAlpha = ring.alpha * alpha;
    ctx.lineWidth = ring.width * safeScale;
    ctx.arc(centerX, centerY, ring.radius * safeScale, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function getHighlightBundleKey(link, index) {
  const sourceId = getEndpointIdText(link?.__sourceId ?? link?.source);
  const targetId = getEndpointIdText(link?.__targetId ?? link?.target);
  return getUndirectedLinkKey(sourceId, targetId) ?? getLinkIdText(link, index, link?.__sourceId, link?.__targetId);
}

export function drawLinkHighlightIfActive(ctx, link, index, linkIdSet, color, linkWidth, widthScale = 1, layout = null, highlightedBundles = null, alphas = null, focusWidthScale = 1) {
  const linkIndex = Number.isInteger(link?.__linkIndex) ? link.__linkIndex : index;
  const linkId = getLinkIdText(link, linkIndex, link?.__sourceId, link?.__targetId);
  if (!link || !linkIdSet?.has?.(linkId) || !color) return;

  const bundleKey = getHighlightBundleKey(link, linkIndex);
  if (highlightedBundles?.has(bundleKey)) return;
  highlightedBundles?.add(bundleKey);

  const sourceX = link.source?.x;
  const sourceY = link.source?.y;
  const targetX = link.target?.x;
  const targetY = link.target?.y;
  if (![sourceX, sourceY, targetX, targetY].every(Number.isFinite)) return;

  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!Number.isFinite(length) || length <= 0) return;

  const depthScale = getDepthScale(widthScale);
  const trimmed = getTrimmedLineEndpoints(sourceX, sourceY, targetX, targetY, LINK_HIGHLIGHT_ENDPOINT_INSET * depthScale);
  const laneCount = Math.max(1, layout?.laneCount ?? 1);
  const bundleWidth = getBaseLinkWidth(linkWidth) * getDepthScale(widthScale) * getLinkAttribCount(link) * laneCount;

  ctx.save();
  ctx.globalAlpha *= getSelectionAlpha(linkId, alphas);
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.setLineDash([]);
  const baseAlpha = ctx.globalAlpha;
  // canvas-to-svg ignores lighter compositing, so prevent nested strokes from stacking darker in SVG/PDF exports.
  const useSvgOpacityCompensation = isSvgContext(ctx);
  let previousTargetAlpha = 0;

  for (const stroke of LINK_HIGHLIGHT_STROKES) {
    const targetAlpha = baseAlpha * stroke.alpha * (useSvgOpacityCompensation ? SVG_LINK_HIGHLIGHT_ALPHA_SCALE : 1);
    ctx.beginPath();
    ctx.globalAlpha = useSvgOpacityCompensation
      ? getLayerAlphaForTarget(targetAlpha, previousTargetAlpha)
      : targetAlpha;
    ctx.lineWidth = getLinkHighlightWidth(bundleWidth + stroke.outset * getDepthScale(widthScale) * 2, focusWidthScale);
    ctx.moveTo(trimmed.sourceX, trimmed.sourceY);
    ctx.lineTo(trimmed.targetX, trimmed.targetY);
    ctx.stroke();
    previousTargetAlpha = Math.max(previousTargetAlpha, targetAlpha);
  }

  ctx.restore();
}

function isSvgContext(ctx) {
  return typeof ctx?.getSvg === "function";
}

function getLayerAlphaForTarget(targetAlpha, previousTargetAlpha) {
  const target = clamp(targetAlpha, 0, 1);
  const previous = clamp(previousTargetAlpha, 0, target);
  if (target <= previous) return 0;
  if (previous >= 1) return 0;
  return (target - previous) / (1 - previous);
}

function getBaseLinkWidth(width) {
  const numericWidth = Number(width);
  return Number.isFinite(numericWidth) && numericWidth > 0 ? numericWidth : 1;
}

function getDepthScale(scale) {
  const numericScale = Number(scale);
  return Number.isFinite(numericScale) && numericScale > 0 ? numericScale : 1;
}

function getLinkAttribCount(link) {
  return link?.attrib === undefined || link?.attrib === null ? 0 : 1;
}

function getTrimmedLineEndpoints(x1, y1, x2, y2, endpointInset = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  const inset = Number(endpointInset);

  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(inset) || inset <= 0) {
    return { sourceX: x1, sourceY: y1, targetX: x2, targetY: y2 };
  }

  const safeInset = Math.min(inset, Math.max(0, length / 2 - 0.5));
  if (safeInset <= 0) {
    return { sourceX: x1, sourceY: y1, targetX: x2, targetY: y2 };
  }

  const unitX = dx / length;
  const unitY = dy / length;

  return {
    sourceX: x1 + unitX * safeInset,
    sourceY: y1 + unitY * safeInset,
    targetX: x2 - unitX * safeInset,
    targetY: y2 - unitY * safeInset,
  };
}

export function getRenderAlpha(item) {
  const alpha = Number.parseFloat(item?.__alpha);
  if (!Number.isFinite(alpha)) return 1;
  return clamp(alpha, 0, 1);
}

export function getSelectionAlpha(id, alphas) {
  const alpha = alphas?.[String(id)];
  return Number.isFinite(alpha) ? clamp(alpha, 0, 1) : 1;
}

export function getInterpolatedFocusAlpha(link, fromNodeId, toNodeId, progress) {
  const getAlpha = (nodeId) => nodeId == null || String(getEndpointIdText(link?.__sourceId ?? link?.source)) === String(nodeId)
    || String(getEndpointIdText(link?.__targetId ?? link?.target)) === String(nodeId) ? 1 : 0.15;
  const t = clamp(Number.isFinite(progress) ? progress : 1, 0, 1);
  return getAlpha(fromNodeId) * (1 - t) + getAlpha(toNodeId) * t;
}

export function getInterpolatedFocusWidthScale(link, fromNodeId, toNodeId, progress) {
  const fromScale = getFocusLinkWidthScale(link, fromNodeId);
  const toScale = getFocusLinkWidthScale(link, toNodeId);
  const t = clamp(Number.isFinite(progress) ? progress : 1, 0, 1);
  return fromScale * (1 - t) + toScale * t;
}

export function toNodeIdSet(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  return new Set(ids.map((id) => String(id)));
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
