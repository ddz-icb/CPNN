import { defaultCamera } from "../canvas_drawing/camera3D.js";

export const showNodeLabelsInit = true;
export const linkWidthInit = 2;
export const linkWidthManuallySetInit = false;
export const threeDInit = false;
export const threeDShadingInit = true;
export const threeDGridInit = true;
export const threeDOrbitSensitivityInit = 1;
export const threeDPanSensitivityInit = 1;
export const threeDZoomSensitivityInit = 1;
export const threeDInvertVerticalInit = false;
export const threeDFovInit = defaultCamera.fov;
export const cameraRefInit = { ...defaultCamera };

export const appearanceInit = {
  showNodeLabels: true,
  linkWidth: linkWidthInit,
  linkWidthText: linkWidthInit,
  linkWidthManuallySet: linkWidthManuallySetInit,
  threeD: threeDInit,
  enable3DShading: threeDShadingInit,
  show3DGrid: threeDGridInit,
  threeDOrbitSensitivity: threeDOrbitSensitivityInit,
  threeDOrbitSensitivityText: threeDOrbitSensitivityInit,
  threeDPanSensitivity: threeDPanSensitivityInit,
  threeDPanSensitivityText: threeDPanSensitivityInit,
  threeDZoomSensitivity: threeDZoomSensitivityInit,
  threeDZoomSensitivityText: threeDZoomSensitivityInit,
  threeDInvertVertical: threeDInvertVerticalInit,
  threeDFov: threeDFovInit,
  threeDFovText: threeDFovInit,
  cameraRef: cameraRefInit,
};

export const minLinkThresholdInit = 0.7;
export const maxLinkThresholdInit = "";
export const maxLinkThresholdTextInit = "";
export const linkSignInit = "both";
export const topLinkPercentInit = 100;
export const topLinkPercentTextInit = 100;
export const nodeFilterInit = true;
export const linkFilterInit = true;
export const linkFilterTextInit = "";
export const nodeFilterTextInit = "";
export const nodeIdFiltersInit = [];
export const nodeIdFilterTextInit = "";
export const minKCoreSizeInit = 0;
export const communityDensityInit = 0;
export const minCommunitySizeInit = 0;
export const minCommunitySizeTextInit = 0;
export const maxCommunitySizeInit = "";
export const maxCommunitySizeTextInit = "";
export const componentDensityInit = 0;
export const minCompSizeInit = 2;
export const minCompSizeTextInit = 2;
export const maxCompSizeInit = "";
export const maxCompSizeTextInit = "";
export const lassoInit = false;
export const lassoSelectionInit = [];
export const communityHiddenIdsInit = [];

export const filterInit = {
  minLinkThreshold: minLinkThresholdInit,
  minLinkThresholdText: minLinkThresholdInit,
  maxLinkThreshold: maxLinkThresholdInit,
  maxLinkThresholdText: maxLinkThresholdTextInit,
  linkSign: linkSignInit,
  topLinkPercent: topLinkPercentInit,
  topLinkPercentText: topLinkPercentTextInit,
  linkFilter: linkFilterInit,
  linkFilterText: linkFilterTextInit,
  nodeFilter: nodeFilterInit,
  nodeFilterText: nodeFilterTextInit,
  nodeIdFilters: nodeIdFiltersInit,
  nodeIdFilterText: nodeIdFilterTextInit,
  communityDensity: communityDensityInit,
  communityDensityText: communityDensityInit,
  minCommunitySize: minCommunitySizeInit,
  minCommunitySizeText: minCommunitySizeTextInit,
  maxCommunitySize: maxCommunitySizeInit,
  maxCommunitySizeText: maxCommunitySizeTextInit,
  componentDensity: componentDensityInit,
  componentDensityText: componentDensityInit,
  minCompSize: minCompSizeInit,
  minCompSizeText: minCompSizeTextInit,
  maxCompSize: maxCompSizeInit,
  maxCompSizeText: maxCompSizeTextInit,
  minKCoreSize: minKCoreSizeInit,
  minKCoreSizeText: minKCoreSizeInit,
  lasso: lassoInit,
  lassoSelection: lassoSelectionInit,
  communityHiddenIds: communityHiddenIdsInit,
};

export const linkForceInit = true;
export const linkLengthInit = 100;
export const gravityStrengthInit = 0.05;
export const componentStrengthInit = 0;
export const nodeRepulsionStrengthInit = 1;
export const circleForceInit = false;
export const elevationForceInit = false;
export const elevationStrengthInit = 5;
export const communityForceStrengthInit = 0;

export const checkBorderInit = false;
export const borderWidthInit = 200;
export const borderHeightInit = 200;
export const borderDepthInit = 200;

export const physicsInit = {
  circleForce: circleForceInit,
  elevationForce: elevationForceInit,
  elevationStrength: elevationStrengthInit,
  elevationStrengthText: elevationStrengthInit,
  gravityStrength: gravityStrengthInit,
  gravityStrengthText: gravityStrengthInit,
  componentStrength: componentStrengthInit,
  nodeRepulsionStrength: nodeRepulsionStrengthInit,
  linkForce: linkForceInit,
  linkLength: linkLengthInit,
  linkLengthText: linkLengthInit,
  checkBorder: checkBorderInit,
  borderWidth: borderWidthInit,
  borderHeight: borderHeightInit,
  borderHeightText: borderHeightInit,
  borderWidthText: borderWidthInit,
  borderDepth: borderDepthInit,
  borderDepthText: borderDepthInit,
  componentStrengthText: componentStrengthInit,
  nodeRepulsionStrengthText: nodeRepulsionStrengthInit,
  communityForceStrength: communityForceStrengthInit,
  communityForceStrengthText: communityForceStrengthInit,
};

export const expectedPhysicTypes = {
  ...Object.fromEntries(
    Object.entries(physicsInit)
      .filter(([key]) => !key.endsWith("Text"))
      .map(([key, value]) => [key, typeof value]),
  ),
  gravityAdvanced: "boolean",
};

export const ibmAntiBlindness = {
  name: "IBM (5 colors, barrier-free)",
  data: ["#648fff", "#ffb000", "#dc267f", "#fe6100", "#785ef0"],
};

export const okabe_ItoAntiBlindness = {
  name: "Okabe (7 colors, barrier-free)",
  data: ["#e69f00", "#56b4e9", "#009e73", "#f0e442", "#0072b2", "#d55e00", "#cc79a7"],
};

export const manyColors = {
  name: "Many Colors (18 colors)",
  data: [
    "#e6194b",
    "#3cb44b",
    "#ffdd03",
    "#0082c8",
    "#f58231",
    "#008080",
    "#ff00ff",
    "#46f0f0",
    "#911eb4",
    "#fffac8",
    "#0000ff",
    "#e6beff",
    "#8a9c02",
    "#c4a07c",
    "#7af26f",
    "#805525",
    "#c24202",
    "#5c0000",
  ],
};

export const greenOrangeRed = {
  name: "Green-Orange-Red (8 colors)",
  data: ["#006400", "#cd6600", "#8b0000", "#66a266", "#e1a366", "#b96666", "#CBBD93", "#000000"],
};

export const defaultColorschemes = [ibmAntiBlindness, okabe_ItoAntiBlindness, manyColors, greenOrangeRed];
export const defaultColorschemeNames = defaultColorschemes.map((c) => c.name);

export const linkAttribsToColorIndicesInit = null;
export const nodeAttribsToColorIndicesInit = null;

export const colorschemeStateInit = {
  uploadedColorschemeNames: defaultColorschemeNames,
  nodeColorscheme: null,
  linkColorscheme: null,
  linkAttribsToColorIndices: linkAttribsToColorIndicesInit,
  nodeAttribsToColorIndices: nodeAttribsToColorIndicesInit,
};
