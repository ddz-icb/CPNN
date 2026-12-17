import Graph from "graphology";
import louvain from "graphology-communities-louvain";
import { getEndpointId, getUndirectedLinkKey, getLinkWeight } from "./graphLinkUtils.js";

export function getCommunityData(graphData, options = {}) {
  if (graphData.nodes.length === 0 || !graphData.links?.length) return [null, null];

  const communityOptions = {
    ...options,
    randomWalk: options.randomWalk ?? false,
  };

  const newGraph = new Graph();

  graphData.nodes.forEach((node) => {
    newGraph.addNode(node.id);
  });

  const edgeWeights = new Map();
  graphData.links.forEach((link) => {
    const sourceId = getEndpointId(link.source);
    const targetId = getEndpointId(link.target);
    const edgeKey = getUndirectedLinkKey(sourceId, targetId);
    if (!edgeKey) return;
    // Community detection needs numeric edge strength; keep this fallback out of graph data.
    const weight = getLinkWeight(link) ?? 1;
    edgeWeights.set(edgeKey, Math.max(edgeWeights.get(edgeKey) ?? 0, weight));
  });

  edgeWeights.forEach((weight, edgeKey) => {
    const [sourceId, targetId] = edgeKey.split("---");

    if (newGraph.hasNode(sourceId) && newGraph.hasNode(targetId) && !newGraph.hasEdge(sourceId, targetId)) {
      newGraph.addUndirectedEdge(sourceId, targetId, { weight });
    }
  });

  if (newGraph.size === 0) return [null, null];

  louvain.assign(newGraph, communityOptions);

  const idToComm = {};
  const commToSize = {};

  newGraph.forEachNode((nodeId, attributes) => {
    const community = attributes.community;
    idToComm[nodeId] = community;

    commToSize[community] = (commToSize[community] || 0) + 1;
  });

  return [idToComm, commToSize];
}

