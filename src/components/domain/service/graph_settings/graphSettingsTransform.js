import { filterInit } from "./graphSettingsDefaults.js";
import {
  deserializeGraphSettingValue,
  graphSettingKeys,
  graphSettingsSchema,
  serializeGraphSettingValue,
} from "./graphSettingsSchema.js";
import { getLinkThresholdBounds, roundUpLinkThreshold } from "./linkThresholdRange.js";

export function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isTextSettingKey(key) {
  return key.endsWith("Text");
}

function isScalarTextMirrorValue(value) {
  return typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}

function settingsEqual(left, right) {
  if (left === right) return true;
  if (left instanceof Set || right instanceof Set) {
    if (!(left instanceof Set) || !(right instanceof Set) || left.size !== right.size) return false;
    return Array.from(left).every((value) => right.has(value));
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    return left.every((value, index) => settingsEqual(value, right[index]));
  }
  if (isObject(left) || isObject(right)) {
    if (!isObject(left) || !isObject(right)) return false;
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    if (leftKeys.length !== rightKeys.length) return false;
    return leftKeys.every((key) => Object.hasOwn(right, key) && settingsEqual(left[key], right[key]));
  }
  return false;
}

function pickKnownSettings(
  savedSettings,
  initSettings,
  { omittedKeys = new Set(), skipNull = false, omitTextKeys = false, omitDefaults = false } = {},
) {
  if (!isObject(savedSettings)) return {};

  const entries = [];
  for (const key of Object.keys(initSettings)) {
    if (omittedKeys.has(key)) continue;
    if (omitTextKeys && isTextSettingKey(key)) continue;
    if (!Object.hasOwn(savedSettings, key)) continue;
    if (savedSettings[key] === undefined) continue;
    if (skipNull && savedSettings[key] === null) continue;

    const value = deserializeGraphSettingValue(savedSettings[key]);
    if (omitDefaults && settingsEqual(value, initSettings[key])) continue;

    entries.push([key, value]);
  }

  return Object.fromEntries(entries);
}

export function mergeKnownSettings(baseSettings, savedSettings, initSettings, options) {
  const mergedSettings = {
    ...baseSettings,
    ...pickKnownSettings(savedSettings, initSettings, options),
  };
  return options?.deriveMissingTextKeys ? deriveMissingTextSettings(mergedSettings, initSettings, savedSettings) : mergedSettings;
}

function deriveMissingTextSettings(settings, initSettings, savedSettings) {
  const nextSettings = { ...settings };
  const savedSettingsObject = isObject(savedSettings) ? savedSettings : {};

  Object.keys(initSettings).forEach((key) => {
    if (!isTextSettingKey(key) || Object.hasOwn(savedSettingsObject, key)) return;

    const valueKey = key.slice(0, -"Text".length);
    if (!Object.hasOwn(nextSettings, valueKey)) return;
    if (!isScalarTextMirrorValue(nextSettings[valueKey])) return;

    nextSettings[key] = nextSettings[valueKey];
  });

  return nextSettings;
}

function buildKnownSettingsExport(settings, initSettings, options) {
  const knownSettings = pickKnownSettings(settings, initSettings, { ...options, omitTextKeys: true, omitDefaults: true });
  return Object.fromEntries(Object.entries(knownSettings).map(([key, value]) => [key, serializeGraphSettingValue(value)]));
}

function getSettingsSource(sources, sectionKey, sectionConfig) {
  return sources?.[sectionConfig.sourceKey ?? sectionKey];
}

function getSettingsDefaults(sources, sectionKey, sectionConfig) {
  const sourceKey = sectionConfig.sourceKey ?? sectionKey;
  const defaultOverrides = sources?.[`${sourceKey}Defaults`] ?? sources?.[`${sectionKey}Defaults`];
  return isObject(defaultOverrides) ? { ...sectionConfig.init, ...defaultOverrides } : sectionConfig.init;
}

function getInitialLinkThresholds(minAbsWeight, maxAbsWeight) {
  const bounds = getLinkThresholdBounds(minAbsWeight, maxAbsWeight, filterInit.minLinkThreshold);
  const initialMinThreshold =
    minAbsWeight > filterInit.minLinkThreshold
      ? roundUpLinkThreshold(minAbsWeight, bounds)
      : filterInit.minLinkThreshold;
  return { bounds, min: initialMinThreshold, max: bounds.max };
}

export function getFilterDefaultsForGraphMetrics(graphMetrics) {
  const { linkWeightAbsMin, linkWeightAbsMax } = graphMetrics ?? {};
  if (!Number.isFinite(linkWeightAbsMin) || !Number.isFinite(linkWeightAbsMax)) return filterInit;

  const thresholds = getInitialLinkThresholds(linkWeightAbsMin, linkWeightAbsMax);

  return {
    ...filterInit,
    minLinkThreshold: thresholds.min,
    minLinkThresholdText: thresholds.min,
    maxLinkThreshold: thresholds.max,
    maxLinkThresholdText: thresholds.max,
  };
}

function getFiniteFilterNumber(value) {
  if (value === "" || value === null || value === undefined) return null;

  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}

export function buildGraphFilterSettings(currentFilter, savedFilter, { minAbsWeight, maxAbsWeight }, initializeMax = false) {
  let nextFilter = { ...currentFilter };
  const hasSavedFilter = isObject(savedFilter);
  const hasSavedMaxThreshold = hasSavedFilter && getFiniteFilterNumber(savedFilter.maxLinkThreshold) !== null;

  if (hasSavedFilter) {
    nextFilter = mergeKnownSettings(filterInit, savedFilter, filterInit, { deriveMissingTextKeys: true });
  }

  if (Number.isFinite(minAbsWeight) && Number.isFinite(maxAbsWeight)) {
    const thresholds = getInitialLinkThresholds(minAbsWeight, maxAbsWeight);
    const currentMinThreshold = getFiniteFilterNumber(nextFilter.minLinkThreshold);
    const currentMaxThreshold = getFiniteFilterNumber(nextFilter.maxLinkThreshold);

    if (
      currentMinThreshold === null ||
      currentMinThreshold < thresholds.bounds.min ||
      currentMinThreshold > thresholds.bounds.max ||
      (!hasSavedFilter && currentMinThreshold < minAbsWeight)
    ) {
      nextFilter = {
        ...nextFilter,
        minLinkThreshold: thresholds.min,
        minLinkThresholdText: thresholds.min,
      };
    }

    if (
      (!hasSavedMaxThreshold && (initializeMax || currentMaxThreshold === null)) ||
      currentMaxThreshold < thresholds.bounds.min ||
      currentMaxThreshold > thresholds.bounds.max ||
      (!hasSavedFilter && currentMaxThreshold < minAbsWeight)
    ) {
      nextFilter = {
        ...nextFilter,
        maxLinkThreshold: thresholds.max,
        maxLinkThresholdText: thresholds.max,
      };
    }

    const nextMinThreshold = getFiniteFilterNumber(nextFilter.minLinkThreshold);
    const nextMaxThreshold = getFiniteFilterNumber(nextFilter.maxLinkThreshold);
    if (nextMinThreshold !== null && nextMaxThreshold !== null && nextMaxThreshold < nextMinThreshold) {
      nextFilter = {
        ...nextFilter,
        maxLinkThreshold: nextMinThreshold,
        maxLinkThresholdText: nextMinThreshold,
      };
    }
  }

  return nextFilter;
}

export function buildGraphSettingsExport(sources = {}) {
  const exportedSettings = {};

  for (const sectionKey of graphSettingKeys) {
    const sectionConfig = graphSettingsSchema[sectionKey];
    const sourceSettings = getSettingsSource(sources, sectionKey, sectionConfig);
    const defaultSettings = getSettingsDefaults(sources, sectionKey, sectionConfig);
    const sectionSettings = {
      ...buildKnownSettingsExport(sourceSettings, defaultSettings, { omittedKeys: sectionConfig.exportOmittedKeys }),
    };

    if (Object.keys(sectionSettings).length > 0) {
      exportedSettings[sectionKey] = sectionSettings;
    }
  }

  return exportedSettings;
}

