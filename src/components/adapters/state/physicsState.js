import { create } from "zustand";
import { physicsInit, expectedPhysicTypes } from "../../domain/service/graph_settings/graphSettingsDefaults.js";
export {
  linkForceInit,
  linkLengthInit,
  gravityStrengthInit,
  componentStrengthInit,
  nodeRepulsionStrengthInit,
  circleForceInit,
  elevationForceInit,
  elevationStrengthInit,
  communityForceStrengthInit,
  checkBorderInit,
  borderWidthInit,
  borderHeightInit,
  borderDepthInit,
  physicsInit,
  expectedPhysicTypes,
} from "../../domain/service/graph_settings/graphSettingsDefaults.js";

function isObject(value) {
  return value && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidPhysicsValue(value, defaultValue) {
  if (typeof defaultValue === "number") {
    return isFiniteNumber(value);
  }
  return typeof value === typeof defaultValue;
}

function isValidPhysicsTextValue(value) {
  return typeof value === "string" || isFiniteNumber(value);
}

export function normalizePhysicsState(value) {
  const savedPhysics = isObject(value) ? value : {};
  const normalized = { ...physicsInit };

  // Graphs saved with the earlier hierarchy switch keep their enabled state.
  if (typeof savedPhysics.hierarchicalForce === "boolean" && !Object.hasOwn(savedPhysics, "elevationForce")) {
    normalized.elevationForce = savedPhysics.hierarchicalForce;
  }

  for (const key of Object.keys(physicsInit)) {
    if (!Object.hasOwn(savedPhysics, key) || savedPhysics[key] === undefined) continue;
    if (key.endsWith("Text")) {
      if (isValidPhysicsTextValue(savedPhysics[key])) {
        normalized[key] = savedPhysics[key];
      }
      continue;
    }

    if (isValidPhysicsValue(savedPhysics[key], physicsInit[key])) {
      normalized[key] = savedPhysics[key];
    }
  }

  for (const field of Object.keys(expectedPhysicTypes)) {
    const textField = `${field}Text`;
    if (!Object.hasOwn(physicsInit, textField)) continue;

    const textValue = normalized[textField];
    if (!Object.hasOwn(savedPhysics, textField) || !isValidPhysicsTextValue(textValue)) {
      normalized[textField] = normalized[field];
    }
  }

  if (normalized.circleForce) {
    normalized.linkForce = false;
  }

  return normalized;
}

export const usePhysics = create((set) => ({
  physics: normalizePhysicsState(physicsInit),
  setPhysics: (key, value) =>
    set((state) => {
      const physics = { ...state.physics, [key]: value };
      if (value === true) {
        if (key === "circleForce") {
          physics.linkForce = false;
        } else if (key === "linkForce") {
          physics.circleForce = false;
        }
      }
      return { physics };
    }),
  setAllPhysics: (value) =>
    set(() => ({
      physics: normalizePhysicsState(value),
    })),
}));
