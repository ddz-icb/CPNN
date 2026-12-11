import { useFilter } from "../../state/filterState.js";
import { usePhysics } from "../../state/physicsState.js";
import { useSearchState } from "../../state/searchState.js";
import { useCommunityState } from "../../state/communityState.js";
import { useAppearance } from "../../state/appearanceState.js";
import { useColorschemeState } from "../../state/colorschemeState.js";
import { useGraphState } from "../../state/graphState.js";
import { usePixiState } from "../../state/pixiState.js";
import { useTheme } from "../../state/themeState.js";
import { tooltipInit, useTooltipSettings } from "../../state/tooltipState.js";
import { wait, waitForFrames } from "../../../domain/service/videography/videoCanvas.js";
import {
  KEYFRAME_SCENE_ACTION_APPLY,
  KEYFRAME_TOOLTIP_ACTION_CLOSE,
  KEYFRAME_TOOLTIP_ACTION_OPEN,
  cloneSerializable,
  getActiveTooltipNodeId,
  getFocusedNodeId,
  getKeyframeScene,
  interpolateKeyframePhysics,
  isSameSnapshot,
} from "../../../domain/service/videography/keyframeScene.js";
import { captureAppearanceSnapshot, captureColorschemeSnapshot, captureGraphSnapshot } from "./sceneSnapshotCapture.js";
import { captureNodeInformationSnapshot, getTooltipNodeForScene, openClickTooltipForNode } from "./tooltipOverlay.js";

const FILTER_SCENE_SETTLE_MS = 140;

export function createCapturedKeyframeScene(params = {}) {
  const snapshot = captureSceneStateSnapshot(params);
  const tooltipNodeId = getActiveTooltipNodeId(snapshot.tooltipSettings);

  return {
    filterAction: KEYFRAME_SCENE_ACTION_APPLY,
    filterSnapshot: snapshot.filter,
    physicsAction: KEYFRAME_SCENE_ACTION_APPLY,
    physicsSnapshot: snapshot.physics,
    searchSnapshot: snapshot.search,
    communitySnapshot: snapshot.community,
    appearanceSnapshot: snapshot.appearance,
    colorschemeSnapshot: snapshot.colorscheme,
    themeSnapshot: snapshot.theme,
    graphSnapshot: snapshot.graph,
    viewportSnapshot: snapshot.viewport,
    tooltipAction: tooltipNodeId ? KEYFRAME_TOOLTIP_ACTION_OPEN : KEYFRAME_TOOLTIP_ACTION_CLOSE,
    tooltipNodeId,
    tooltipSnapshot: tooltipNodeId ? captureNodeInformationSnapshot(tooltipNodeId, snapshot.graph) : null,
    focusNodeId: getFocusedNodeId(snapshot.tooltipSettings),
  };
}

export function captureSceneStateSnapshot({ graphData, nodeMap, mode, container } = {}) {
  const appearance = useAppearance.getState().appearance;
  const sourceGraphData = graphData ?? useGraphState.getState().graphState.graph?.data;
  const sourceNodeMap = nodeMap ?? usePixiState.getState().pixiState.nodeMap;
  const snapshotMode = mode ?? (appearance?.threeD ? "3d" : "2d");

  return {
    filter: cloneSerializable(useFilter.getState().filter),
    physics: cloneSerializable(usePhysics.getState().physics),
    search: cloneSerializable(useSearchState.getState().searchState),
    community: cloneSerializable(useCommunityState.getState().communityState),
    appearance: captureAppearanceSnapshot(appearance),
    colorscheme: captureColorschemeSnapshot(useColorschemeState.getState().colorschemeState),
    theme: cloneSerializable(useTheme.getState().theme),
    graph: captureGraphSnapshot(sourceGraphData, sourceNodeMap, snapshotMode),
    viewport: container?.width && container?.height ? { width: container.width, height: container.height } : null,
    tooltipSettings: cloneSerializable(useTooltipSettings.getState().tooltipSettings),
  };
}

export async function restoreSceneStateSnapshot(snapshot) {
  if (!snapshot) return;
  let filterChanged = false;
  let searchChanged = false;
  let communityChanged = false;

  if (snapshot.filter && !isSameSnapshot(useFilter.getState().filter, snapshot.filter)) {
    useFilter.getState().setAllFilter(cloneSerializable(snapshot.filter));
    filterChanged = true;
  }
  if (snapshot.physics && !isSameSnapshot(usePhysics.getState().physics, snapshot.physics)) {
    usePhysics.getState().setAllPhysics(cloneSerializable(snapshot.physics));
  }

  if (filterChanged) {
    await wait(FILTER_SCENE_SETTLE_MS);
  }

  communityChanged = applyCommunitySnapshot(snapshot.community);
  searchChanged = applySearchSnapshot(snapshot.search);

  if (snapshot.tooltipSettings) {
    useTooltipSettings.getState().setAllTooltipSettings(cloneSerializable(snapshot.tooltipSettings));
  }

  if (searchChanged || communityChanged) {
    await waitForFrames(2);
  }

  if (searchChanged) {
    applySearchSnapshot(snapshot.search);
  }
}

export async function applyKeyframeScene(keyframe, { app, nodeMap, settle = true } = {}) {
  const scene = getKeyframeScene(keyframe);
  let filterChanged = false;
  let physicsChanged = false;
  let searchChanged = false;
  let communityChanged = false;
  let tooltipChanged = false;

  if (
    scene.filterAction === KEYFRAME_SCENE_ACTION_APPLY &&
    scene.filterSnapshot &&
    !isSameSnapshot(useFilter.getState().filter, scene.filterSnapshot)
  ) {
    useFilter.getState().setAllFilter(cloneSerializable(scene.filterSnapshot));
    filterChanged = true;
  }

  if (
    scene.physicsAction === KEYFRAME_SCENE_ACTION_APPLY &&
    scene.physicsSnapshot &&
    !isSameSnapshot(usePhysics.getState().physics, scene.physicsSnapshot)
  ) {
    usePhysics.getState().setAllPhysics(cloneSerializable(scene.physicsSnapshot));
    physicsChanged = true;
  }

  if (scene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_CLOSE) {
    const current = useTooltipSettings.getState().tooltipSettings;
    if (scene.focusNodeId) {
      if (!current?.isNodeFocusOnly || String(current.clickTooltipData?.node) !== String(scene.focusNodeId)) {
        const node = getTooltipNodeForScene(scene, nodeMap);
        useTooltipSettings.getState().setAllTooltipSettings({
          ...cloneSerializable(tooltipInit),
          isNodeFocusOnly: true,
          clickTooltipData: { node: scene.focusNodeId, nodeAttribs: node?.attribs ?? [], x: 0, y: 0 },
        });
        tooltipChanged = true;
      }
    } else if (current?.isClickTooltipActive || current?.isNodeFocusOnly) {
      useTooltipSettings.getState().setAllTooltipSettings(cloneSerializable(tooltipInit));
      tooltipChanged = true;
    }
  }

  if (settle && filterChanged) {
    await wait(FILTER_SCENE_SETTLE_MS);
  }

  communityChanged = applyCommunitySnapshot(scene.communitySnapshot);
  searchChanged = applySearchSnapshot(scene.searchSnapshot);

  if (settle && physicsChanged) {
    await waitForFrames(2);
  }

  if (scene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_OPEN && scene.tooltipNodeId) {
    tooltipChanged = openClickTooltipForNode(scene.tooltipNodeId, { app, nodeMap });
  }

  if (tooltipChanged || searchChanged || communityChanged) {
    await waitForFrames(2);
  }

  if (searchChanged) {
    applySearchSnapshot(scene.searchSnapshot);
  }

  return scene;
}

export function applyKeyframeTransitionStart(fromKeyframe, toKeyframe) {
  const fromScene = getKeyframeScene(fromKeyframe);
  const toScene = getKeyframeScene(toKeyframe);
  let filterChanged = false;

  if (
    toScene.filterAction === KEYFRAME_SCENE_ACTION_APPLY &&
    toScene.filterSnapshot &&
    !isSameSnapshot(fromScene.filterSnapshot, toScene.filterSnapshot) &&
    !isSameSnapshot(useFilter.getState().filter, toScene.filterSnapshot)
  ) {
    useFilter.getState().setAllFilter(cloneSerializable(toScene.filterSnapshot));
    filterChanged = true;
  }

  return filterChanged;
}

export async function applyKeyframeTransitionScene(fromKeyframe, toKeyframe, { app, nodeMap, settle = true } = {}) {
  const targetScene = getKeyframeScene(toKeyframe);
  const filterChanged = applyKeyframeTransitionStart(fromKeyframe, toKeyframe);
  let searchChanged = false;
  let communityChanged = false;
  let tooltipChanged = false;

  if (settle && filterChanged) {
    await wait(FILTER_SCENE_SETTLE_MS);
  }

  communityChanged = applyCommunitySnapshot(targetScene.communitySnapshot);
  searchChanged = applySearchSnapshot(targetScene.searchSnapshot);

  if (
    targetScene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_CLOSE &&
    useTooltipSettings.getState().tooltipSettings?.isClickTooltipActive
  ) {
    useTooltipSettings.getState().setAllTooltipSettings(cloneSerializable(tooltipInit));
    tooltipChanged = true;
  }

  if (targetScene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_OPEN && targetScene.tooltipNodeId) {
    tooltipChanged = openClickTooltipForNode(targetScene.tooltipNodeId, { app, nodeMap });
  }

  if (tooltipChanged || searchChanged || communityChanged) {
    await waitForFrames(2);
  }

  if (searchChanged) {
    applySearchSnapshot(targetScene.searchSnapshot);
  }

  return { filterChanged, searchChanged, communityChanged, tooltipChanged };
}

export function applyInterpolatedKeyframePhysics(fromKeyframe, toKeyframe, t) {
  const physicsSnapshot = interpolateKeyframePhysics(fromKeyframe, toKeyframe, t);
  if (!physicsSnapshot) return false;
  usePhysics.getState().setAllPhysics(physicsSnapshot);
  return true;
}

function applySearchSnapshot(searchSnapshot) {
  if (!searchSnapshot || isSameSnapshot(useSearchState.getState().searchState, searchSnapshot)) return false;
  useSearchState.getState().setAllSearchState(cloneSerializable(searchSnapshot));
  return true;
}

function applyCommunitySnapshot(communitySnapshot) {
  if (!communitySnapshot || isSameSnapshot(useCommunityState.getState().communityState, communitySnapshot)) return false;
  useCommunityState.getState().setAllCommunityState(cloneSerializable(communitySnapshot));
  return true;
}
