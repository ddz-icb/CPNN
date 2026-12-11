export const rimRadiusFactor = 1.06;
export const rimWidthFactor = 0.18;
export const rimDrawRadiusFactor = 1.05;
export const rimDrawWidthFactor = 0.15;
export const rimHighlightAngles = { start: -Math.PI * 0.9, end: -Math.PI * 0.1 };
export const rimShadowAngles = { start: Math.PI * 0.1, end: Math.PI * 0.9 };

export function computeLightingTint(scale) {
  const normalized = Math.max(0, Math.min(1, (scale - 0.2) / 1.2));
  const eased = Math.pow(normalized, 1.2);
  const factor = 0.9 + 0.1 * eased;
  const channel = Math.round(255 * factor);
  return (channel << 16) | (channel << 8) | channel;
}

export function computeSphereShadingAlpha(scale) {
  const normalized = Math.max(0, Math.min(1, (scale - 0.2) / 1.2));
  const intensity = 0.3 + 0.5 * Math.pow(normalized, 0.8);

  return {
    highlightAlpha: 0.35 + intensity * 0.25,
    shadowAlpha: 0.18 + intensity * 0.12,
  };
}

export function drawCanvasSphereShading(ctx, x, y, baseRadius, scale, alpha = 1) {
  const { highlightAlpha, shadowAlpha } = computeSphereShadingAlpha(scale);
  const safeAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const rimRadius = baseRadius * rimDrawRadiusFactor;
  const rimWidth = baseRadius * rimDrawWidthFactor;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = shadowAlpha * safeAlpha;
  ctx.lineCap = "round";
  ctx.lineWidth = rimWidth;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.arc(0, 0, rimRadius, rimShadowAngles.start, rimShadowAngles.end);
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.beginPath();
  ctx.arc(-baseRadius * 0.24, baseRadius * 0.28, baseRadius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = highlightAlpha * safeAlpha;
  ctx.lineCap = "round";
  ctx.lineWidth = rimWidth;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(0, 0, rimRadius, rimHighlightAngles.start, rimHighlightAngles.end);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.beginPath();
  ctx.arc(baseRadius * 0.22, -baseRadius * 0.26, baseRadius * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
