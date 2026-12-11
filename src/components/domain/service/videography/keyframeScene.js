import { clamp, formatNumber } from "./cameraPathMath.js";

export const KEYFRAME_SCENE_ACTION_INHERIT = "inherit";
export const KEYFRAME_SCENE_ACTION_APPLY = "apply";
export const KEYFRAME_TOOLTIP_ACTION_OPEN = "open";
export const KEYFRAME_TOOLTIP_ACTION_CLOSE = "close";

const PHYSICS_NUMERIC_FIELDS = [
  "gravityStrength",
  "elevationStrength",
  "componentStrength",
  "nodeRepulsionStrength",
  "linkLength",
  "borderWidth",
  "borderHeight",
  "borderDepth",
  "communityForceStrength",
];

const PHYSICS_TEXT_FIELDS = {
  gravityStrength: "gravityStrengthText",
  elevationStrength: "elevationStrengthText",
  componentStrength: "componentStrengthText",
  nodeRepulsionStrength: "nodeRepulsionStrengthText",
  linkLength: "linkLengthText",
  borderWidth: "borderWidthText",
  borderHeight: "borderHeightText",
  borderDepth: "borderDepthText",
  communityForceStrength: "communityForceStrengthText",
};

const PHYSICS_BOOLEAN_FIELDS = ["circleForce", "elevationForce", "linkForce", "checkBorder"];

export function getKeyframeScene(keyframe) {
  const scene = keyframe?.scene ?? {};

  return {
    filterAction: getSnapshotAction(scene.filterAction, scene.filterSnapshot),
    filterSnapshot: scene.filterSnapshot ?? null,
    physicsAction: getSnapshotAction(scene.physicsAction, scene.physicsSnapshot),
    physicsSnapshot: scene.physicsSnapshot ?? null,
    searchSnapshot: scene.searchSnapshot ?? null,
    communitySnapshot: scene.communitySnapshot ?? null,
    appearanceSnapshot: scene.appearanceSnapshot ?? null,
    colorschemeSnapshot: scene.colorschemeSnapshot ?? null,
    themeSnapshot: scene.themeSnapshot ?? null,
    graphSnapshot: scene.graphSnapshot ?? null,
    viewportSnapshot: scene.viewportSnapshot ?? null,
    tooltipAction: getTooltipAction(scene.tooltipAction),
    tooltipNodeId: typeof scene.tooltipNodeId === "string" && scene.tooltipNodeId.length > 0 ? scene.tooltipNodeId : null,
    tooltipSnapshot: scene.tooltipSnapshot ?? null,
    focusNodeId: scene.focusNodeId ?? (scene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_OPEN ? scene.tooltipNodeId : null),
  };
}

function getSnapshotAction(action, snapshot) {
  return action === KEYFRAME_SCENE_ACTION_APPLY || snapshot != null
    ? KEYFRAME_SCENE_ACTION_APPLY
    : KEYFRAME_SCENE_ACTION_INHERIT;
}

function getTooltipAction(action) {
  if (action === KEYFRAME_SCENE_ACTION_APPLY || action === KEYFRAME_TOOLTIP_ACTION_OPEN) return KEYFRAME_TOOLTIP_ACTION_OPEN;
  if (action === KEYFRAME_TOOLTIP_ACTION_CLOSE) return KEYFRAME_TOOLTIP_ACTION_CLOSE;
  return KEYFRAME_SCENE_ACTION_INHERIT;
}

export function reuseEquivalentGraphSnapshot(scene, previousScene) {
  const graphSnapshot = scene?.graphSnapshot;
  const previousGraphSnapshot = previousScene?.graphSnapshot;
  if (!graphSnapshot || !previousGraphSnapshot || !isSameSnapshot(graphSnapshot, previousGraphSnapshot)) return scene;
  return { ...scene, graphSnapshot: previousGraphSnapshot };
}

export function interpolateKeyframePhysics(fromKeyframe, toKeyframe, t) {
  const fromPhysics = getKeyframeScene(fromKeyframe).physicsSnapshot;
  const toPhysics = getKeyframeScene(toKeyframe).physicsSnapshot;
  if (!fromPhysics || !toPhysics || isSameSnapshot(fromPhysics, toPhysics)) return null;

  const amount = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  const nextPhysics = cloneSerializable(amount < 0.5 ? fromPhysics : toPhysics);

  for (const field of PHYSICS_NUMERIC_FIELDS) {
    const fromValue = Number.parseFloat(fromPhysics[field]);
    const toValue = Number.parseFloat(toPhysics[field]);
    if (!Number.isFinite(fromValue) || !Number.isFinite(toValue)) continue;

    const value = fromValue + (toValue - fromValue) * amount;
    nextPhysics[field] = value;

    const textField = PHYSICS_TEXT_FIELDS[field];
    if (textField) nextPhysics[textField] = formatNumber(value, 4);
  }

  for (const field of PHYSICS_BOOLEAN_FIELDS) {
    if (fromPhysics[field] === undefined && toPhysics[field] === undefined) continue;
    nextPhysics[field] = amount <= 0 ? Boolean(fromPhysics[field]) : Boolean(toPhysics[field]);
  }

  return nextPhysics;
}

export function describeKeyframeScene(keyframe) {
  const scene = getKeyframeScene(keyframe);
  return {
    tooltip: describeTooltipScene(scene),
    filter: scene.filterAction === KEYFRAME_SCENE_ACTION_APPLY && scene.filterSnapshot ? "Captured" : "Unchanged",
    physics: scene.physicsAction === KEYFRAME_SCENE_ACTION_APPLY && scene.physicsSnapshot ? "Captured" : "Unchanged",
    search: scene.searchSnapshot ? describeSearchScene(scene.searchSnapshot) : "Unchanged",
    community: scene.communitySnapshot ? describeCommunityScene(scene.communitySnapshot) : "Unchanged",
  };
}

export function cloneSerializable(value) {
  if (value == null) return value;
  return JSON.parse(JSON.stringify(value));
}

export function isSameSnapshot(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function getActiveTooltipNodeId(tooltipSettings) {
  if (!tooltipSettings?.isClickTooltipActive) return null;
  const nodeId = tooltipSettings.clickTooltipData?.node;
  return nodeId == null || nodeId === "" ? null : String(nodeId);
}

export function getFocusedNodeId(tooltipSettings) {
  if (!tooltipSettings?.isClickTooltipActive && !tooltipSettings?.isNodeFocusOnly) return null;
  const nodeId = tooltipSettings.clickTooltipData?.node;
  return nodeId == null || nodeId === "" ? null : String(nodeId);
}

function describeTooltipScene(scene) {
  if (scene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_OPEN) {
    return scene.tooltipNodeId ? `Open ${scene.tooltipNodeId}` : "Open";
  }
  if (scene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_CLOSE) {
    return scene.focusNodeId ? `Focus ${scene.focusNodeId}` : "Closed";
  }
  return "Unchanged";
}

function describeSearchScene(searchSnapshot) {
  const highlightedNodeCount = Array.isArray(searchSnapshot?.highlightedNodeIds) ? searchSnapshot.highlightedNodeIds.length : 0;
  const highlightedLinkCount = Array.isArray(searchSnapshot?.highlightedLinkIds) ? searchSnapshot.highlightedLinkIds.length : 0;
  const highlightedCount = highlightedNodeCount + highlightedLinkCount;
  if (searchSnapshot?.selectedNodeId) return `Selected ${searchSnapshot.selectedNodeId}`;
  if (searchSnapshot?.selectedLinkId) return "Selected link";
  if (searchSnapshot?.nodeQuery || searchSnapshot?.linkQuery || searchSnapshot?.query) return highlightedCount > 0 ? `${highlightedCount} highlighted` : "Captured";
  return "Cleared";
}

function describeCommunityScene(communitySnapshot) {
  if (communitySnapshot?.selectedCommunityId) return `Selected ${communitySnapshot.selectedCommunityId}`;
  if (Number.isFinite(Number.parseFloat(communitySnapshot?.communityResolution))) {
    return `Resolution ${formatNumber(Number.parseFloat(communitySnapshot.communityResolution), 4)}`;
  }
  return "Captured";
}
