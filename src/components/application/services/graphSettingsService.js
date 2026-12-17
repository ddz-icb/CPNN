import { useAppearance } from "../../adapters/state/appearanceState.js";
import { useColorschemeState } from "../../adapters/state/colorschemeState.js";
import { useFilter } from "../../adapters/state/filterState.js";
import { useGraphMetrics } from "../../adapters/state/graphMetricsState.js";
import { usePhysics } from "../../adapters/state/physicsState.js";
import { getLinkWeightMinMax } from "../../domain/service/graph_calculations/graphStatistics.js";
import { graphSettingKeys, graphSettingsSchema } from "../../domain/service/graph_settings/graphSettingsSchema.js";
import { appearanceInit, colorschemeStateInit, physicsInit } from "../../domain/service/graph_settings/graphSettingsDefaults.js";
import {
  buildGraphFilterSettings,
  buildGraphSettingsExport,
  getFilterDefaultsForGraphMetrics,
  isObject,
  mergeKnownSettings,
} from "../../domain/service/graph_settings/graphSettingsTransform.js";
import { reconcileAttribColorMappingsForGraph } from "./colorschemeService.js";

export function buildCurrentGraphSettingsExport() {
  return buildGraphSettingsExport({
    physics: usePhysics.getState().physics,
    filter: useFilter.getState().filter,
    filterDefaults: getFilterDefaultsForGraphMetrics(useGraphMetrics.getState().graphMetrics),
    appearance: useAppearance.getState().appearance,
    colorschemeState: useColorschemeState.getState().colorschemeState,
  });
}

function applyGraphMetrics(graphData) {
  const { setAllGraphMetrics } = useGraphMetrics.getState();
  const { minWeight, maxWeight, minAbsWeight, maxAbsWeight } = getLinkWeightMinMax(graphData);

  setAllGraphMetrics({
    linkWeightMin: minWeight,
    linkWeightMax: maxWeight,
    linkWeightAbsMin: minAbsWeight,
    linkWeightAbsMax: maxAbsWeight,
  });

  return { minWeight, maxWeight, minAbsWeight, maxAbsWeight };
}

function applyGraphFilterSettings(savedFilter, { minAbsWeight, maxAbsWeight }, initializeMax = false) {
  const { filter, setAllFilter } = useFilter.getState();
  setAllFilter(buildGraphFilterSettings(filter, savedFilter, { minAbsWeight, maxAbsWeight }, initializeMax));
}

function applyGraphColorschemeSettings(graphData) {
  const { colorschemeState, setAllColorschemeState } = useColorschemeState.getState();
  const graphColorschemeState = mergeKnownSettings(colorschemeState, graphData.colorscheme, colorschemeStateInit, {
    omittedKeys: graphSettingsSchema.colorscheme.importOmittedKeys,
    skipNull: graphSettingsSchema.colorscheme.skipNullImport,
  });

  setAllColorschemeState(reconcileAttribColorMappingsForGraph(graphData, graphColorschemeState));
}

function applyGraphAppearanceSettings(savedAppearance) {
  if (!isObject(savedAppearance)) return;

  const { appearance, setAllAppearance } = useAppearance.getState();
  const nextAppearance = mergeKnownSettings(appearance, savedAppearance, appearanceInit, {
    omittedKeys: graphSettingsSchema.appearance.importOmittedKeys,
    deriveMissingTextKeys: true,
  });

  setAllAppearance(nextAppearance);
}

function applyGraphPhysicsSettings(savedPhysics) {
  if (!isObject(savedPhysics)) return;

  usePhysics.getState().setAllPhysics(mergeKnownSettings(physicsInit, savedPhysics, physicsInit, { deriveMissingTextKeys: true }));
}

const graphSettingsAppliers = {
  filter: (graphData, { graphMetrics }) => applyGraphFilterSettings(graphData.filter, graphMetrics, true),
  colorscheme: (graphData) => applyGraphColorschemeSettings(graphData),
  appearance: (graphData) => applyGraphAppearanceSettings(graphData.appearance),
  physics: (graphData) => applyGraphPhysicsSettings(graphData.physics),
};

export function applyGraphSettings(graph, previousGraph = null) {
  if (!graph?.data) return;

  // Reloading the current graph keeps live controls while refreshing values derived from its data.
  if (previousGraph?.name === graph.name) {
    if (previousGraph.data.links !== graph.data.links) {
      applyGraphFilterSettings(null, applyGraphMetrics(graph.data));
    }
    const { colorschemeState, setAllColorschemeState } = useColorschemeState.getState();
    setAllColorschemeState(reconcileAttribColorMappingsForGraph(graph.data, colorschemeState));
    return;
  }

  const graphMetrics = applyGraphMetrics(graph.data);

  for (const sectionKey of graphSettingKeys) {
    graphSettingsAppliers[sectionKey]?.(graph.data, { graphMetrics });
  }
}
