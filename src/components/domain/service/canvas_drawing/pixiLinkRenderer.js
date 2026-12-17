import * as PIXI from "pixi.js";
import { getEndpointId, getLinkDirection, LINK_DIRECTIONS } from "../graph_calculations/graphLinkUtils.js";
import { isAdditionalLinkAttrib } from "../enrichment/additionalLinkEnrichment.js";
import { getColor } from "./colorUtils.js";
import { CHEVRON_STROKE_FACTOR, getChevronExtension, getChevronGeometry, getOutsideSign } from "./linkChevron.js";
import { getChevronOutwardRank, getChevronRenderEntries, getLineGeometry, getParallelLinkLayoutData, getParallelShift } from "./linkLayout.js";
import { get3DLinkDepthScale, getDottedPattern, getFocusLinkWidthScale, MIN_3D_LINK_SCREEN_LENGTH } from "./linkStyle.js";

let dottedLineTexture3D = null;

function getFocusAlpha(link, nodeId) {
  if (nodeId == null) return 1;
  return getEndpointId(link.source) === nodeId || getEndpointId(link.target) === nodeId ? 1 : 0.15;
}

function drawChevronGraphics(lines, geometry, color, width, scale = 1, alpha = 1) {
  if (!geometry) return;

  for (let i = 0; i < geometry.repeatCount; i++) {
    const offsetX = geometry.repeatStartX + i * geometry.repeatStepX;
    const offsetY = geometry.repeatStartY + i * geometry.repeatStepY;
    lines.moveTo(geometry.firstX + offsetX, geometry.firstY + offsetY)
      .lineTo(geometry.tipX + offsetX, geometry.tipY + offsetY);
  }
  lines.stroke({ color, width: width * scale * CHEVRON_STROKE_FACTOR, cap: "butt", alpha });
}

function getDottedLineTexture3D() {
  if (dottedLineTexture3D) return dottedLineTexture3D;
  if (typeof document === "undefined") return PIXI.Texture.WHITE;

  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 4;
  const context = canvas.getContext("2d");
  if (!context) return PIXI.Texture.WHITE;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  for (let x = 0; x < canvas.width; x += 5) {
    context.fillRect(x, 0, 3, canvas.height);
  }

  dottedLineTexture3D = PIXI.Texture.from(canvas);
  return dottedLineTexture3D;
}

function drawDottedLine(lines, x1, y1, x2, y2, color, width, alpha = 1) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (!Number.isFinite(length) || length <= 0) return;

  const { dash, gap } = getDottedPattern(width);
  const patternSize = dash + gap;

  for (let start = 0; start < length; start += patternSize) {
    const end = Math.min(start + dash, length);
    const startRatio = start / length;
    const endRatio = end / length;

    lines
      .moveTo(x1 + dx * startRatio, y1 + dy * startRatio)
      .lineTo(x1 + dx * endRatio, y1 + dy * endRatio)
      .stroke({ color, width, alpha });
  }
}

function createLineSprites(link, nodeContainers) {
  if (link?.attrib === undefined || link?.attrib === null || !nodeContainers) return [];
  const sprite = new PIXI.Sprite(PIXI.Texture.WHITE);
  sprite.anchor.set(0.5);
  sprite.eventMode = "none";
  sprite.zIndex = 0;
  nodeContainers.addChild(sprite);
  const directionMarker = new PIXI.Graphics();
  directionMarker.eventMode = "none";
  directionMarker.visible = false;
  nodeContainers.addChild(directionMarker);
  sprite.directionMarker = directionMarker;
  return [sprite];
}

export function buildLineLayers(graph, nodeContainers, isThreeD) {
  const lines2D = new PIXI.Graphics();
  let lines3D = null;
  let activeLines = lines2D;

  if (isThreeD && graph?.data?.links) {
    lines3D = graph.data.links.map((link) => createLineSprites(link, nodeContainers));
    lines2D.visible = false;
    activeLines = lines3D;
  }

  return { lines2D, lines3D, activeLines };
}

function lineSpritesMatchLinks(lines3D, links) {
  if (!Array.isArray(lines3D) || !Array.isArray(links)) return false;
  if (lines3D.length !== links.length) return false;
  return lines3D.every(
    (sprites, index) => Array.isArray(sprites) && sprites.length === (links[index]?.attrib === undefined || links[index]?.attrib === null ? 0 : 1),
  );
}

function detachLineSprites(lines3D) {
  if (!Array.isArray(lines3D)) return;
  lines3D.forEach((sprites) => {
    if (!Array.isArray(sprites)) return;
    sprites.forEach((sprite) => {
      if (sprite?.parent) {
        sprite.parent.removeChild(sprite);
      }
      if (sprite?.directionMarker?.parent) {
        sprite.directionMarker.parent.removeChild(sprite.directionMarker);
      }
      sprite?.directionMarker?.destroy?.();
    });
  });
}

function hideLineSprites(sprites) {
  if (!Array.isArray(sprites)) return;
  sprites.forEach(hideLineSprite);
}

function hideLineSprite(sprite) {
  if (sprite) sprite.visible = false;
  if (sprite?.directionMarker) sprite.directionMarker.visible = false;
}

function prepareLineGraphics3D({ graph, nodeContainers, lines3D, lines2D, setPixiState }) {
  if (!graph?.data?.links || !nodeContainers || !setPixiState) return;

  if (!lineSpritesMatchLinks(lines3D, graph.data.links)) {
    detachLineSprites(lines3D);
    const newLines3D = graph.data.links.map((link) => createLineSprites(link, nodeContainers));
    setPixiState("lines3D", newLines3D);
    setPixiState("lines", newLines3D);
  } else {
    lines3D.forEach((sprites) => {
      sprites.forEach((sprite) => {
        if (!sprite) return;
        sprite.visible = true;
        if (!sprite.parent) {
          nodeContainers.addChild(sprite);
        }
        if (sprite.directionMarker && !sprite.directionMarker.parent) {
          nodeContainers.addChild(sprite.directionMarker);
        }
      });
    });
    setPixiState("lines", lines3D);
  }

  if (lines2D) {
    lines2D.visible = false;
    lines2D.clear();
  }
}

function prepareLineGraphics2D({ lines2D, lines3D, setPixiState }) {
  if (!setPixiState) return;

  if (Array.isArray(lines3D)) {
    lines3D.forEach(hideLineSprites);
  } else if (lines3D) {
    lines3D.clear?.();
    lines3D.visible = false;
  }

  if (lines2D) {
    lines2D.visible = true;
  }

  setPixiState("lines", lines2D);
}

export function applyLineGraphicsState(threeD, params) {
  if (threeD) {
    prepareLineGraphics3D(params);
  } else {
    prepareLineGraphics2D(params);
  }
}

function drawLine(lines, link, linkWidth, colorscheme, linkAttribsToColorIndices, layout = null, options = {}) {
  const attrib = link.attrib;
  const color = getColor(linkAttribsToColorIndices[attrib], colorscheme);
  const geometry = getLineGeometry(link, linkWidth, layout);
  if (!geometry) return;

  if (options.drawBody !== false) {
    if (isAdditionalLinkAttrib(attrib)) {
      drawDottedLine(lines, geometry.sourceX, geometry.sourceY, geometry.targetX, geometry.targetY, color, linkWidth, options.alpha ?? 1);
    } else {
      lines.moveTo(geometry.sourceX, geometry.sourceY).lineTo(geometry.targetX, geometry.targetY).stroke({ color, width: linkWidth, alpha: options.alpha ?? 1 });
    }
  }

  if (options.drawChevron !== false) {
    drawChevronGraphics(
      lines,
      getChevronGeometry(
        geometry.sourceXBase,
        geometry.sourceYBase,
        geometry.targetXBase,
        geometry.targetYBase,
        getLinkDirection(link),
        geometry.offsetX,
        geometry.offsetY,
        linkWidth,
        1,
        getOutsideSign(geometry.shift),
        getChevronExtension(layout, linkWidth),
      ),
      color,
      linkWidth,
      1,
      options.alpha ?? 1,
    );
  }
}

export function updateLines(links, lineGraphics, linkWidth, linkColorscheme, linkAttribsToColorIndices, focusNodeId = null, renderPlan = null) {
  if (!lineGraphics || !links) return;

  if (Array.isArray(lineGraphics)) {
    const layouts = renderPlan?.layouts ?? getParallelLinkLayoutData(links);
    for (let i = 0; i < lineGraphics.length; i++) {
      const link = links[i];
      const graphic = lineGraphics[i];
      if (!graphic) continue;
      graphic.clear();
      if (!link) {
        graphic.visible = false;
        continue;
      }
      const focusedLinkWidth = linkWidth * getFocusLinkWidthScale(link, focusNodeId);
      drawLine(graphic, link, focusedLinkWidth, linkColorscheme.data, linkAttribsToColorIndices, layouts.get(i));
      graphic.alpha = getFocusAlpha(link, focusNodeId);
      graphic.visible = true;
      graphic.zIndex = -getChevronOutwardRank(layouts.get(i));
    }
    return;
  }

  lineGraphics.clear();
  lineGraphics.visible = true;
  const layouts = renderPlan?.layouts ?? getParallelLinkLayoutData(links);
  for (let index = 0; index < links.length; index += 1) {
    const link = links[index];
    const focusedLinkWidth = linkWidth * getFocusLinkWidthScale(link, focusNodeId);
    drawLine(lineGraphics, link, focusedLinkWidth, linkColorscheme.data, linkAttribsToColorIndices, layouts.get(index), { drawChevron: false, alpha: getFocusAlpha(link, focusNodeId) });
  }
  for (const { link, layout } of renderPlan?.chevronEntries ?? getChevronRenderEntries(links, layouts)) {
    const focusedLinkWidth = linkWidth * getFocusLinkWidthScale(link, focusNodeId);
    drawLine(lineGraphics, link, focusedLinkWidth, linkColorscheme.data, linkAttribsToColorIndices, layout, { drawBody: false, alpha: getFocusAlpha(link, focusNodeId) });
  }
}

export function updateLines3D(links, lineGraphics, linkWidth, linkColorscheme, linkAttribsToColorIndices, projections, focusNodeId = null, renderPlan = null) {
  if (!Array.isArray(lineGraphics)) return;

  const linkCount = Array.isArray(links) ? links.length : 0;
  const layouts = renderPlan?.layouts ?? getParallelLinkLayoutData(links);

  for (let linkIndex = 0; linkIndex < lineGraphics.length; linkIndex++) {
    const link = linkIndex < linkCount ? links[linkIndex] : null;
    const sprites = lineGraphics[linkIndex];
    if (!Array.isArray(sprites)) continue;

    if (!link) {
      hideLineSprites(sprites);
      continue;
    }

    const source = projections[getEndpointId(link.source)];
    const target = projections[getEndpointId(link.target)];

    if (!source || !target || source.visible === false || target.visible === false) {
      hideLineSprites(sprites);
      continue;
    }

    const sourceDepth = source.depth ?? 0;
    const targetDepth = target.depth ?? 0;
    const depth = Math.max(sourceDepth, targetDepth);
    const depthScale = get3DLinkDepthScale(source.scale, target.scale);
    const focusWidthScale = getFocusLinkWidthScale(link, focusNodeId);
    const widthScaled = linkWidth * focusWidthScale * depthScale;

    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (!Number.isFinite(length) || length < MIN_3D_LINK_SCREEN_LENGTH) {
      hideLineSprites(sprites);
      continue;
    }
    const angle = Math.atan2(dy, dx);
    const midX = (source.x + target.x) / 2;
    const midY = (source.y + target.y) / 2;
    const normedPerpendicularVector = { x: -dy / length, y: dx / length };

    for (let i = 0; i < sprites.length; i++) {
      const sprite = sprites[i];
      if (!sprite) continue;
      if (i > 0) {
        hideLineSprite(sprite);
        continue;
      }

      const layout = layouts.get(linkIndex);
      const shift = getParallelShift(layout, widthScaled);
      const offsetX = shift * normedPerpendicularVector.x;
      const offsetY = shift * normedPerpendicularVector.y;
      const attrib = link.attrib;
      const direction = getLinkDirection(link);

      sprite.visible = true;
      sprite.alpha = getFocusAlpha(link, focusNodeId);
      sprite.position.set(midX + offsetX, midY + offsetY);
      sprite.rotation = angle;
      sprite.width = length;
      sprite.height = widthScaled;
      sprite.texture = isAdditionalLinkAttrib(attrib) ? getDottedLineTexture3D() : PIXI.Texture.WHITE;
      sprite.tint = getColor(linkAttribsToColorIndices[attrib], linkColorscheme.data);
      sprite.zIndex = -(depth ?? 0);

      const marker = sprite.directionMarker;
      if (marker) {
        marker.alpha = sprite.alpha;
        marker.clear();
        marker.visible = direction !== LINK_DIRECTIONS.BOTH;
        if (marker.visible) {
          const geometry = getChevronGeometry(
            source.x,
            source.y,
            target.x,
            target.y,
            direction,
            offsetX,
            offsetY,
            linkWidth * focusWidthScale,
            depthScale,
            getOutsideSign(shift),
            getChevronExtension(layout, widthScaled),
          );
          drawChevronGraphics(marker, geometry, getColor(linkAttribsToColorIndices[attrib], linkColorscheme.data), linkWidth * focusWidthScale, depthScale);
          marker.zIndex = sprite.zIndex - 0.005 - Math.abs(layout?.laneOffset ?? 0) * 0.005;
        }
      }
    }
  }
}
