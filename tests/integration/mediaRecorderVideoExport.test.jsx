import { afterEach, expect, test, vi } from "vitest";

import { recordRenderedFramesWithMediaRecorder } from "../../src/components/domain/service/videography/mediaRecorderVideoExport.js";
import { triggerDownload } from "../../src/components/domain/service/videography/videoOutput.js";

vi.mock("../../src/components/domain/service/videography/videoOutput.js", async (importOriginal) => ({
  ...await importOriginal(),
  triggerDownload: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function createRecording({ withData }) {
  const track = { requestFrame: vi.fn(), stop: vi.fn() };
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  const canvas = { captureStream: vi.fn(() => stream) };
  const frameRenderer = { drawFrameAtTime: vi.fn() };

  class TestMediaRecorder extends EventTarget {
    constructor(_stream, options) {
      super();
      this.mimeType = options.mimeType;
      this.state = "inactive";
    }

    start() {
      this.state = "recording";
      queueMicrotask(() => this.dispatchEvent(new Event("start")));
    }

    stop() {
      this.state = "inactive";
      if (withData) this.ondataavailable?.({ data: new Blob(["frame"], { type: this.mimeType }) });
      this.onstop?.();
    }
  }

  vi.stubGlobal("MediaRecorder", TestMediaRecorder);
  const recording = recordRenderedFramesWithMediaRecorder({
    captureCanvas: canvas,
    context: {},
    timeline: { totalMs: 0 },
    frameSchedule: [{ timeMs: 0 }],
    frameRenderer,
    mimeType: "video/webm",
    bitrate: 8_000_000,
    graphName: "network.json",
  });

  return { recording, track, canvas, frameRenderer };
}

test("MediaRecorder export captures a frame, downloads video and stops its stream", async () => {
  const { recording, track, canvas, frameRenderer } = createRecording({ withData: true });
  const { blob, filename } = await recording;

  expect(canvas.captureStream).toHaveBeenCalledWith(0);
  expect(frameRenderer.drawFrameAtTime).toHaveBeenCalledOnce();
  expect(track.requestFrame).toHaveBeenCalledOnce();
  expect(blob.size).toBeGreaterThan(0);
  expect(blob.type).toBe("video/webm");
  expect(filename).toBe("network_tracking_shot.webm");
  expect(triggerDownload).toHaveBeenCalledWith(blob, filename);
  expect(track.stop).toHaveBeenCalledOnce();
});

test("MediaRecorder export rejects an empty recording and still stops its stream", async () => {
  const { recording, track } = createRecording({ withData: false });

  await expect(recording).rejects.toThrow("No video frames were recorded.");
  expect(triggerDownload).not.toHaveBeenCalled();
  expect(track.stop).toHaveBeenCalledOnce();
});
