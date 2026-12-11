import { beforeEach, expect, test, vi } from "vitest";

import { previewCameraPathVideo, recordCameraPathVideo } from "../../src/components/domain/service/videography/renderedCameraPathVideo.js";
import { playRenderedCameraPathPreview } from "../../src/components/domain/service/videography/cameraPathFramePlayback.js";
import { createRenderedCameraPathExportSetup, createRenderedCameraPathPreviewSetup } from "../../src/components/domain/service/videography/renderedCameraPathSetup.js";
import { createMp4CanvasEncoder } from "../../src/components/domain/service/videography/mp4Encoding.js";
import { createWebMCanvasEncoder, VIDEO_ENCODER_ERROR_CODE } from "../../src/components/domain/service/videography/videoEncoding.js";
import { recordRenderedFramesWithMediaRecorder } from "../../src/components/domain/service/videography/mediaRecorderVideoExport.js";
import { getSupportedRecorderMimeType, triggerDownload } from "../../src/components/domain/service/videography/videoOutput.js";

vi.mock("../../src/components/domain/service/videography/renderedCameraPathSetup.js", () => ({
  createRenderedCameraPathExportSetup: vi.fn(),
  createRenderedCameraPathPreviewSetup: vi.fn(),
}));
vi.mock("../../src/components/domain/service/videography/cameraPathFramePlayback.js", () => ({
  playRenderedCameraPathPreview: vi.fn(),
}));
vi.mock("../../src/components/domain/service/videography/mp4Encoding.js", () => ({ createMp4CanvasEncoder: vi.fn() }));
vi.mock("../../src/components/domain/service/videography/videoEncoding.js", () => ({
  createWebMCanvasEncoder: vi.fn(), VIDEO_ENCODER_ERROR_CODE: "VIDEO_ENCODER_FAILED",
}));
vi.mock("../../src/components/domain/service/videography/mediaRecorderVideoExport.js", () => ({
  recordRenderedFramesWithMediaRecorder: vi.fn(),
}));
vi.mock("../../src/components/domain/service/videography/videoOutput.js", () => ({
  buildTrackingShotFilename: vi.fn((name, extension) => `${name}_tracking_shot.${extension}`),
  getSupportedRecorderMimeType: vi.fn(),
  triggerDownload: vi.fn(),
}));

const keyframes = [
  { mode: "2d", view: { centerX: 0, centerY: 0, zoom: 1 } },
  { mode: "2d", view: { centerX: 10, centerY: 0, zoom: 2 }, transitionSeconds: 1 },
];

beforeEach(() => {
  vi.clearAllMocks();
  createRenderedCameraPathExportSetup.mockReturnValue({
    captureCanvas: { width: 64, height: 64 },
    context: {},
    timeline: { totalMs: 1000 },
    frameSchedule: [{ timeMs: 0 }, { timeMs: 1000 }],
    frameRenderer: { drawFrameAtTime: vi.fn() },
    exportConfig: { bitrateMbps: 8 },
  });
});

function exportVideo(exportFormat) {
  return recordCameraPathVideo({
    keyframes,
    app: { canvas: document.createElement("canvas") },
    appearance: { threeD: false },
    container: { width: 64, height: 64 },
    graphData: { nodes: [], links: [] },
    graphName: "network",
    exportFormat,
  });
}

test("MP4 export renders scheduled frames and downloads the encoded video", async () => {
  const blob = new Blob(["video"], { type: "video/mp4" });
  const encoder = {
    extension: "mp4",
    encodeCanvasFrame: vi.fn(),
    finalize: vi.fn().mockResolvedValue(blob),
    close: vi.fn(),
  };
  createMp4CanvasEncoder.mockResolvedValue(encoder);

  const result = await exportVideo("mp4");
  const { captureCanvas, context, timeline, frameSchedule, frameRenderer } = createRenderedCameraPathExportSetup.mock.results[0].value;

  expect(frameRenderer.drawFrameAtTime.mock.calls.map((call) => call[2])).toEqual([0, 1000]);
  expect(encoder.encodeCanvasFrame.mock.calls).toEqual(frameSchedule.map((frame) => [captureCanvas, frame]));
  expect(frameRenderer.drawFrameAtTime).toHaveBeenCalledWith(context, timeline, 1000);
  expect(triggerDownload).toHaveBeenCalledWith(blob, "network_tracking_shot.mp4");
  expect(result).toEqual({ blob, filename: "network_tracking_shot.mp4" });
  expect(recordRenderedFramesWithMediaRecorder).not.toHaveBeenCalled();
});

test("WebM export closes a failed encoder and uses MediaRecorder", async () => {
  const failure = Object.assign(new Error("encoder failed"), { code: VIDEO_ENCODER_ERROR_CODE });
  const encoder = { encodeCanvasFrame: vi.fn().mockRejectedValue(failure), close: vi.fn() };
  const fallback = { blob: new Blob(["video"], { type: "video/webm" }), filename: "network_tracking_shot.webm" };
  createWebMCanvasEncoder.mockResolvedValue(encoder);
  getSupportedRecorderMimeType.mockReturnValue("video/webm");
  recordRenderedFramesWithMediaRecorder.mockResolvedValue(fallback);

  expect(await exportVideo("webm")).toBe(fallback);
  expect(encoder.close).toHaveBeenCalledOnce();
  expect(recordRenderedFramesWithMediaRecorder).toHaveBeenCalledWith(expect.objectContaining({
    mimeType: "video/webm", bitrate: 8_000_000, graphName: "network",
  }));
});

test("cancelled preview removes both overlay canvases", async () => {
  const previewCanvas = { remove: vi.fn() };
  const panelCanvas = { remove: vi.fn() };
  const cancellation = new DOMException("Cancelled", "AbortError");
  createRenderedCameraPathPreviewSetup.mockReturnValue({
    previewCanvas, panelCanvas, context: {}, timeline: { totalMs: 1000 }, frameRenderer: {},
  });
  playRenderedCameraPathPreview.mockRejectedValue(cancellation);

  await expect(previewCameraPathVideo({
    keyframes,
    app: { canvas: document.createElement("canvas") },
    container: { width: 64, height: 64 },
    graphData: { nodes: [], links: [] },
  })).rejects.toBe(cancellation);

  expect(previewCanvas.remove).toHaveBeenCalledOnce();
  expect(panelCanvas.remove).toHaveBeenCalledOnce();
});
