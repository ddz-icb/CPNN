import { LINK_DIRECTIONS } from "../graph_calculations/graphLinkUtils.js";

const CHEVRON_MIN_SIZE = 5;
const CHEVRON_MAX_SIZE = 10;
const CHEVRON_POSITION_START = 0.44;
const CHEVRON_REPEAT_SPACING = 100;
const CHEVRON_MAX_REPEATS = 32;
const CHEVRON_LENGTH_FACTOR = 0.9;
const CHEVRON_FLARE_FACTOR = 0.7;

export const CHEVRON_STROKE_FACTOR = CHEVRON_LENGTH_FACTOR / Math.hypot(CHEVRON_LENGTH_FACTOR, CHEVRON_FLARE_FACTOR);
const CHEVRON_INNER_EXTENSION_FACTOR = CHEVRON_FLARE_FACTOR ** 2 / (CHEVRON_LENGTH_FACTOR ** 2 + CHEVRON_FLARE_FACTOR ** 2);

export function getOutsideSign(offset) {
  return Math.sign(offset) || 1;
}

export function getChevronExtension(layout, laneSpacing) {
  const laneIndex = layout?.laneIndex ?? 0;
  const laneCount = layout?.laneCount ?? 1;
  if (!Number.isFinite(laneIndex) || !Number.isFinite(laneCount) || laneCount <= 1) return 0;

  const center = (laneCount - 1) / 2;
  const distanceFromCenter = Math.abs(laneIndex - center);
  const outerDistance = (laneCount - 1) / 2;
  const laneDepth = Math.max(0, outerDistance - distanceFromCenter);
  return laneDepth * Math.abs(laneSpacing) * CHEVRON_INNER_EXTENSION_FACTOR;
}

export function getChevronGeometry(x1, y1, x2, y2, direction, offsetX = 0, offsetY = 0, width = 1, scale = 1, outsideSign = 1, extension = 0) {
  if (direction === LINK_DIRECTIONS.BOTH) return null;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!Number.isFinite(length) || length <= 0) return null;

  const unitX = dx / length;
  const unitY = dy / length;
  const perpendicularX = -dy / length;
  const perpendicularY = dx / length;
  const size = Math.min(CHEVRON_MAX_SIZE, Math.max(CHEVRON_MIN_SIZE, width * 3.5)) * scale;
  const halfLength = size * 0.45;
  const centerX = x1 + dx * CHEVRON_POSITION_START + offsetX;
  const centerY = y1 + dy * CHEVRON_POSITION_START + offsetY;
  const tipX = centerX + unitX * halfLength;
  const tipY = centerY + unitY * halfLength;
  const baseWing = size * CHEVRON_FLARE_FACTOR;
  const wing = baseWing + extension;
  const longitudinalSpan = size * CHEVRON_LENGTH_FACTOR * (wing / baseWing);

  const repeatCount = Math.min(CHEVRON_MAX_REPEATS, Math.max(1, Math.floor(length / (CHEVRON_REPEAT_SPACING * scale))));
  const repeatStart = repeatCount === 1 ? 0 : 0.5 / repeatCount - CHEVRON_POSITION_START;

  return {
    repeatCount,
    repeatStartX: dx * repeatStart,
    repeatStartY: dy * repeatStart,
    repeatStepX: dx / repeatCount,
    repeatStepY: dy / repeatCount,
    tipX,
    tipY,
    firstX: tipX - unitX * longitudinalSpan + perpendicularX * wing * outsideSign,
    firstY: tipY - unitY * longitudinalSpan + perpendicularY * wing * outsideSign,
  };
}
