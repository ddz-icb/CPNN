function getSortedAttribKeys(items) {
  const attribSet = new Set();

  (items ?? []).forEach((item) => {
    const attribs = Array.isArray(item?.attribs) ? item.attribs : item?.attrib !== undefined && item?.attrib !== null ? [item.attrib] : [];
    attribs.forEach((attrib) => {
      const key = String(attrib ?? "").trim();
      if (!key) return;
      attribSet.add(key);
    });
  });

  return Array.from(attribSet).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

function normalizeColorIndex(value) {
  const colorIndex = Number(value);
  return Number.isInteger(colorIndex) && colorIndex >= 0 ? colorIndex : null;
}

export function getAttribsToColorIndices(items, previousAttribsToColorIndices = null) {
  const sortedAttribs = getSortedAttribKeys(items);
  const nextAttribsToColorIndices = {};
  const usedColorIndices = new Set();

  sortedAttribs.forEach((attrib) => {
    if (!previousAttribsToColorIndices || !Object.hasOwn(previousAttribsToColorIndices, attrib)) return;

    const colorIndex = normalizeColorIndex(previousAttribsToColorIndices[attrib]);
    if (colorIndex === null || usedColorIndices.has(colorIndex)) return;

    nextAttribsToColorIndices[attrib] = colorIndex;
    usedColorIndices.add(colorIndex);
  });

  let nextColorIndex = 0;
  sortedAttribs.forEach((attrib) => {
    if (Object.hasOwn(nextAttribsToColorIndices, attrib)) return;

    while (usedColorIndices.has(nextColorIndex)) {
      nextColorIndex += 1;
    }

    nextAttribsToColorIndices[attrib] = nextColorIndex;
    usedColorIndices.add(nextColorIndex);
  });

  return nextAttribsToColorIndices;
}

export function getNodeAttribsToColorIndices(graphData, previousAttribsToColorIndices = null) {
  return getAttribsToColorIndices(graphData.nodes, previousAttribsToColorIndices);
}

export function getLinkAttribsToColorIndices(graphData, previousAttribsToColorIndices = null) {
  return getAttribsToColorIndices(graphData.links, previousAttribsToColorIndices);
}

