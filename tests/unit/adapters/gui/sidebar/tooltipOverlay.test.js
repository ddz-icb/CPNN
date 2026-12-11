import assert from "node:assert/strict";
import { test } from "node:test";

import { getRightPanelOverlayRect } from "../../../../../src/components/adapters/gui/sidebar/tooltipOverlay.js";

test("scales a captured tooltip so its visible content fits the video frame", () => {
  const overlay = { width: 800, height: 600, padding: 20 };
  const frame = { width: 400, height: 300 };
  const rect = getRightPanelOverlayRect(overlay, frame);
  const scale = rect.width / overlay.width;

  assert.ok(scale < 1);
  assert.ok(rect.x + overlay.padding * scale >= 0);
  assert.ok(rect.x + (overlay.width - overlay.padding) * scale <= frame.width);
  assert.ok(rect.y + overlay.padding * scale >= 0);
  assert.ok(rect.y + (overlay.height - overlay.padding) * scale <= frame.height);
});
