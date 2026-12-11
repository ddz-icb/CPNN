import { getEndpointId } from "../../../domain/service/graph_calculations/graphUtils.js";
import { cloneSerializable } from "../../../domain/service/videography/keyframeScene.js";

export function captureAppearanceSnapshot(appearance) {
  if (!appearance) return null;

  return cloneSerializable({
    showNodeLabels: Boolean(appearance.showNodeLabels),
    linkWidth: Number.isFinite(Number.parseFloat(appearance.linkWidth)) ? Number.parseFloat(appearance.linkWidth) : 2,
    enable3DShading: Boolean(appearance.enable3DShading),
    show3DGrid: Boolean(appearance.show3DGrid),
    threeD: Boolean(appearance.threeD),
  });
}

export function captureColorschemeSnapshot(colorschemeState) {
  if (!colorschemeState) return null;

  return cloneSerializable({
    nodeColorscheme: colorschemeState.nodeColorscheme ?? null,
    linkColorscheme: colorschemeState.linkColorscheme ?? null,
    linkAttribsToColorIndices: toPlainColorIndexMap(colorschemeState.linkAttribsToColorIndices),
    nodeAttribsToColorIndices: toPlainColorIndexMap(colorschemeState.nodeAttribsToColorIndices),
  });
}

function toPlainColorIndexMap(mapping) {
  if (!mapping || typeof mapping !== "object") return null;
  return Object.fromEntries(
    Object.entries(mapping)
      .filter(([key, value]) => key !== "length" && Number.isFinite(Number.parseInt(value, 10)))
      .map(([key, value]) => [key, Number.parseInt(value, 10)]),
  );
}

export function captureGraphSnapshot(graphData, nodeMap, mode) {
  if (!Array.isArray(graphData?.nodes) || !Array.isArray(graphData?.links)) return null;
  const snapshotNodes = graphData.nodes
    .filter((node) => shouldCaptureNode(node, nodeMap?.[node.id]))
    .map((node) => captureRenderedNode(node, nodeMap?.[node.id], mode));
  const capturedNodeIds = new Set(snapshotNodes.map((node) => String(node.id)));
  const snapshotLinks = graphData.links
    .map((link) => {
      const source = getEndpointId(link.source);
      const target = getEndpointId(link.target);
      if (!capturedNodeIds.has(String(source)) || !capturedNodeIds.has(String(target))) return null;

      return cloneSerializable({
        ...link,
        source,
        target,
      });
    })
    .filter(Boolean);

  return {
    ...graphData,
    nodes: snapshotNodes,
    links: snapshotLinks,
  };
}

function shouldCaptureNode(node, entry) {
  if (!entry?.circle) return true;
  if (entry.circle.__hiddenByFilter === true) return false;
  return entry.circle.visible !== false || entry.circle.__hiddenByProjection === true;
}

function captureRenderedNode(node, entry, mode) {
  const circle = entry?.circle;
  const sourceNode = entry?.node ?? node;
  const renderedNode = {
    ...node,
    x: finiteSceneNumber(sourceNode?.fx ?? sourceNode?.x ?? node.x, 0),
    y: finiteSceneNumber(sourceNode?.fy ?? sourceNode?.y ?? node.y, 0),
  };

  if (mode === "2d" && circle && circle.visible !== false) {
    renderedNode.x = finiteSceneNumber(circle.x, renderedNode.x);
    renderedNode.y = finiteSceneNumber(circle.y, renderedNode.y);
  }

  const nodeLabel = entry?.nodeLabel;
  if (nodeLabel && nodeLabel.destroyed !== true) {
    renderedNode.labelX = finiteSceneNumber(nodeLabel.x, renderedNode.x);
    renderedNode.labelY = finiteSceneNumber(nodeLabel.y, renderedNode.y);
    renderedNode.labelVisible = nodeLabel.visible !== false;
    renderedNode.labelText = typeof nodeLabel.text === "string" ? nodeLabel.text : renderedNode.labelText;
    renderedNode.labelFontSize = finiteSceneNumber(nodeLabel._fontSize, renderedNode.labelFontSize);
  }

  renderedNode.z = finiteSceneNumber(getNodeWorldZ(node, entry), 0);
  return cloneSerializable(renderedNode);
}

function getNodeWorldZ(node, entry) {
  const sourceNode = entry?.node ?? node;
  return sourceNode?.fz ?? sourceNode?.z ?? node?.z ?? 0;
}

function finiteSceneNumber(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

