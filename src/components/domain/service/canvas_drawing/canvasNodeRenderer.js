import { applyTintToColor, getColor } from "./colorUtils.js";
import { radius } from "./drawingConstants.js";
import { drawCanvasSphereShading } from "./sphereShading.js";

export function drawCircleCanvas(ctx, node, circle, circleBorderColor, colorscheme, nodeAttribsToColorIndices, options = {}) {
  const { scale = 1, tint = null, enableShading = false, alpha = ctx.globalAlpha ?? 1 } = options;
  const centerX = circle?.x ?? node.x ?? 0;
  const centerY = circle?.y ?? node.y ?? 0;
  const effectiveRadius = radius * scale;
  const strokeWidth = 2 * scale;
  ctx.beginPath();
  ctx.arc(centerX, centerY, effectiveRadius, 0, 2 * Math.PI);
  const baseColor = getColor(nodeAttribsToColorIndices[node.attribs[0]], colorscheme);
  const tintedBase = tint ? applyTintToColor(baseColor, tint) : baseColor;
  ctx.fillStyle = tintedBase;
  ctx.fill();
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = tint ? applyTintToColor(circleBorderColor, tint) : circleBorderColor;
  ctx.stroke();

  for (let i = 1; i < node.attribs.length; i++) {
    const startAngle = (i * 2 * Math.PI) / node.attribs.length;
    const endAngle = ((i + 1) * 2 * Math.PI) / node.attribs.length;

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, effectiveRadius - 1 * scale, startAngle, endAngle);
    ctx.closePath();
    const segmentColor = getColor(nodeAttribsToColorIndices[node.attribs[i]], colorscheme);
    const tintedSegment = tint ? applyTintToColor(segmentColor, tint) : segmentColor;
    ctx.fillStyle = tintedSegment;
    ctx.fill();
  }

  if (enableShading) {
    drawCanvasSphereShading(ctx, centerX, centerY, effectiveRadius, scale, alpha);
  }
}
