import { drawCircleCanvas } from "../canvas_drawing/canvasNodeRenderer.js";
import {
  drawLineCanvas,
  drawLineChevronQueueCanvas,
} from "../canvas_drawing/canvasLinkRenderer.js";
import {
  get3DLinkDepthScale,
  MIN_3D_LINK_SCREEN_LENGTH,
} from "../canvas_drawing/linkStyle.js";
import { getParallelLinkLayoutData } from "../canvas_drawing/linkLayout.js";
import { computeLightingTint } from "../canvas_drawing/sphereShading.js";
import { DEFAULT_FONT_SIZE, NODE_LABEL_OFFSET_Y } from "../canvas_drawing/drawingConstants.js";
import { getNodeIdName } from "../parsing/nodeIdParsing.js";
import {
  drawLinkHighlightIfActive,
  drawNodeHighlightIfActive,
  getInterpolatedFocusAlpha,
  getInterpolatedFocusWidthScale,
  getRenderAlpha,
  getSelectionAlpha,
  toNodeIdSet,
} from "./exportHighlights.js";

export function build3DRenderQueue(graphData, nodeMap) {
  const items = [];
  const linkLayouts = getParallelLinkLayoutData(graphData.links);
  graphData.links.forEach((link, index) => {
    items.push({ type: "link", depth: link.depth ?? 0, link, index, layout: linkLayouts.get(index) });
  });
  for (const node of graphData.nodes) {
    const mapEntry = nodeMap?.[node.id];
    items.push({ type: "node", depth: node.depth ?? 0, node, mapEntry });
    const labelVisible = node.labelVisible ?? mapEntry?.nodeLabel?.visible ?? false;
    if (labelVisible) {
      items.push({ type: "label", depth: node.depth ?? 0, node, mapEntry });
    }
  }

  const priority = { link: 0, node: 1, label: 2 };
  items.sort((a, b) => (b.depth ?? 0) - (a.depth ?? 0) || (priority[a.type] ?? 0) - (priority[b.type] ?? 0));
  return items;
}


function drawLabel(ctx, node, mapEntry, textColor) {
  const labelText = node.labelText ?? mapEntry?.nodeLabel?.text ?? getNodeIdName(node.id);
  const baseFontSize = node.labelFontSize ?? mapEntry?.nodeLabel?._fontSize ?? DEFAULT_FONT_SIZE;
  const scale = node.scale ?? mapEntry?.circle?.scale?.x ?? 1;
  const labelX = node.labelX ?? mapEntry?.nodeLabel?.x ?? node.x;
  const labelTopY = node.labelY ?? mapEntry?.nodeLabel?.y ?? node.y + NODE_LABEL_OFFSET_Y * scale;
  const labelY = labelTopY + 10 * scale;
  const fontSize = baseFontSize * scale;

  ctx.font = `${fontSize}px sans-serif`;
  ctx.fillStyle = textColor;
  const textWidth = ctx.measureText(labelText).width;
  ctx.fillText(labelText, labelX - textWidth / 2, labelY);
}

export function render3DQueue(ctx, items, drawParams, gridOptions) {
  const {
    linkWidth,
    linkColorscheme,
    linkAttribsToColorIndices,
    circleBorderColor,
    nodeColorscheme,
    nodeAttribsToColorIndices,
    textColor,
    enableShading,
    highlightNodeIds,
    highlightNodeAlphas,
    highlightLinkIds,
    highlightLinkAlphas,
    communityHighlightNodeIds,
    communityHighlightNodeAlphas,
    highlightColor,
    communityHighlightColor,
    labelOpacity = 1,
    focusFromNodeId,
    focusToNodeId,
    focusProgress = 1,
  } = drawParams;
  const highlightNodeIdSet = toNodeIdSet(highlightNodeIds);
  const highlightLinkIdSet = toNodeIdSet(highlightLinkIds);
  const communityHighlightNodeIdSet = toNodeIdSet(communityHighlightNodeIds);
  const highlightedLinkBundles = new Set();
  const pendingLinkChevrons = [];
  const flushLinkChevrons = () =>
    drawLineChevronQueueCanvas(ctx, pendingLinkChevrons, linkWidth, linkColorscheme, linkAttribsToColorIndices, {
      clear: true,
      minLength: MIN_3D_LINK_SCREEN_LENGTH,
    });

  if (gridOptions?.showGrid && Array.isArray(gridOptions.segments)) {
    drawGridExport(ctx, gridOptions.segments, textColor);
  }

  for (const item of items) {
    if (item.type === "link") {
      const link = item.link;
      const alpha = getRenderAlpha(link) * getInterpolatedFocusAlpha(link, focusFromNodeId, focusToNodeId, focusProgress);
      if (alpha <= 0) continue;
      const sourceScale = link.source?.scale ?? 1;
      const targetScale = link.target?.scale ?? 1;
      const widthScale = get3DLinkDepthScale(sourceScale, targetScale);
      if (alpha < 1) {
        ctx.save();
        ctx.globalAlpha *= alpha;
      }
      drawLinkHighlightIfActive(
        ctx,
        link,
        item.index,
        highlightLinkIdSet,
        highlightColor,
        linkWidth,
        widthScale,
        item.layout,
        highlightedLinkBundles,
        highlightLinkAlphas,
        getInterpolatedFocusWidthScale(link, focusFromNodeId, focusToNodeId, focusProgress),
      );
      drawLineCanvas(ctx, link, linkWidth, linkColorscheme, linkAttribsToColorIndices, {
        widthScale,
        minLength: MIN_3D_LINK_SCREEN_LENGTH,
        layout: item.layout,
        drawChevron: false,
      });
      if (alpha < 1) ctx.restore();
      pendingLinkChevrons.push({ link, layout: item.layout, alpha, widthScale });
    } else if (item.type === "node") {
      flushLinkChevrons();
      const { node, mapEntry } = item;
      const scale = node.scale ?? mapEntry?.circle?.scale?.x ?? 1;
      const tint = computeLightingTint(scale);
      const alpha = getRenderAlpha(node);
      if (alpha <= 0) continue;
      if (alpha < 1) {
        ctx.save();
        ctx.globalAlpha *= alpha;
      }
      drawCircleCanvas(ctx, node, mapEntry?.circle, circleBorderColor, nodeColorscheme, nodeAttribsToColorIndices, {
        scale,
        tint,
        enableShading,
        alpha,
      });
      drawNodeHighlightIfActive(ctx, node, highlightNodeIdSet, highlightColor, scale, alpha * getSelectionAlpha(node.id, highlightNodeAlphas));
      drawNodeHighlightIfActive(ctx, node, communityHighlightNodeIdSet, communityHighlightColor, scale, alpha * getSelectionAlpha(node.id, communityHighlightNodeAlphas));
      if (alpha < 1) ctx.restore();
    } else if (item.type === "label") {
      flushLinkChevrons();
      const alpha = getRenderAlpha(item.node);
      if (alpha <= 0 || labelOpacity <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= alpha * labelOpacity;
      drawLabel(ctx, item.node, item.mapEntry, textColor);
      ctx.restore();
    }
  }

  flushLinkChevrons();
}

export function render2DGraph(ctx, graphData, nodeMap, params) {
  const {
    linkWidth,
    linkColorscheme,
    linkAttribsToColorIndices,
    circleBorderColor,
    nodeColorscheme,
    nodeAttribsToColorIndices,
    textColor,
    highlightNodeIds,
    highlightNodeAlphas,
    highlightLinkIds,
    highlightLinkAlphas,
    communityHighlightNodeIds,
    communityHighlightNodeAlphas,
    highlightColor,
    communityHighlightColor,
    labelOpacity = 1,
    focusFromNodeId,
    focusToNodeId,
    focusProgress = 1,
  } = params;
  const highlightNodeIdSet = toNodeIdSet(highlightNodeIds);
  const highlightLinkIdSet = toNodeIdSet(highlightLinkIds);
  const communityHighlightNodeIdSet = toNodeIdSet(communityHighlightNodeIds);
  const highlightedLinkBundles = new Set();

  const linkLayouts = getParallelLinkLayoutData(graphData.links);
  for (let index = 0; index < graphData.links.length; index += 1) {
    const link = graphData.links[index];
    const alpha = getRenderAlpha(link) * getInterpolatedFocusAlpha(link, focusFromNodeId, focusToNodeId, focusProgress);
    if (alpha <= 0) continue;
    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
    }
    drawLinkHighlightIfActive(
      ctx,
      link,
      index,
      highlightLinkIdSet,
      highlightColor,
      linkWidth,
      1,
      linkLayouts.get(index),
      highlightedLinkBundles,
      highlightLinkAlphas,
      getInterpolatedFocusWidthScale(link, focusFromNodeId, focusToNodeId, focusProgress),
    );
    drawLineCanvas(ctx, link, linkWidth, linkColorscheme, linkAttribsToColorIndices, { layout: linkLayouts.get(index), drawChevron: false });
    if (alpha < 1) ctx.restore();
  }

  drawLineChevronQueueCanvas(
    ctx,
    graphData.links.map((link, index) => ({ link, layout: linkLayouts.get(index), alpha: getRenderAlpha(link) * getInterpolatedFocusAlpha(link, focusFromNodeId, focusToNodeId, focusProgress) })),
    linkWidth,
    linkColorscheme,
    linkAttribsToColorIndices,
  );

  for (const node of graphData.nodes) {
    const mapEntry = nodeMap?.[node.id];
    const alpha = getRenderAlpha(node);
    if (alpha <= 0) continue;
    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
    }
    drawCircleCanvas(ctx, node, mapEntry?.circle, circleBorderColor, nodeColorscheme, nodeAttribsToColorIndices, { alpha });
    drawNodeHighlightIfActive(ctx, node, highlightNodeIdSet, highlightColor, 1, alpha * getSelectionAlpha(node.id, highlightNodeAlphas));
    drawNodeHighlightIfActive(ctx, node, communityHighlightNodeIdSet, communityHighlightColor, 1, alpha * getSelectionAlpha(node.id, communityHighlightNodeAlphas));
    const labelVisible = node.labelVisible ?? mapEntry?.nodeLabel?.visible ?? false;
    if (labelVisible && labelOpacity > 0) {
      ctx.save();
      ctx.globalAlpha *= labelOpacity;
      drawLabel(ctx, node, mapEntry, textColor);
      ctx.restore();
    }
    if (alpha < 1) ctx.restore();
  }
}

export function renderGraphFrameToCanvas(
  ctx,
  graphData,
  drawParams,
  { threeD = false, enableShading = true, showGrid = false, gridSegments = [], transform = null } = {}
) {
  if (!ctx || !graphData) return;

  ctx.save();

  if (transform) {
    ctx.translate(transform.x ?? 0, transform.y ?? 0);
    ctx.scale(transform.k ?? 1, transform.k ?? 1);
  }

  if (threeD) {
    const queue = build3DRenderQueue(graphData, null);
    render3DQueue(ctx, queue, { ...drawParams, enableShading }, { showGrid, segments: gridSegments });
  } else {
    render2DGraph(ctx, graphData, null, drawParams);
  }

  ctx.restore();
}

function drawGridExport(ctx, segments, color) {
  ctx.save();
  ctx.strokeStyle = color ?? "#6b7280";
  ctx.globalAlpha = 1;

  for (const seg of segments) {
    const { p1, p2, axis } = seg || {};
    if (!p1 || !p2) continue;
    ctx.beginPath();
    ctx.lineWidth = axis ? 3 : 1.5;
    ctx.globalAlpha = axis ? 0.45 : 0.25;
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  ctx.restore();
}
