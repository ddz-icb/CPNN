import * as PIXI from "pixi.js";
import { radius } from "./drawingConstants.js";
import { computeSphereShadingAlpha, rimDrawRadiusFactor, rimDrawWidthFactor, rimHighlightAngles, rimShadowAngles } from "./sphereShading.js";

function setNode3DState(nodeMap, threeD, enableShading = true) {
  if (!nodeMap || !threeD) return;

  Object.values(nodeMap).forEach(({ circle }) => setSphereShadingVisibility(circle, !!enableShading));
}

function resetNode3DState(nodeMap, threeD) {
  if (!nodeMap || threeD) return;

  Object.values(nodeMap).forEach(({ circle, nodeLabel }) => {
    circle?.scale?.set?.(1);
    nodeLabel?.scale?.set?.(1);
    circle.tint = 0xffffff;
    setSphereShadingVisibility(circle, false);
  });
}

export function applyNode3DState(nodeMap, threeD, enableShading = true) {
  if (threeD) {
    setNode3DState(nodeMap, true, enableShading);
  } else {
    resetNode3DState(nodeMap, false);
  }
}

function ensureSphereShading(circle) {
  if (!circle) return null;
  if (circle.sphereShading) return circle.sphereShading;

  const highlight = new PIXI.Graphics();
  highlight.eventMode = "none";
  highlight.visible = false;
  highlight.blendMode = "add";

  highlight.arc(0, 0, radius * rimDrawRadiusFactor, rimHighlightAngles.start, rimHighlightAngles.end).stroke({
    color: 0xffffff,
    width: radius * rimDrawWidthFactor,
    alpha: 0.55,
  });

  highlight.circle(radius * 0.22, -radius * 0.26, radius * 0.4).fill({
    color: 0xffffff,
    alpha: 0.3,
  });

  const shadow = new PIXI.Graphics();
  shadow.eventMode = "none";
  shadow.visible = false;
  shadow.blendMode = "multiply";

  shadow.arc(0, 0, radius * rimDrawRadiusFactor, rimShadowAngles.start, rimShadowAngles.end).stroke({
    color: 0x000000,
    width: radius * rimDrawWidthFactor,
    alpha: 0.45,
  });

  shadow.circle(-radius * 0.24, radius * 0.28, radius * 0.55).fill({
    color: 0x000000,
    alpha: 0.24,
  });

  circle.addChild(shadow);
  circle.addChild(highlight);

  circle.sphereShading = { highlight, shadow };
  return circle.sphereShading;
}

function setSphereShadingVisibility(circle, visible) {
  const shading = ensureSphereShading(circle);
  if (!shading) return;

  shading.highlight.visible = visible;
  shading.shadow.visible = visible;
}

export function updateSphereShading(circle, scale = 1) {
  const shading = ensureSphereShading(circle);
  if (!shading) return;

  const { highlight, shadow } = shading;

  if (!highlight.visible || !shadow.visible) return;

  const { highlightAlpha, shadowAlpha } = computeSphereShadingAlpha(scale);
  highlight.alpha = highlightAlpha;
  shadow.alpha = shadowAlpha;
}

