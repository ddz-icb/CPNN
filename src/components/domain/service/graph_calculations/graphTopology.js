import UnionFind from "union-find";
export function groupBy(nodes, keyFn) {
  const map = new Map();
  for (const node of nodes) {
    const key = keyFn(node);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(node);
  }
  return map;
}

export function getCentroid(nodes) {
  if (!nodes.length) return { x: 0, y: 0, z: 0, size: 0 };
  let x = 0,
    y = 0,
    z = 0;
  for (const n of nodes) {
    x += n.x;
    y += n.y;
    z += n.z ?? 0;
  }
  return { x: x / nodes.length, y: y / nodes.length, z: z / nodes.length, size: nodes.length };
}

export function getComponentData(graphData) {
  const idToIndexMap = {};
  graphData.nodes.forEach((node, index) => {
    idToIndexMap[node.id] = index;
  });

  const uf = new UnionFind(graphData.nodes.length);
  graphData.links.forEach((link) => {
    const sourceIndex = idToIndexMap[getEndpointId(link.source)];
    const targetIndex = idToIndexMap[getEndpointId(link.target)];
    uf.link(sourceIndex, targetIndex);
  });

  const idToComponent = [];
  const componentSizes = [];
  graphData.nodes.forEach((node) => {
    const component = uf.find(idToIndexMap[node.id]);
    componentSizes[component] = componentSizes[component] ? componentSizes[component] + 1 : 1;

    idToComponent[node.id] = component;
  });
  return [idToComponent, componentSizes];
}

export function getComponentSizes(graphData) {
  const [, componentSizes] = getComponentData(graphData);
  return componentSizes.filter(Number.isFinite);
}

export function getNodeDegreeData(graphData) {
  const degrees = new Map((graphData.nodes ?? []).map((node) => [node.id, 0]));

  (graphData.links ?? []).forEach((link) => {
    const sourceId = getEndpointId(link.source);
    const targetId = getEndpointId(link.target);
    if (!degrees.has(sourceId) || !degrees.has(targetId)) return;
    degrees.set(sourceId, degrees.get(sourceId) + 1);
    degrees.set(targetId, degrees.get(targetId) + 1);
  });

  return degrees;
}

export function getAdjacentData(graphData) {
  const neighborCount = {};

  graphData.links.forEach((link) => {
    const sourceId = getEndpointId(link.source);
    const targetId = getEndpointId(link.target);
    neighborCount[sourceId] = (neighborCount[sourceId] || 0) + 1;
    neighborCount[targetId] = (neighborCount[targetId] || 0) + 1;
  });

  const idToNeighborCount = new Map();
  Object.keys(neighborCount).forEach((key) => {
    idToNeighborCount.set(key, neighborCount[key]);
  });

  return idToNeighborCount;
}

export function getUniqueNeighborCountData(graphData) {
  const neighborIdsByNodeId = new Map((graphData.nodes ?? []).map((node) => [node.id, new Set()]));

  (graphData.links ?? []).forEach((link) => {
    const sourceId = getEndpointId(link.source);
    const targetId = getEndpointId(link.target);
    if (sourceId === targetId || !neighborIdsByNodeId.has(sourceId) || !neighborIdsByNodeId.has(targetId)) return;
    neighborIdsByNodeId.get(sourceId).add(targetId);
    neighborIdsByNodeId.get(targetId).add(sourceId);
  });

  return new Map(Array.from(neighborIdsByNodeId, ([nodeId, neighborIds]) => [nodeId, neighborIds.size]));
}

export function getAdjacentNodes(graphData, nodeId) {
  if (!graphData || !nodeId) return [];
  const { nodes = [], links = [] } = graphData;
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const adjacencyMap = new Map();

  links.forEach((link) => {
    const sourceId = getEndpointId(link.source);
    const targetId = getEndpointId(link.target);
    if (sourceId !== nodeId && targetId !== nodeId) return;

    const neighborId = sourceId === nodeId ? targetId : sourceId;
    if (!neighborId || neighborId === nodeId) return;

    const neighborNode = nodeMap.get(neighborId);
    if (!neighborNode) return;

    const entry = adjacencyMap.get(neighborId) ?? {
      node: neighborNode,
      connections: [],
      maxWeight: 0,
    };

    entry.connections.push({
      attribs: link.attrib === undefined || link.attrib === null ? [] : [link.attrib],
      weight: link.weight,
      directed: Boolean(link.directed),
      direction: link.directed ? (sourceId === nodeId ? "outgoing" : "incoming") : "undirected",
      sourceId,
      targetId,
    });

    entry.maxWeight = Math.max(entry.maxWeight, getLinkWeight(link) ?? 0);
    adjacencyMap.set(neighborId, entry);
  });

  return Array.from(adjacencyMap.values()).sort((a, b) => {
    if (b.maxWeight !== a.maxWeight) {
      return (b.maxWeight ?? 0) - (a.maxWeight ?? 0);
    }
    const labelA = a.node?.id ?? "";
    const labelB = b.node?.id ?? "";
    return labelA.localeCompare(labelB);
  });
}
