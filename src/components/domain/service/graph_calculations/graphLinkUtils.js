export const LINK_DIRECTIONS = Object.freeze({
  FORWARD: "forward",
  BOTH: "both",
});

export function getLinkDirection(link) {
  return link?.directed ? LINK_DIRECTIONS.FORWARD : LINK_DIRECTIONS.BOTH;
}

export function getDirectionalLinkEndpoints(link) {
  const source = getEndpointIdText(link?.source);
  const target = getEndpointIdText(link?.target);
  if (link?.directed) {
    return {
      sources: source ? [source] : [],
      targets: target ? [target] : [],
    };
  }

  return {
    sources: [source, target].filter(Boolean),
    targets: [source, target].filter(Boolean),
  };
}

export function hasLinkWeight(link) {
  return Number.isFinite(link?.weight);
}

export function getLinkWeight(link) {
  return hasLinkWeight(link) ? Math.abs(link.weight) : undefined;
}

export function formatWeight(value) {
  if (value === undefined) return "Unweighted";
  if (!Number.isFinite(value)) return "n/a";
  if (Math.abs(value) >= 1) return value.toFixed(2);
  return value.toPrecision(2);
}

export function cloneLink(link) {
  return {
    ...link,
  };
}

export function getEndpointId(endpoint) {
  if (endpoint == null) return endpoint;
  if (typeof endpoint === "object") {
    if (endpoint.id != null) return endpoint.id;
    if (endpoint.data?.id != null) return endpoint.data.id;
  }
  return endpoint;
}

export function getEndpointIdText(endpoint) {
  const endpointId = getEndpointId(endpoint);
  return endpointId == null ? "" : String(endpointId).trim();
}

export function getLinkIdText(link, index, sourceId = getEndpointIdText(link?.source), targetId = getEndpointIdText(link?.target)) {
  return `${sourceId || "unknown"}::${targetId || "unknown"}::${index}`;
}

export function getUndirectedLinkKey(source, target, separator = "---") {
  const sourceId = String(source ?? "").trim();
  const targetId = String(target ?? "").trim();
  if (!sourceId || !targetId || sourceId === targetId) return null;
  return sourceId < targetId ? `${sourceId}${separator}${targetId}` : `${targetId}${separator}${sourceId}`;
}

