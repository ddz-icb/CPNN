import { getEndpointIdText, getLinkDirection, getUndirectedLinkKey, LINK_DIRECTIONS } from "../graph_calculations/graphLinkUtils.js";

export function getChevronOutwardRank(layout) {
  const laneCount = layout?.laneCount ?? 1;
  if (!Number.isFinite(laneCount) || laneCount <= 1) return 0;

  const laneIndex = layout?.laneIndex ?? (laneCount - 1) / 2;
  if (!Number.isFinite(laneIndex)) return 0;

  return Math.abs(laneIndex - (laneCount - 1) / 2);
}

export function getParallelLinkLayoutData(links = []) {
  const groups = new Map();

  links.forEach((link, index) => {
    const sourceId = getEndpointIdText(link?.source);
    const targetId = getEndpointIdText(link?.target);
    const key = getUndirectedLinkKey(sourceId, targetId);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ link, index, sourceId, targetId });
  });

  const layouts = new Map();
  groups.forEach((group) => {
    const center = (group.length - 1) / 2;
    group.forEach((entry, laneIndex) => {
      const canonicalOrientation = entry.sourceId <= entry.targetId;
      const laneOffset = (laneIndex - center) * (canonicalOrientation ? 1 : -1);
      layouts.set(entry.index, { laneIndex, laneCount: group.length, laneOffset });
    });
  });

  return layouts;
}

export function getParallelShift(layout, laneSpacing) {
  return (layout?.laneOffset ?? 0) * laneSpacing;
}

export function getLineGeometry(link, laneSpacing, layout = null, minLength = 0) {
  const sourceXBase = link?.source?.x;
  const sourceYBase = link?.source?.y;
  const targetXBase = link?.target?.x;
  const targetYBase = link?.target?.y;
  const dx = targetXBase - sourceXBase;
  const dy = targetYBase - sourceYBase;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!Number.isFinite(length) || length <= 0 || length < minLength) return null;

  const shift = getParallelShift(layout, laneSpacing);
  const offsetX = shift * (-dy / length);
  const offsetY = shift * (dx / length);

  return {
    sourceXBase,
    sourceYBase,
    targetXBase,
    targetYBase,
    sourceX: sourceXBase + offsetX,
    sourceY: sourceYBase + offsetY,
    targetX: targetXBase + offsetX,
    targetY: targetYBase + offsetY,
    offsetX,
    offsetY,
    shift,
  };
}

export function getChevronRenderEntries(links = [], layouts = getParallelLinkLayoutData(links)) {
  return (links ?? [])
    .map((link, index) => ({ link, index, layout: layouts.get(index) }))
    .filter(({ link }) => getLinkDirection(link) !== LINK_DIRECTIONS.BOTH)
    .sort((a, b) => getChevronOutwardRank(b.layout) - getChevronOutwardRank(a.layout) || a.index - b.index);
}

