import { create } from "zustand";
import { filterInit } from "../../domain/service/graph_settings/graphSettingsDefaults.js";
export {
  minLinkThresholdInit,
  maxLinkThresholdInit,
  maxLinkThresholdTextInit,
  linkSignInit,
  topLinkPercentInit,
  topLinkPercentTextInit,
  nodeFilterInit,
  linkFilterInit,
  linkFilterTextInit,
  nodeFilterTextInit,
  nodeIdFiltersInit,
  nodeIdFilterTextInit,
  minKCoreSizeInit,
  communityDensityInit,
  minCommunitySizeInit,
  minCommunitySizeTextInit,
  maxCommunitySizeInit,
  maxCommunitySizeTextInit,
  componentDensityInit,
  minCompSizeInit,
  minCompSizeTextInit,
  maxCompSizeInit,
  maxCompSizeTextInit,
  lassoInit,
  lassoSelectionInit,
  communityHiddenIdsInit,
  filterInit,
} from "../../domain/service/graph_settings/graphSettingsDefaults.js";

export const useFilter = create((set) => ({
  filter: filterInit,
  setFilter: (key, value) =>
    set((state) => ({
      filter: { ...state.filter, [key]: value },
    })),
  setAllFilter: (value) =>
    set(() => ({
      filter: value,
    })),
}));
