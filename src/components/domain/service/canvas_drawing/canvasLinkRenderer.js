import { getLinkDirection } from "../graph_calculations/graphLinkUtils.js";
import { isAdditionalLinkAttrib } from "../enrichment/additionalLinkEnrichment.js";
import { getColor } from "./colorUtils.js";
import { CHEVRON_STROKE_FACTOR, getChevronExtension, getChevronGeometry, getOutsideSign } from "./linkChevron.js";
import { getChevronRenderEntries, getLineGeometry } from "./linkLayout.js";
import { getDottedPattern } from "./linkStyle.js";

function drawChevronCanvas(ctx, geometry, color, width, scale = 1) {
  if (!geometry) return;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < geometry.repeatCount; i++) {
    const offsetX = geometry.repeatStartX + i * geometry.repeatStepX;
    const offsetY = geometry.repeatStartY + i * geometry.repeatStepY;
    ctx.moveTo(geometry.firstX + offsetX, geometry.firstY + offsetY);
    ctx.lineTo(geometry.tipX + offsetX, geometry.tipY + offsetY);
  }
  ctx.lineCap = "butt";
  ctx.setLineDash([]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width * scale * CHEVRON_STROKE_FACTOR;
  ctx.stroke();
  ctx.restore();
}

function withCanvasAlpha(ctx, alpha, draw) {
  if (alpha < 1) {
    ctx.save();
    ctx.globalAlpha *= alpha;
  }
  draw();
  if (alpha < 1) ctx.restore();
}

export function drawLineCanvas(ctx, link, linkWidth, colorscheme, attribToColorIndex, options = {}) {
  const widthScale = options.widthScale ?? 1;
  const adjustedWidth = linkWidth * widthScale;
  const geometry = getLineGeometry(link, adjustedWidth, options.layout, options.minLength ?? 0);
  if (!geometry) return;

  const attrib = link.attrib;
  const color = getColor(attribToColorIndex[attrib], colorscheme);

  if (options.drawBody !== false) {
    ctx.lineWidth = adjustedWidth;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(geometry.sourceX, geometry.sourceY);
    ctx.lineTo(geometry.targetX, geometry.targetY);
    ctx.strokeStyle = color;
    if (isAdditionalLinkAttrib(attrib)) {
      const { dash, gap } = getDottedPattern(adjustedWidth);
      ctx.setLineDash([dash, gap]);
    }
    ctx.stroke();
    ctx.closePath();
  }

  if (options.drawChevron !== false) {
    drawChevronCanvas(
      ctx,
      getChevronGeometry(
        geometry.sourceXBase,
        geometry.sourceYBase,
        geometry.targetXBase,
        geometry.targetYBase,
        getLinkDirection(link),
        geometry.offsetX,
        geometry.offsetY,
        linkWidth,
        widthScale,
        getOutsideSign(geometry.shift),
        getChevronExtension(options.layout, adjustedWidth),
      ),
      color,
      linkWidth,
      widthScale,
    );
  }
  ctx.setLineDash([]);
}

export function drawLineChevronQueueCanvas(ctx, queue, linkWidth, colorscheme, attribToColorIndex, options = {}) {
  if (!queue.length) return;

  const { clear = false, ...drawOptions } = options;
  const links = queue.map((entry) => entry.link);
  const layouts = new Map(queue.map((entry, index) => [index, entry.layout]));

  for (const { index } of getChevronRenderEntries(links, layouts)) {
    const entry = queue[index];
    const alpha = entry.alpha ?? 1;
    if (alpha <= 0) continue;
    withCanvasAlpha(ctx, alpha, () =>
      drawLineCanvas(ctx, entry.link, linkWidth, colorscheme, attribToColorIndex, {
        ...drawOptions,
        layout: entry.layout,
        widthScale: entry.widthScale ?? drawOptions.widthScale,
        drawBody: false,
      }),
    );
  }

  if (clear) queue.length = 0;
}
