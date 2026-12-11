import { create } from "zustand";
import { appearanceInit } from "../../domain/service/graph_settings/graphSettingsDefaults.js";
export {
  showNodeLabelsInit,
  linkWidthInit,
  linkWidthManuallySetInit,
  threeDInit,
  threeDShadingInit,
  threeDGridInit,
  threeDOrbitSensitivityInit,
  threeDPanSensitivityInit,
  threeDZoomSensitivityInit,
  threeDInvertVerticalInit,
  threeDFovInit,
  cameraRefInit,
  appearanceInit,
} from "../../domain/service/graph_settings/graphSettingsDefaults.js";

export const useAppearance = create((set) => ({
  appearance: appearanceInit,
  setAppearance: (key, value) =>
    set((state) => ({
      appearance: { ...state.appearance, [key]: value },
    })),
  setAllAppearance: (value) =>
    set(() => ({
      appearance: value,
    })),
}));
