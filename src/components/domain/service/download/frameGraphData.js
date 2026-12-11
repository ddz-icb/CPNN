import { DEFAULT_FONT_SIZE, NODE_LABEL_OFFSET_Y } from "../canvas_drawing/drawingConstants.js";
import { getCameraViewParams } from "../canvas_drawing/camera3D.js";
import { getNodeIdName } from "../parsing/nodeIdParsing.js";
import {
  computeProjections,
  projectGridLines,
  translateCameraForContainer,
  translateGridLinesForContainer,
  translateNodeForContainer,
} from "./exportProjection.js";

export function build2DFrameGraphData(graphData, nodeMap, { showNodeLabels = false } = {}) {
  if (!graphData?.nodes || !graphData?.links) return null;

  const nodes = graphData.nodes.map((node) => buildFrameNode(node, nodeMap?.[node.id], { showNodeLabels }));
  const nodeLookup = new Map(nodes.map((node) => [node.id, node]));
  const links = buildFrameLinks(graphData.links, nodeLookup);

  return { nodes, links };
}

export function build3DFrameGraphData(
  graphData,
  nodeMap,
  { camera, sourceContainer, targetContainer, showNodeLabels = false, gridLines = [] } = {}
) {
  if (!graphData?.nodes || !graphData?.links || !targetContainer?.width || !targetContainer?.height) {
    return { graph: null, gridSegments: [] };
  }

  const sameContainerSize =
    sourceContainer?.width === targetContainer.width &&
    sourceContainer?.height === targetContainer.height;
  const worldNodes = sameContainerSize
    ? graphData.nodes
    : graphData.nodes.map((node) => translateNodeForContainer(node, sourceContainer, targetContainer));
  const frameCamera = sameContainerSize
    ? camera
    : translateCameraForContainer(camera, sourceContainer, targetContainer);
  const view = getCameraViewParams(frameCamera, targetContainer.width, targetContainer.height);
  const projections = computeProjections(worldNodes, view);

  const nodes = [];
  const nodeLookup = new Map();

  worldNodes.forEach((node) => {
    const projection = projections[node.id];
    if (!projection || projection.visible === false) return;

    const frameNode = {
      ...buildFrameNode(node, nodeMap?.[node.id], { showNodeLabels }),
      x: projection.x,
      y: projection.y,
      scale: projection.scale,
      depth: projection.depth,
      labelX: projection.x,
      labelY: projection.y + NODE_LABEL_OFFSET_Y * projection.scale,
    };

    nodes.push(frameNode);
    nodeLookup.set(node.id, frameNode);
  });

  const links = buildFrameLinks(graphData.links, nodeLookup);
  const shiftedGridLines = sameContainerSize
    ? gridLines
    : translateGridLinesForContainer(gridLines, sourceContainer, targetContainer);
  const gridSegments = projectGridLines(shiftedGridLines, frameCamera, targetContainer);

  return {
    graph: { nodes, links },
    gridSegments,
  };
}

function buildFrameNode(node, mapEntry, { showNodeLabels = false } = {}) {
  const nodeLabel = mapEntry?.nodeLabel;
  const labelText = nodeLabel?.text ?? getNodeIdName(node.id);
  const scale = node.scale ?? 1;

  return {
    ...node,
    scale,
    depth: node.depth ?? 0,
    labelVisible: showNodeLabels,
    labelX: node.labelX ?? node.x,
    labelY: node.labelY ?? node.y + NODE_LABEL_OFFSET_Y * scale,
    labelText,
    labelFontSize: nodeLabel?._fontSize ?? DEFAULT_FONT_SIZE,
  };
}

function buildFrameLinks(links, nodeLookup) {
  return (links ?? [])
    .map((link, index) => {
      const sourceId = typeof link.source === "object" ? link.source.id : link.source;
      const targetId = typeof link.target === "object" ? link.target.id : link.target;

      const source = nodeLookup.get(sourceId);
      const target = nodeLookup.get(targetId);
      if (!source || !target) return null;

      return {
        ...link,
        __linkIndex: index,
        __sourceId: sourceId,
        __targetId: targetId,
        depth: Math.max(source.depth ?? 0, target.depth ?? 0),
        source: { x: source.x, y: source.y, scale: source.scale, depth: source.depth },
        target: { x: target.x, y: target.y, scale: target.scale, depth: target.depth },
      };
    })
    .filter(Boolean);
}
