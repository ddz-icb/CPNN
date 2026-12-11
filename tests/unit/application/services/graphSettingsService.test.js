import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";

import {
  applyGraphSettings,
} from "../../../../src/components/application/services/graphSettingsService.js";
import { buildGraphSettingsExport } from "../../../../src/components/domain/service/graph_settings/graphSettingsTransform.js";
import { appearanceInit, useAppearance } from "../../../../src/components/adapters/state/appearanceState.js";
import { lightTheme, useTheme } from "../../../../src/components/adapters/state/themeState.js";
import { graphMetricsInit, useGraphMetrics } from "../../../../src/components/adapters/state/graphMetricsState.js";
import { filterInit, useFilter } from "../../../../src/components/adapters/state/filterState.js";
import { physicsInit, usePhysics } from "../../../../src/components/adapters/state/physicsState.js";

function createGraphData(settings = {}) {
  return {
    nodes: [{ id: "A" }, { id: "B" }],
    links: [{ source: "A", target: "B", attrib: "connected", weight: 1 }],
    ...settings,
  };
}

afterEach(() => {
  useAppearance.getState().setAllAppearance(appearanceInit);
  useTheme.getState().setTheme(lightTheme);
  useGraphMetrics.getState().setAllGraphMetrics(graphMetricsInit);
  useFilter.getState().setAllFilter(filterInit);
  usePhysics.getState().setAllPhysics(physicsInit);
});

describe("applyGraphSettings", () => {
  test("restores and exports elevation force strength alongside link force", () => {
    applyGraphSettings({
      name: "hierarchical-network",
      data: createGraphData({ physics: { elevationForce: true, elevationStrength: 1.7 } }),
    });

    const physics = usePhysics.getState().physics;
    assert.equal(physics.elevationForce, true);
    assert.equal(physics.elevationStrength, 1.7);
    assert.equal(physics.elevationStrengthText, 1.7);
    assert.equal(physics.linkForce, true);
    assert.equal(physics.circleForce, false);
    assert.deepEqual(buildGraphSettingsExport({ physics }).physics, {
      elevationForce: true,
      elevationStrength: 1.7,
    });
  });

  test("clears weight statistics when switching to an unweighted graph", () => {
    applyGraphSettings({ name: "weighted", data: createGraphData() });
    assert.equal(useGraphMetrics.getState().graphMetrics.linkWeightMax, 1);
    applyGraphSettings({ name: "unweighted", data: createGraphData({ links: [{ source: "A", target: "B", attrib: "connected" }] }) });
    assert.deepEqual(useGraphMetrics.getState().graphMetrics, graphMetricsInit);
  });

  test("initializes the maximum link threshold to the slider limit for each new graph", () => {
    applyGraphSettings({ name: "first", data: createGraphData({ links: [{ source: "A", target: "B", weight: 123 }] }) });
    assert.equal(useFilter.getState().filter.maxLinkThreshold, 123);

    useFilter.getState().setFilter("maxLinkThreshold", 10);
    applyGraphSettings({ name: "second", data: createGraphData({ links: [{ source: "A", target: "B", weight: 0.8 }] }) });
    assert.equal(useFilter.getState().filter.maxLinkThreshold, 0.8);
    assert.equal(useFilter.getState().filter.maxLinkThresholdText, 0.8);

    applyGraphSettings({
      name: "saved",
      data: createGraphData({ links: [{ source: "A", target: "B", weight: 0.8 }], filter: { minLinkThreshold: 0.2, maxLinkThreshold: 0.5 } }),
    });
    assert.equal(useFilter.getState().filter.maxLinkThreshold, 0.8);
  });

  test("restores valid saved thresholds and replaces an invalid maximum with the data limit", () => {
    const data = createGraphData({ links: [
      { source: "A", target: "B", weight: 0.2 },
      { source: "B", target: "A", weight: 1 },
    ] });

    applyGraphSettings({ name: "saved", data: { ...data, filter: { minLinkThreshold: 0.3, maxLinkThreshold: 0.5 } } });
    assert.equal(useFilter.getState().filter.minLinkThreshold, 0.3);
    assert.equal(useFilter.getState().filter.maxLinkThreshold, 0.5);

    applyGraphSettings({ name: "invalid", data: { ...data, filter: { minLinkThreshold: 0.3, maxLinkThreshold: "invalid" } } });
    assert.equal(useFilter.getState().filter.minLinkThreshold, 0.3);
    assert.equal(useFilter.getState().filter.maxLinkThreshold, 1);
    assert.equal(useFilter.getState().filter.maxLinkThresholdText, 1);
  });

  test("restores saved 3D appearance settings from graph data without changing the theme", () => {
    const cameraRef = { current: { redraw: null } };
    useAppearance.getState().setAllAppearance({
      ...appearanceInit,
      cameraRef,
      threeD: false,
      enable3DShading: true,
      show3DGrid: true,
    });

    applyGraphSettings({
      name: "SavedGraph",
      data: createGraphData({
        appearance: {
          linkWidth: 2.5,
          threeD: true,
          enable3DShading: false,
          show3DGrid: false,
          themeName: "dark",
        },
      }),
    });

    const appearance = useAppearance.getState().appearance;
    assert.equal(appearance.threeD, true);
    assert.equal(appearance.enable3DShading, false);
    assert.equal(appearance.show3DGrid, false);
    assert.equal(appearance.linkWidth, 2.5);
    assert.equal(appearance.cameraRef, cameraRef);
    assert.equal(useTheme.getState().theme.name, "light");
  });

  test("same-source updates keep current controls and refresh metrics when links change", () => {
    const original = { name: "A", data: createGraphData({ physics: { linkLength: 300 } }) };
    applyGraphSettings(original);
    usePhysics.getState().setPhysics("linkLength", 250);
    useFilter.getState().setFilter("minLinkThreshold", 0.2);

    const mapped = { name: "A", data: { ...original.data, nodes: [{ id: "A", attribs: ["Mapped"] }, { id: "B" }] } };
    applyGraphSettings(mapped, original);
    assert.equal(usePhysics.getState().physics.linkLength, 250);
    assert.equal(useFilter.getState().filter.minLinkThreshold, 0.2);

    const changedLinks = { name: "A", data: { ...mapped.data, links: [{ source: "A", target: "B", weight: 0.8 }] } };
    applyGraphSettings(changedLinks, mapped);
    assert.equal(usePhysics.getState().physics.linkLength, 250);
    assert.equal(useGraphMetrics.getState().graphMetrics.linkWeightMax, 0.8);
    assert.equal(useFilter.getState().filter.minLinkThreshold, 0.8);
  });
});
