import { create } from "zustand";

export const pixiStateInit = {
  nodeMap: null,
  nodeContainers: null,
  lines: null,
  lines2D: null,
  lines3D: null,
  grid3D: null,
};

export const usePixiState = create((set) => ({
  pixiState: pixiStateInit,
  setPixiState: (key, value) =>
    set((state) => ({
      pixiState: { ...state.pixiState, [key]: value },
    })),
  setAllPixiState: (value) =>
    set(() => ({
      pixiState: value,
    })),
}));
