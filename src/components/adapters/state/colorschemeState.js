import { create } from "zustand";
import { colorschemeStateInit } from "../../domain/service/graph_settings/graphSettingsDefaults.js";
export {
  ibmAntiBlindness,
  okabe_ItoAntiBlindness,
  manyColors,
  greenOrangeRed,
  defaultColorschemes,
  defaultColorschemeNames,
  linkAttribsToColorIndicesInit,
  nodeAttribsToColorIndicesInit,
  colorschemeStateInit,
} from "../../domain/service/graph_settings/graphSettingsDefaults.js";

export const useColorschemeState = create((set) => ({
  colorschemeState: colorschemeStateInit,
  setColorschemeState: (key, value) =>
    set((state) => ({
      colorschemeState: { ...state.colorschemeState, [key]: value },
    })),
  setAllColorschemeState: (value) =>
    set(() => ({
      colorschemeState: value,
    })),
}));
