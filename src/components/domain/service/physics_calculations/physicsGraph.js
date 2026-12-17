import { getCentroid } from "../graph_calculations/graphTopology.js";
import { getLinkWeight } from "../graph_calculations/graphLinkUtils.js";

export const accuracyBarnesHut = 0.3;
export const maxDistanceChargeForce = 300;
export const nodeRepulsionMultiplier = -300;

const minLinkLengthFactor = 0.15;
const groupRepulsionMultiplier = 10;

export function borderCheck(radius, borderHeight, borderWidth, center, borderDepth = Math.min(borderHeight, borderWidth), useDepth = true) {
  let nodes;
  let strength = 1;

  const leftBorder = center.x - (borderWidth * strength) / 2;
  const rightBorder = center.x + (borderWidth * strength) / 2;
  const topBorder = center.y - (borderHeight * strength) / 2;
  const bottomBorder = center.y + (borderHeight * strength) / 2;
  const centerZ = center?.z ?? 0;
  const nearBorder = centerZ - (borderDepth * strength) / 2;
  const farBorder = centerZ + (borderDepth * strength) / 2;

  function force(alpha) {
    for (const node of nodes) {
      let dx = 0,
        dy = 0;
      if (node.x < leftBorder + radius) dx += (leftBorder + radius - node.x) * strength;
      else if (node.x > rightBorder - radius) dx += (rightBorder - radius - node.x) * strength;

      if (node.y < topBorder + radius) dy += (topBorder + radius - node.y) * strength;
      else if (node.y > bottomBorder - radius) dy += (bottomBorder - radius - node.y) * strength;

      node.vx += dx * alpha;
      node.vy += dy * alpha;

      if (useDepth && node.z != null) {
        let dz = 0;
        if (node.z < nearBorder + radius) dz += (nearBorder + radius - node.z) * strength;
        else if (node.z > farBorder - radius) dz += (farBorder - radius - node.z) * strength;

        node.vz = (node.vz ?? 0) + dz * alpha;
      }
    }
  }

  force.initialize = (_) => {
    nodes = _;
  };
  force.strength = (_) => (_ === undefined ? strength : ((strength = _), force));
  return force;
}

export function groupRepulsionForce(IdToGroup, centroidThreshold = 3, useDepth = true) {
  let nodes;
  let strength = 0.1;

  let groupIds = [];
  let nodeToGroup = new Map();

  function initialize(n) {
    nodes = n;

    const idSet = new Set(Object.values(IdToGroup));
    groupIds = [...idSet];

    nodeToGroup.clear();
    for (const node of nodes) {
      nodeToGroup.set(node, IdToGroup[node.id]);
    }
  }

  function force(alpha) {
    if (!nodes) return;

    const groupSums = new Map();
    for (const compId of groupIds) {
      groupSums.set(compId, { x: 0, y: 0, z: 0, count: 0 });
    }

    for (const node of nodes) {
      const compId = nodeToGroup.get(node);
      const acc = groupSums.get(compId);
      acc.x += node.x;
      acc.y += node.y;
      acc.z += node.z ?? 0;
      acc.count++;
    }

    const centroids = [];
    for (const [compId, { x, y, z, count }] of groupSums) {
      if (count >= centroidThreshold) {
        centroids.push({
          compId,
          x: x / count,
          y: y / count,
          z: z / count,
        });
      }
    }

    const strengthFactor = strength * centroidThreshold * alpha * groupRepulsionMultiplier * (1 / centroids.length);

    for (const node of nodes) {
      const compId = nodeToGroup.get(node);

      for (const centroid of centroids) {
        if (centroid.compId === compId) continue;

        const dx = centroid.x - node.x;
        const dy = centroid.y - node.y;
        const dz = useDepth ? (centroid.z ?? 0) - (node.z ?? 0) : 0;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 1e-4) continue;
        const inverseDist = 1 / Math.sqrt(distSq);
        const f = strengthFactor * inverseDist;

        node.vx -= dx * f;
        node.vy -= dy * f;
        if (useDepth && node.vz != null) {
          node.vz -= dz * f;
        }
      }
    }
  }

  force.initialize = initialize;
  force.strength = (s) => (s === undefined ? strength : ((strength = s), force));
  return force;
}

export function circularForce(IdToComp, adjacentCountMap, minCircleSize, threeD = false) {
  let nodes;
  let strength = 1;
  let groupIdToNodes = new Map();
  let groupIdToNodesSorted = new Map();
  let groupIdToRadius = new Map();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  function recomputeGroups() {
    groupIdToNodes.clear();
    for (const n of nodes) {
      const gId = IdToComp[n.id];
      if (!groupIdToNodes.has(gId)) groupIdToNodes.set(gId, []);
      groupIdToNodes.get(gId).push(n);
    }
    groupIdToNodesSorted.clear();
    groupIdToRadius.clear();
    for (const [id, group] of groupIdToNodes) {
      groupIdToNodesSorted.set(
        id,
        group.slice().sort((a, b) => adjacentCountMap.get(b.id) - adjacentCountMap.get(a.id)),
      );
      groupIdToRadius.set(id, 50 * Math.sqrt(group.length));
    }
  }

  function force(alpha) {
    const centroids = new Map();

    for (const [id, group] of groupIdToNodes) {
      centroids.set(id, getCentroid(group));
    }

    // circular force in 2D, spherical layout in 3D
    for (const [id, centroid] of centroids) {
      const group = groupIdToNodesSorted.get(id);
      if (group.length < minCircleSize) continue;
      const radius = groupIdToRadius.get(id);
      const len = group.length;
      for (let i = 0; i < len; i++) {
        let targetX = centroid.x;
        let targetY = centroid.y;
        let targetZ = centroid.z ?? 0;

        if (threeD) {
          const t = (i + 0.5) / len;
          const y = 1 - 2 * t;
          const r = Math.sqrt(Math.max(0, 1 - y * y));
          const theta = goldenAngle * i;
          const x = Math.cos(theta) * r;
          const z = Math.sin(theta) * r;
          targetX = centroid.x + radius * x;
          targetY = centroid.y + radius * y;
          targetZ = (centroid.z ?? 0) + radius * z;
        } else {
          const angle = (2 * Math.PI * i) / len - Math.PI / 2;
          targetX = centroid.x + radius * Math.cos(angle);
          targetY = centroid.y + radius * Math.sin(angle);
        }

        const dx = targetX - group[i].x;
        const dy = targetY - group[i].y;
        const dz = targetZ - (group[i].z ?? 0);
        group[i].vx += dx * alpha * strength;
        group[i].vy += dy * alpha * strength;
        if (threeD) {
          group[i].vz = (group[i].vz ?? 0) + dz * alpha * strength;
        }
      }
    }

    const centroidIds = [...centroids.keys()];
    for (let i = 0; i < centroidIds.length; i++) {
      const id1 = centroidIds[i];
      const c1 = centroids.get(id1);
      const radius1 = groupIdToRadius.get(id1);
      const nodes1 = groupIdToNodes.get(id1);

      for (let j = i + 1; j < centroidIds.length; j++) {
        const id2 = centroidIds[j];
        const c2 = centroids.get(id2);
        const radius2 = groupIdToRadius.get(id2);

        const dx = c2.x - c1.x;
        const dy = c2.y - c1.y;
        const dz = threeD ? (c2.z ?? 0) - (c1.z ?? 0) : 0;
        const distSq = dx * dx + dy * dy + dz * dz;

        const minDist = radius1 + radius2 + 10;
        const minDistSq = minDist * minDist;

        if (distSq < minDistSq && distSq > 0) {
          const dist = Math.sqrt(distSq);

          const overlap = minDist - dist;
          const force = (overlap / dist) * alpha * strength;

          const forceX = dx * force;
          const forceY = dy * force;
          const forceZ = dz * force;

          const nodes2 = groupIdToNodes.get(id2);

          for (const n of nodes1) {
            n.vx -= forceX;
            n.vy -= forceY;
            if (threeD) n.vz = (n.vz ?? 0) - forceZ;
          }
          for (const n of nodes2) {
            n.vx += forceX;
            n.vy += forceY;
            if (threeD) n.vz = (n.vz ?? 0) + forceZ;
          }
        }
      }
    }
  }

  force.initialize = (_) => {
    nodes = _;
    recomputeGroups();
  };

  return force;
}

export function gravityForce(x, y, z) {
  let nodes;
  let strength = 0.1;

  function force(alpha) {
    for (const node of nodes) {
      node.vx += (x - node.x) * strength * alpha;
      node.vy += (y - node.y) * strength * alpha;

      if (z != null && node.z != null) {
        node.vz = (node.vz ?? 0) + (z - node.z) * strength * alpha;
      }
    }
  }

  force.initialize = (_) => {
    nodes = _;
  };
  force.strength = (_) => (_ === undefined ? strength : ((strength = _), force));
  return force;
}

// Add degree-based height above the XY plane to an otherwise planar graph layout.
export function degreeElevationForce(linkCounts) {
  const minimumHeight = 20;
  const heightRange = 220;
  let nodes = [];
  let positions = new Map();
  let strength = 1;

  function force(alpha) {
    const floor = minimumHeight * Math.max(0, strength);
    for (const node of nodes) {
      node.z = Math.max(floor, Number.isFinite(node.z) ? node.z : 0);
      if (Number.isFinite(node.fz)) node.fz = Math.max(floor, node.fz);
      const velocity = (node.vz ?? 0) + (positions.get(node.id) * strength - node.z) * 0.35 * alpha;
      node.vz = Math.max(floor - node.z, velocity);
    }
  }

  force.initialize = (simulationNodes) => {
    nodes = simulationNodes;
    const floor = minimumHeight * Math.max(0, strength);
    let minDegree = Infinity;
    let maxDegree = 0;
    for (const node of nodes) {
      const count = linkCounts.get(node.id) ?? 0;
      minDegree = Math.min(minDegree, count);
      maxDegree = Math.max(maxDegree, count);
      node.z = Math.max(floor, Number.isFinite(node.z) ? node.z : 0);
      if (Number.isFinite(node.fz)) node.fz = Math.max(floor, node.fz);
    }
    const logMin = Math.log1p(Number.isFinite(minDegree) ? minDegree : 0);
    const logRange = Math.log1p(maxDegree) - logMin;
    positions = new Map(nodes.map((node) => {
      const normalized = logRange > 0 ? (Math.log1p(linkCounts.get(node.id) ?? 0) - logMin) / logRange : 0.5;
      return [node.id, minimumHeight + (1 - normalized) * heightRange];
    }));
  };
  force.strength = (value) => (value === undefined ? strength : ((strength = value), force));
  return force;
}

function normalizeLinkWeight(weight, extent) {
  if (!Number.isFinite(weight)) {
    return null;
  }

  const min = Number.isFinite(extent?.min) ? Math.max(0, extent.min) : 0;
  const max = Number.isFinite(extent?.max) ? Math.max(0, extent.max) : 1;

  if (max <= 0) {
    return 0;
  }
  if (max <= min) {
    return 1;
  }

  return Math.min(Math.max((weight - min) / (max - min), 0), 1);
}

export function getLinkDistance(baseLength, link, weightExtent) {
  const weight = getLinkWeight(link);
  const normalized = normalizeLinkWeight(weight, weightExtent);
  if (normalized === null) {
    return baseLength;
  }

  const scaledLength = baseLength * (1 - normalized);
  return Math.max(scaledLength, baseLength * minLinkLengthFactor);
}
