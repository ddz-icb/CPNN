import log from "../../logging/logger.js";
import { useTooltipSettings } from "../../state/tooltipState.js";
import { getNodeIdEntries } from "../../../domain/service/parsing/nodeIdParsing.js";
import { isLikelyUniprotAccession, parseNodeIdEntries } from "../../../domain/service/parsing/nodeIdBioParsing.js";
import { waitForFrames } from "../../../domain/service/videography/videoCanvas.js";
import { getActiveTooltipNodeId } from "../../../domain/service/videography/keyframeScene.js";

const TOOLTIP_CAPTURE_PADDING = 16;
const TOOLTIP_CAPTURE_VIEWPORT_MARGIN = 64;
const TOOLTIP_CAPTURE_STABLE_MS = 180;
const TOOLTIP_CAPTURE_BASE_WAIT_MS = 120;
const TOOLTIP_CAPTURE_DETAILS_WAIT_MS = 12000;
const TOOLTIP_VIDEO_CAPTURE_CLASS = "tooltip-popup--videography-capture";
export const TOOLTIP_VIDEO_PREPARING_CLASS = "tooltip-popup--videography-preparing";

export async function captureTooltipElement(tooltipElement, { expanded = false, captureScale, signal } = {}) {
  let restoreCaptureStyles = null;
  let addedPreparingClass = false;
  try {
    if (expanded) {
      tooltipElement.classList.add(TOOLTIP_VIDEO_CAPTURE_CLASS);
    }

    const isReady = await waitForTooltipContentReady(tooltipElement, signal);
    if (!isReady) return null;
    await waitForFontsReady();
    if (signal?.aborted) return null;

    if (!document.body?.classList.contains(TOOLTIP_VIDEO_PREPARING_CLASS)) {
      document.body?.classList.add(TOOLTIP_VIDEO_PREPARING_CLASS);
      addedPreparingClass = true;
    }
    restoreCaptureStyles = moveTooltipIntoCaptureViewport(tooltipElement);
    const { default: html2canvas } = await import("html2canvas");
    const scale = getTooltipCaptureScale(captureScale);
    const rect = tooltipElement.getBoundingClientRect();
    const contentElement = tooltipElement.querySelector(".tooltip-popup-content");
    const width = Math.ceil(expanded ? Math.max(1, rect.width) : Math.max(1, rect.width, tooltipElement.scrollWidth, contentElement?.scrollWidth ?? 0)) + 2;
    const height = Math.ceil(expanded ? Math.max(1, rect.height) : Math.max(1, rect.height, tooltipElement.scrollHeight, contentElement?.scrollHeight ?? 0)) + 2;
    const canvas = await html2canvas(tooltipElement, {
      backgroundColor: null,
      foreignObjectRendering: true,
      height,
      logging: false,
      onclone: (clonedDocument, clonedElement) => {
        clonedDocument.body?.classList.remove(TOOLTIP_VIDEO_PREPARING_CLASS);
        clonedElement.classList.add(TOOLTIP_VIDEO_CAPTURE_CLASS);
        clonedElement.style.opacity = "1";
        clonedElement.style.visibility = "visible";
        clonedElement.style.left = "0px";
        clonedElement.style.top = "0px";
        clonedElement.style.right = "auto";
        clonedElement.style.bottom = "auto";
        clonedElement.style.transform = "none";
        clonedElement.style.width = `${width}px`;
        clonedElement.style.height = `${height}px`;
      },
      scale,
      useCORS: true,
      width,
      windowHeight: Math.max(window.innerHeight, Math.ceil(rect.top + height + TOOLTIP_CAPTURE_VIEWPORT_MARGIN)),
      windowWidth: Math.max(window.innerWidth, Math.ceil(rect.left + width + TOOLTIP_CAPTURE_VIEWPORT_MARGIN)),
    });
    if (signal?.aborted) return null;
    const paddedCapture = addCanvasPadding(canvas, scale, TOOLTIP_CAPTURE_PADDING);

    return {
      canvas: paddedCapture.canvas,
      width: paddedCapture.canvas.width / scale,
      height: paddedCapture.canvas.height / scale,
      padding: paddedCapture.padding,
    };
  } catch (error) {
    log.error("Failed to capture tooltip for video", error);
    return null;
  } finally {
    if (restoreCaptureStyles) {
      restoreCaptureStyles();
    }
    if (expanded) {
      tooltipElement.classList.remove(TOOLTIP_VIDEO_CAPTURE_CLASS);
    }
    if (addedPreparingClass) {
      document.body?.classList.remove(TOOLTIP_VIDEO_PREPARING_CLASS);
    }
  }
}

function getTooltipCaptureScale(captureScale) {
  const deviceScale = typeof window === "undefined" ? 1 : Math.max(1, window.devicePixelRatio || 1);
  const requestedScale = Number.parseFloat(captureScale);
  if (!Number.isFinite(requestedScale) || requestedScale <= 0) return deviceScale;
  return Math.max(deviceScale, requestedScale);
}

function moveTooltipIntoCaptureViewport(tooltipElement) {
  const previous = {
    left: tooltipElement.style.left,
    top: tooltipElement.style.top,
    right: tooltipElement.style.right,
    bottom: tooltipElement.style.bottom,
    transform: tooltipElement.style.transform,
  };

  tooltipElement.style.left = "0px";
  tooltipElement.style.top = "0px";
  tooltipElement.style.right = "auto";
  tooltipElement.style.bottom = "auto";
  tooltipElement.style.transform = "none";

  return () => {
    tooltipElement.style.left = previous.left;
    tooltipElement.style.top = previous.top;
    tooltipElement.style.right = previous.right;
    tooltipElement.style.bottom = previous.bottom;
    tooltipElement.style.transform = previous.transform;
  };
}

function addCanvasPadding(canvas, scale, padding) {
  const pixelPadding = Math.ceil(Math.max(0, padding) * scale);
  if (!canvas || pixelPadding <= 0) return { canvas, padding: 0 };

  const paddedCanvas = document.createElement("canvas");
  paddedCanvas.width = canvas.width + pixelPadding * 2;
  paddedCanvas.height = canvas.height + pixelPadding * 2;

  const context = paddedCanvas.getContext("2d");
  if (!context) return { canvas, padding: 0 };

  context.drawImage(canvas, pixelPadding, pixelPadding);
  return {
    canvas: paddedCanvas,
    padding: pixelPadding / Math.max(1, scale),
  };
}

async function waitForTooltipContentReady(tooltipElement, signal) {
  const waitForProteinDetails = shouldWaitForActiveProteinDetails();
  const startedAt = now();
  const maxWait = waitForProteinDetails ? TOOLTIP_CAPTURE_DETAILS_WAIT_MS : TOOLTIP_CAPTURE_BASE_WAIT_MS * 4;
  const minWait = waitForProteinDetails ? TOOLTIP_CAPTURE_BASE_WAIT_MS : TOOLTIP_CAPTURE_BASE_WAIT_MS;
  let lastSignature = getTooltipContentSignature(tooltipElement);
  let stableSince = startedAt;

  while (now() - startedAt < maxWait) {
    if (signal?.aborted) return false;
    await waitForFrames(1);
    if (!document.body.contains(tooltipElement)) return false;

    const currentSignature = getTooltipContentSignature(tooltipElement);
    const currentTime = now();
    if (currentSignature !== lastSignature) {
      lastSignature = currentSignature;
      stableSince = currentTime;
    }

    const hasRequiredDetails = !waitForProteinDetails || isTooltipApiReady(tooltipElement);
    const waitedLongEnough = currentTime - startedAt >= minWait;
    const isStable = currentTime - stableSince >= TOOLTIP_CAPTURE_STABLE_MS;

    if (hasRequiredDetails && waitedLongEnough && isStable) return true;
  }

  return !signal?.aborted && (!waitForProteinDetails || isTooltipApiReady(tooltipElement) || hasProteinDetailFields(tooltipElement));
}

function shouldWaitForActiveProteinDetails() {
  const nodeId = getActiveTooltipNodeId(useTooltipSettings.getState().tooltipSettings);
  if (!nodeId) return false;

  const parsedEntries = parseNodeIdEntries(getNodeIdEntries(nodeId));
  return isLikelyUniprotAccession(parsedEntries.protIdNoIsoform);
}

function hasProteinDetailFields(tooltipElement) {
  const labels = Array.from(tooltipElement.querySelectorAll(".tooltip-popup-item-label")).map((label) =>
    label.textContent?.trim().toUpperCase(),
  );
  return labels.includes("FULL NAME") || labels.includes("DESCRIPTION");
}

function isTooltipApiReady(tooltipElement) {
  const readyState = tooltipElement?.dataset?.tooltipApiReady;
  if (readyState === "true") return true;
  if (readyState === "false") return false;

  return hasProteinDetailFields(tooltipElement);
}

function getTooltipContentSignature(tooltipElement) {
  return [
    tooltipElement.textContent ?? "",
    tooltipElement.getBoundingClientRect().width,
    tooltipElement.getBoundingClientRect().height,
    tooltipElement.querySelector(".tooltip-popup-body")?.scrollHeight ?? 0,
  ].join("|");
}

function now() {
  return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
}

async function waitForFontsReady() {
  try {
    await document.fonts?.ready;
  } catch {
    // Font readiness is best effort; capture can still proceed with loaded CSS.
  }
}
