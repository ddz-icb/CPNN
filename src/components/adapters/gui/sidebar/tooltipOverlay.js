import log from "../../logging/logger.js";
import { useGraphState } from "../../state/graphState.js";
import { tooltipInit, useTooltipSettings } from "../../state/tooltipState.js";
import { getNodeIdEntries, getNodeIdName } from "../../../domain/service/parsing/nodeIdParsing.js";
import { getPixiCanvas, waitForFrames } from "../../../domain/service/videography/videoCanvas.js";
import {
  KEYFRAME_TOOLTIP_ACTION_OPEN,
  cloneSerializable,
  getKeyframeScene,
} from "../../../domain/service/videography/keyframeScene.js";
import { captureTooltipElement, TOOLTIP_VIDEO_PREPARING_CLASS } from "./tooltipCapture.js";

const TOOLTIP_VIDEO_PREVIEW_CLASS = "tooltip-popup--videography-preview";
const TOOLTIP_TRANSITION_SHOW_AT = 1;

export function captureNodeInformationSnapshot(nodeId, graphSnapshot, readDom = true) {
  const node = graphSnapshot?.nodes?.find((entry) => String(entry.id) === String(nodeId));
  const panel = readDom && typeof document !== "undefined" ? document.querySelector(".tooltip-popup.node-details-side-panel") : null;
  const rows = panel
    ? Array.from(panel.querySelectorAll(".tooltip-popup-body .tooltip-popup-item"))
        .filter((item) => item.getBoundingClientRect().height > 0)
        .map((item) => ({
          label: item.querySelector(".tooltip-popup-item-label")?.textContent?.trim() ?? "",
          value: item.querySelector(".tooltip-popup-item-value")?.textContent?.trim() ?? "",
        }))
        .filter(({ label, value }) => label && value)
    : [];
  return {
    heading: panel?.querySelector(".tooltip-popup-heading")?.textContent?.trim() || getNodeIdName(nodeId) || nodeId,
    width: panel?.getBoundingClientRect().width || 464,
    rows: rows.length ? rows : [
      { label: "Node ID", value: nodeId },
      { label: "Node Entries", value: getNodeIdEntries(nodeId).join(", ") || nodeId },
      { label: "Annotations", value: node?.attribs?.join(", ") || "—" },
    ],
  };
}

export function createPreviewNodeInformationController({ nodeMap } = {}) {
  const previousSettings = useTooltipSettings.getState().tooltipSettings;
  let lastNodeId;
  let disposed = false;
  document.body?.classList.add(TOOLTIP_VIDEO_PREVIEW_CLASS);

  return {
    sync(sample) {
      if (disposed || !sample) return;
      const scene = getKeyframeScene(getTooltipKeyframeForSample(sample));
      const nodeId = scene.tooltipAction === KEYFRAME_TOOLTIP_ACTION_OPEN ? scene.tooltipNodeId : null;
      const current = useTooltipSettings.getState().tooltipSettings;
      if (lastNodeId === nodeId && Boolean(current.isClickTooltipActive) === Boolean(nodeId)
        && (!nodeId || String(current.clickTooltipData?.node) === String(nodeId))) return;

      lastNodeId = nodeId;
      if (!nodeId) {
        useTooltipSettings.getState().setAllTooltipSettings({ ...tooltipInit });
        return;
      }

      const node = getTooltipNodeForScene(scene, nodeMap);
      const clickTooltipData = { node: nodeId, nodeAttribs: node?.attribs ?? [], x: 0, y: 0 };
      useTooltipSettings.getState().setAllTooltipSettings({
        ...tooltipInit,
        isClickTooltipActive: true,
        clickTooltipData,
        clickTooltipHistory: [clickTooltipData],
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      useTooltipSettings.getState().setAllTooltipSettings(previousSettings);
      document.body?.classList.remove(TOOLTIP_VIDEO_PREVIEW_CLASS);
    },
  };
}

export function createTooltipOverlayController({ app, captureScale } = {}) {
  let overlay = null;
  let captureInFlight = null;
  let disposed = false;
  let version = 0;
  const keyframeOverlays = new Map();
  let keyframesPrepared = false;

  const clear = () => {
    overlay = null;
    version += 1;
  };

  const refresh = async () => {
    if (disposed) return;

    const { tooltipSettings } = useTooltipSettings.getState();
    if (!tooltipSettings?.isClickTooltipActive) {
      clear();
      return;
    }

    const tooltipElement = document.querySelector(".tooltip-popup.node-details-side-panel");
    const sourceCanvas = getPixiCanvas(app);
    if (!tooltipElement || !sourceCanvas) {
      clear();
      return;
    }

    if (captureInFlight) {
      return captureInFlight;
    }

    const currentVersion = version;
    captureInFlight = (async () => {
      const tooltipCapture = await captureTooltipElement(tooltipElement, { expanded: true, captureScale });

      if (disposed || currentVersion !== version) return;
      if (!tooltipCapture) {
        clear();
        return;
      }

      const tooltipRect = tooltipElement.getBoundingClientRect();
      const sourceRect = sourceCanvas.getBoundingClientRect();

      overlay = {
        canvas: tooltipCapture.canvas,
        x: tooltipRect.left - sourceRect.left,
        y: tooltipRect.top - sourceRect.top,
        width: tooltipCapture.width,
        height: tooltipCapture.height,
        padding: tooltipCapture.padding,
        nodeId: tooltipSettings.clickTooltipData?.node ?? null,
      };
    })().finally(() => {
      captureInFlight = null;
    });

    return captureInFlight;
  };

  return {
    async prepareKeyframes(keyframes, { nodeMap, captureScale: keyframeCaptureScale = captureScale, signal } = {}) {
      keyframeOverlays.clear();
      keyframesPrepared = true;
      if (!Array.isArray(keyframes) || keyframes.length === 0 || disposed) return;

      const previousTooltipSettings = cloneSerializable(useTooltipSettings.getState().tooltipSettings);
      const overlaysByNodeId = new Map();
      document.body?.classList.add(TOOLTIP_VIDEO_PREPARING_CLASS);

      try {
        for (const keyframe of keyframes) {
          if (disposed || signal?.aborted) return;

          const scene = getKeyframeScene(keyframe);
          if (scene.tooltipAction !== KEYFRAME_TOOLTIP_ACTION_OPEN || !scene.tooltipNodeId) continue;

          const node = getTooltipNodeForScene(scene, nodeMap);
          if (!node) continue;

          const cachedOverlay = overlaysByNodeId.get(node.id);
          if (cachedOverlay) {
            keyframeOverlays.set(keyframe.id, cachedOverlay);
            continue;
          }

          useTooltipSettings.getState().setAllTooltipSettings({
            isClickTooltipActive: true,
            clickTooltipData: {
              node: node.id,
              nodeAttribs: node.attribs ?? [],
              x: 0,
              y: 0,
            },
            isHoverTooltipActive: false,
            hoverTooltipData: null,
          });

          await waitForFrames(2);
          if (signal?.aborted) return;

          const tooltipElement = document.querySelector(".tooltip-popup.node-details-side-panel");
          if (!tooltipElement) continue;

          const tooltipCapture = await captureTooltipElement(tooltipElement, {
            expanded: true,
            captureScale: keyframeCaptureScale,
            signal,
          });
          if (signal?.aborted) return;
          if (!tooltipCapture) continue;

          const preparedOverlay = {
            canvas: tooltipCapture.canvas,
            width: tooltipCapture.width,
            height: tooltipCapture.height,
            padding: tooltipCapture.padding,
            nodeId: node.id,
            isPreparedKeyframeOverlay: true,
          };
          overlaysByNodeId.set(node.id, preparedOverlay);
          keyframeOverlays.set(keyframe.id, preparedOverlay);
        }
      } finally {
        document.body?.classList.remove(TOOLTIP_VIDEO_PREPARING_CLASS);
        useTooltipSettings.getState().setAllTooltipSettings(previousTooltipSettings ?? cloneSerializable(tooltipInit));
        await waitForFrames(1);
      }
    },
    async sync() {
      await refresh();
    },
    markDirty() {
      version += 1;
    },
    draw(context, { sample, sourceContainer } = {}) {
      if (!context || !sourceContainer) return;
      const scene = getKeyframeScene(getTooltipKeyframeForSample(sample));
      if (scene.tooltipAction !== KEYFRAME_TOOLTIP_ACTION_OPEN || !scene.tooltipNodeId) return;
      const frameOverlay = keyframesPrepared ? getTooltipOverlayForSample(sample, keyframeOverlays) : overlay;
      if (frameOverlay?.canvas && String(frameOverlay.nodeId) === String(scene.tooltipNodeId)) {
        const rect = getRightPanelOverlayRect(frameOverlay, sourceContainer);
        context.drawImage(frameOverlay.canvas, rect.x, rect.y, rect.width, rect.height);
        return;
      }
      drawNodeInformationPanel(context, scene, sourceContainer);
    },
    clear,
    dispose() {
      disposed = true;
      overlay = null;
      keyframeOverlays.clear();
      captureInFlight = null;
    },
  };
}

export function refreshActiveTooltipPosition({ app, nodeMap } = {}) {
  const tooltipSettings = useTooltipSettings.getState().tooltipSettings;
  if (!tooltipSettings?.isClickTooltipActive || !tooltipSettings.clickTooltipData?.node) return false;

  const point = getNodeScreenPosition(tooltipSettings.clickTooltipData.node, { app, nodeMap });
  if (!point) return false;

  const current = tooltipSettings.clickTooltipData;
  if (Math.abs((current.x ?? 0) - point.x) < 0.5 && Math.abs((current.y ?? 0) - point.y) < 0.5) {
    return false;
  }

  useTooltipSettings.getState().setTooltipSettings("clickTooltipData", {
    ...current,
    x: point.x,
    y: point.y,
  });
  return true;
}

export function openClickTooltipForNode(nodeId, { app, nodeMap } = {}) {
  const entry = nodeMap?.[nodeId];
  const point = getNodeScreenPosition(nodeId, { app, nodeMap });

  if (!entry?.node || !point) {
    useTooltipSettings.getState().setAllTooltipSettings(cloneSerializable(tooltipInit));
    return true;
  }

  try {
    useTooltipSettings.getState().setAllTooltipSettings({
      isClickTooltipActive: true,
      clickTooltipData: {
        node: entry.node.id,
        nodeAttribs: entry.node.attribs ?? [],
        x: point.x,
        y: point.y,
      },
      isHoverTooltipActive: false,
      hoverTooltipData: null,
    });
    return true;
  } catch (error) {
    log.error("Failed to open tooltip for video", error);
    useTooltipSettings.getState().setAllTooltipSettings(cloneSerializable(tooltipInit));
    return true;
  }
}

function getNodeScreenPosition(nodeId, { app, nodeMap } = {}) {
  const canvasPoint = getNodeCanvasPosition(nodeId, { app, nodeMap });
  const sourceCanvas = getPixiCanvas(app);
  if (!canvasPoint || !sourceCanvas) return null;

  const rect = sourceCanvas.getBoundingClientRect();
  return {
    x: rect.left + canvasPoint.x,
    y: rect.top + canvasPoint.y,
  };
}

export function getTooltipNodeForScene(scene, nodeMap) {
  const nodeId = scene?.tooltipNodeId ?? scene?.focusNodeId;
  if (!nodeId) return null;

  const fromSceneGraph = scene.graphSnapshot?.nodes?.find((node) => String(node.id) === String(nodeId));
  if (fromSceneGraph) return fromSceneGraph;

  const fromNodeMap = nodeMap?.[nodeId]?.node;
  if (fromNodeMap) return fromNodeMap;

  return useGraphState.getState().graphState.graph?.data?.nodes?.find((node) => String(node.id) === String(nodeId)) ?? null;
}

export function getTooltipOverlayForSample(sample, overlays) {
  if (!sample || !overlays?.size) return null;
  const keyframe = getTooltipKeyframeForSample(sample);
  return keyframe?.id ? overlays.get(keyframe.id) ?? null : null;
}

function getTooltipKeyframeForSample(sample) {
  if (!sample) return null;
  return sample.stepType === "transition"
    ? sample.rawT < TOOLTIP_TRANSITION_SHOW_AT ? sample.from : sample.to
    : sample.keyframe ?? sample.to ?? sample.from;
}

export function getRightPanelOverlayRect(overlay, container) {
  const padding = Math.max(0, Number.isFinite(overlay?.padding) ? overlay.padding : 0);
  const visibleWidth = Math.max(1, overlay.width - padding * 2);
  const visibleHeight = Math.max(1, overlay.height - padding * 2);
  const scale = Math.min(1, container.width / visibleWidth, container.height / visibleHeight);
  return {
    x: container.width - (visibleWidth + padding) * scale,
    y: -padding * scale,
    width: overlay.width * scale,
    height: overlay.height * scale,
  };
}

function drawNodeInformationPanel(context, scene, container) {
  const snapshot = scene.tooltipSnapshot ?? captureNodeInformationSnapshot(scene.tooltipNodeId, scene.graphSnapshot, false);
  const width = Math.min(container.width, Math.max(1, snapshot.width || 464));
  const left = container.width - width;
  const dark = scene.themeSnapshot?.name === "dark";
  const surface = dark ? "#172033" : "#f8faff";
  const header = dark ? "#202b42" : "#e9f0ff";
  const textColor = dark ? "#edf2ff" : "#17243d";
  const mutedColor = dark ? "#9fb4dc" : "#8094c2";
  const borderColor = dark ? "#354360" : "#abc3f4";
  const maxTextWidth = Math.max(1, width - 48);

  context.save();
  context.fillStyle = surface;
  context.fillRect(left, 0, width, container.height);
  context.fillStyle = header;
  context.fillRect(left, 0, width, 60);
  context.fillStyle = borderColor;
  context.fillRect(left, 0, 2, container.height);
  context.fillRect(left, 59, width, 1);
  context.textBaseline = "top";
  context.textAlign = "center";
  context.font = "600 20px sans-serif";
  context.fillStyle = textColor;
  context.fillText(String(snapshot.heading || scene.tooltipNodeId), left + width / 2, 17, maxTextWidth);
  context.textAlign = "left";

  let y = 82;
  for (const row of snapshot.rows ?? []) {
    if (y >= container.height - 24) break;
    context.font = "600 12px sans-serif";
    context.fillStyle = mutedColor;
    context.fillText(String(row.label).toUpperCase(), left + 24, y, maxTextWidth);
    y += 23;
    context.font = "15px sans-serif";
    context.fillStyle = textColor;
    y = drawWrappedPanelText(context, String(row.value), left + 24, y, maxTextWidth, container.height - 20);
    y += 25;
    context.fillStyle = borderColor;
    context.fillRect(left + 24, y - 12, maxTextWidth, 1);
  }
  context.restore();
}

function drawWrappedPanelText(context, value, x, y, maxWidth, maxY) {
  const words = value.replace(/\s+/g, " ").trim().split(" ");
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > maxWidth) {
      if (y + 20 > maxY) return y;
      context.fillText(line, x, y, maxWidth);
      y += 21;
      line = word;
    } else {
      line = next;
    }
  }
  if (line && y + 20 <= maxY) {
    context.fillText(line, x, y, maxWidth);
    y += 21;
  }
  return y;
}

function getNodeCanvasPosition(nodeId, { app, nodeMap } = {}) {
  const circle = nodeMap?.[nodeId]?.circle;
  const sourceCanvas = getPixiCanvas(app);
  if (!circle || !sourceCanvas || circle.visible === false || circle.destroyed) return null;

  try {
    const wt = circle.worldTransform;
    if (!Number.isFinite(wt?.tx) || !Number.isFinite(wt?.ty)) return null;
    return { x: wt.tx, y: wt.ty };
  } catch {
    return null;
  }
}

