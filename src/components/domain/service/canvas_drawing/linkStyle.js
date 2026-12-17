import { getEndpointId } from "../graph_calculations/graphLinkUtils.js";

const LINK_WIDTH_MIN = 0.1;
const LINK_WIDTH_MAX = 3;
const LINK_DEPTH_SCALE_MIN = 0.1;
const LINK_DEPTH_SCALE_MAX = 15;
const LINK_WIDTH_REFERENCE_COUNT = 50_000;
const LINK_WIDTH_REFERENCE_WIDTH = 0.5;
const LINK_WIDTH_LOG_EXPONENT = 3.5;
const DOTTED_LINE_DASH_MULTIPLIER = 1.8;
const DOTTED_LINE_GAP_MULTIPLIER = 1.8;
const MIN_DOTTED_DASH = 10;
const MIN_DOTTED_GAP = 2.5;
const LINK_HIGHLIGHT_WIDTH_SCALE = 2;

export const MIN_3D_LINK_SCREEN_LENGTH = 2;

export function getFocusLinkWidthScale(link, nodeId) {
  if (nodeId == null) return 1;
  return getEndpointId(link?.source) === nodeId || getEndpointId(link?.target) === nodeId
    ? LINK_HIGHLIGHT_WIDTH_SCALE
    : 1;
}

export function getLinkHighlightWidth(width, focusWidthScale = 1) {
  return width * focusWidthScale;
}

export function calculateLinkWidth(linkCount) {
  const count = Number.isFinite(linkCount) ? Math.max(10, linkCount) : 10;
  const logCount = Math.log10(count);
  const referenceLogCount = Math.log10(LINK_WIDTH_REFERENCE_COUNT);
  const width = LINK_WIDTH_REFERENCE_WIDTH * (referenceLogCount / logCount) ** LINK_WIDTH_LOG_EXPONENT;
  return roundToDecimals(clamp(width, LINK_WIDTH_MIN, LINK_WIDTH_MAX), 1);
}

export function get3DLinkDepthScale(sourceScale = 1, targetScale = sourceScale) {
  const source = Number(sourceScale);
  const target = Number(targetScale);
  const safeSource = Number.isFinite(source) && source > 0 ? source : 1;
  const safeTarget = Number.isFinite(target) && target > 0 ? target : safeSource;
  const averageScale = 2 / (1 / safeSource + 1 / safeTarget);

  return clamp(averageScale, LINK_DEPTH_SCALE_MIN, LINK_DEPTH_SCALE_MAX);
}

export function getDottedPattern(width) {
  const dash = Math.max(width * DOTTED_LINE_DASH_MULTIPLIER, MIN_DOTTED_DASH);
  const gap = Math.max(width * DOTTED_LINE_GAP_MULTIPLIER, MIN_DOTTED_GAP);
  return { dash, gap };
}

function roundToDecimals(value, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
