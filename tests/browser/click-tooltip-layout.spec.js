import { test, expect } from "@playwright/test";
import { expectLayoutFits } from "./layout-checks.js";

// Use the real app and graph. Set the click position explicitly so layout tests
// don't depend on where the moving canvas happens to draw a node.
async function openTooltip(page, position, nodeId) {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { usePixiState } = await import("/src/components/adapters/state/pixiState.js");
        return Object.keys(usePixiState.getState().pixiState.nodeMap ?? {}).length;
      }),
    )
    .toBeGreaterThan(0);
  // The initial node map is replaced once the startup filters finish.
  await page.waitForTimeout(500);
  await page.evaluate(async ({ position, nodeId }) => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    const { usePixiState } = await import("/src/components/adapters/state/pixiState.js");
    const { useTooltipSettings } = await import("/src/components/adapters/state/tooltipState.js");
    const currentNodeIds = new Set(useGraphState.getState().graphState.graph.data.nodes.map((node) => node.id));
    const node = Object.values(usePixiState.getState().pixiState.nodeMap)
      .find((entry) => currentNodeIds.has(entry.node.id) && (!nodeId || entry.node.id === nodeId)).node;
    const { setTooltipSettings } = useTooltipSettings.getState();
    setTooltipSettings("clickTooltipData", {
      node: node.id,
      nodeAttribs: [...(node.attribs ?? []), "Long annotation ".repeat(30)],
      ...position,
    });
    setTooltipSettings("isClickTooltipActive", true);
  }, { position, nodeId });
  return page.getByRole("dialog", { name: /Node details:/ });
}

async function expectTooltipFits(tooltip) {
  await expectLayoutFits(tooltip);
  const body = tooltip.locator(".tooltip-popup-body");
  await body.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expectLayoutFits(tooltip);
  // The footer and close button must stay visible, even with a scrolling body.
  await expect(tooltip.getByRole("button", { name: "Collapse sidebar" })).toBeInViewport({ ratio: 1 });
  for (const button of await tooltip.locator(".tooltip-popup-footer button").all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
}

async function getStageView(page) {
  return page.evaluate(async () => {
    const { useRenderState } = await import("/src/components/adapters/state/canvasState.js");
    const { useContainer } = await import("/src/components/adapters/state/containerState.js");
    const stage = useRenderState.getState().renderState.app?.stage;
    const { width, height } = useContainer.getState().container;
    return stage ? { x: stage.x, y: stage.y, scale: stage.scale.x, width, height } : null;
  });
}

async function expectStageView(page, expected) {
  await expect.poll(async () => {
    const current = await getStageView(page);
    return current && Math.max(
      Math.abs((current.width / 2 - current.x) / current.scale - (expected.width / 2 - expected.x) / expected.scale),
      Math.abs((current.height / 2 - current.y) / current.scale - (expected.height / 2 - expected.y) / expected.scale),
      Math.abs(current.scale - expected.scale),
    );
  }).toBeLessThan(0.01);
}

test.beforeEach(async ({ page }, testInfo) => {
  // Layout checks must not depend on external protein services.
  await page.route("https://rest.uniprot.org/**", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await expect(page.locator(".app-shell")).toBeVisible();
  await page.evaluate(async (dark) => {
    const { useTheme, darkTheme, lightTheme } = await import("/src/components/adapters/state/themeState.js");
    useTheme.getState().setTheme(dark ? darkTheme : lightTheme);
  }, testInfo.project.use.colorScheme === "dark");
});

test("Node info shows the RCSB reference when UniProt supplies a PDB ID", async ({ page }) => {
  await page.route("https://rest.uniprot.org/**", (route) => route.fulfill({
    json: { comments: [], uniProtKBCrossReferences: [{ database: "PDB", id: "1ABC" }] },
  }));
  await page.route("https://files.rcsb.org/download/**", (route) => route.fulfill({ status: 404, body: "" }));

  const tooltip = await openTooltip(page, { x: 100, y: 100 });
  const references = tooltip.locator(".tooltip-popup-footer-links");
  await expect(references.getByRole("link", { name: "UniProt" })).toBeVisible();
  await expect(references.getByRole("link", { name: "RCSB PDB" })).toHaveAttribute(
    "href",
    "https://www.rcsb.org/structure/1ABC/",
  );
  await expect(tooltip.locator(".pdb-viewer-status")).toHaveText("3D preview unavailable");
});

test("Node description keeps full text while its preview leaves room for the 3D viewer", async ({ page }) => {
  const description = `${"Protein function and interaction details. ".repeat(35)}Final sentence.`;
  await page.route("https://rest.uniprot.org/**", (route) => route.fulfill({
    json: {
      comments: [{ commentType: "FUNCTION", texts: [{ value: description }] }],
      uniProtKBCrossReferences: [{ database: "PDB", id: "1ABC" }],
    },
  }));
  await page.route("https://files.rcsb.org/download/**", (route) => route.fulfill({ status: 404, body: "" }));

  const tooltip = await openTooltip(page, { x: 100, y: 100 });
  const details = tooltip.locator(".node-description-text");
  const toggle = tooltip.locator(".node-description-toggle");
  await expect(details).toHaveText(description);
  await expect(toggle).toHaveText("Show more");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(await toggle.evaluate((element) => getComputedStyle(element).color)).toBe(
    await tooltip.locator(".tooltip-popup-item-label").first().evaluate((element) => getComputedStyle(element).color),
  );
  expect(await details.evaluate((element) => element.clientHeight)).toBeLessThan(await details.evaluate((element) => element.scrollHeight));
  const previewLines = await details.evaluate((element) => element.clientHeight / Number.parseFloat(getComputedStyle(element).lineHeight));
  expect(previewLines).toBeCloseTo(5, 1);

  await toggle.click();
  await expect(toggle).toHaveText("Show less");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(await details.evaluate((element) => element.clientHeight)).toBeGreaterThanOrEqual(await details.evaluate((element) => element.scrollHeight) - 1);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();

  await tooltip.evaluate((element) => element.classList.add("tooltip-popup--videography-capture"));
  await expect(toggle).toBeHidden();
  expect(await details.evaluate((element) => element.clientHeight)).toBeLessThan(await details.evaluate((element) => element.scrollHeight));
  const frame = await tooltip.locator(".pdb-viewer-frame").boundingBox();
  const body = await tooltip.locator(".tooltip-popup-body").boundingBox();
  expect(frame.y + frame.height).toBeLessThanOrEqual(body.y + body.height + 1);
});

for (const corner of ["top-left", "top-right", "bottom-left", "bottom-right"]) {
  test(`Click tooltip: fits at ${corner} in every view`, async ({ page }) => {
    const { width, height } = page.viewportSize();
    const position = { x: corner.endsWith("right") ? width - 20 : 20, y: corner.startsWith("bottom") ? height - 20 : 20 };
    const tooltip = await openTooltip(page, position);
    await expectTooltipFits(tooltip);
    // Node details are docked to the right instead of following the click.
    const box = await tooltip.boundingBox();
    expect(Math.abs(box.x + box.width - width)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.height - height)).toBeLessThanOrEqual(1);

    const views = await tooltip.locator("[data-tooltip-view]").evaluateAll((buttons) => buttons.map((button) => button.dataset.tooltipView));
    expect(views.length).toBeGreaterThan(0);
    for (const view of views) {
      await tooltip.locator(`[data-tooltip-view="${view}"]`).click();
      await expectTooltipFits(tooltip);
      await tooltip.locator('[data-tooltip-view="details"]').click();
      await expectTooltipFits(tooltip);
    }
    await tooltip.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(tooltip).toHaveCount(0);
  });
}

test("Click tooltip: remains on screen when the window shrinks", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const tooltip = await openTooltip(page, { x: 1200, y: 700 });
  await expectTooltipFits(tooltip);
  await page.setViewportSize({ width: 360, height: 600 });
  await expectTooltipFits(tooltip);
});

test("Right rail switches cleanly between mapping, graph statistics, and node details", async ({ page }) => {
  const { width, height } = page.viewportSize();

  await page.getByRole("button", { name: "Open insights sidebar" }).click();
  const mapping = page.getByRole("region", { name: "Color mapping" });
  await expectLayoutFits(mapping);
  await expect(page.locator(".tooltip-popup")).toHaveCount(1);
  await expect(mapping.getByRole("button", { name: "Node info", exact: true })).toBeDisabled();
  await mapping.evaluate((element) => { element.dataset.railInstance = "shared"; });

  await mapping.getByRole("button", { name: "Statistics", exact: true }).click();
  const statistics = page.getByRole("region", { name: "Graph statistics" });
  await expect(mapping).toHaveCount(0);
  await expectLayoutFits(statistics);
  await expect(statistics).toHaveAttribute("data-rail-instance", "shared");
  await statistics.getByRole("button", { name: "Statistics", exact: true }).click();
  await expect(statistics).toBeVisible();

  const statisticsBox = await statistics.boundingBox();
  expect(Math.abs(statisticsBox.x + statisticsBox.width - width)).toBeLessThanOrEqual(1);
  expect(Math.abs(statisticsBox.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(statisticsBox.height - height)).toBeLessThanOrEqual(1);

  const nodeDetails = await openTooltip(page, { x: 100, y: 100 });
  await expect(statistics).toHaveCount(0);
  await expectTooltipFits(nodeDetails);
  await expect(page.locator(".tooltip-popup")).toHaveCount(1);

  await nodeDetails.getByRole("button", { name: "Mapping", exact: true }).click();
  await expect(nodeDetails).toHaveCount(0);
  await expectLayoutFits(mapping);
  await expect(page.locator(".tooltip-popup")).toHaveCount(1);

  await mapping.getByRole("button", { name: "Node info", exact: true }).click();
  await expect(mapping).toHaveCount(0);
  await expectTooltipFits(nodeDetails);
  await expect(nodeDetails.getByRole("button", { name: "Node info", exact: true })).toHaveAttribute("aria-current", "page");

  await nodeDetails.getByRole("button", { name: "Statistics", exact: true }).click();
  await expectLayoutFits(statistics);
  await page.getByRole("region", { name: "Focused node" }).getByRole("button", { name: "Clear", exact: true }).click();
  await expect(nodeDetails).toHaveCount(0);
  await expectLayoutFits(statistics);
  await expect(statistics.getByRole("button", { name: "Node info", exact: true })).toBeDisabled();
});

test("Community rows open ordered details in the shared right rail", async ({ page }) => {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { useCommunityState } = await import("/src/components/adapters/state/communityState.js");
        return useCommunityState.getState().communityState.communities.length;
      }),
    )
    .toBeGreaterThan(0);

  const menuButton = page.getByRole("button", { name: "Open Menu sidebar" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("button", { name: /^Communities/ }).click();

  const communityRow = page.locator('.item-table-text[role="button"]').filter({ hasText: "Community" }).first();
  await expect(communityRow).toBeVisible();
  await communityRow.click();
  await expect.poll(() => page.evaluate(async () => {
    const { useCommunityState } = await import("/src/components/adapters/state/communityState.js");
    return useCommunityState.getState().communityState.selectedCommunityId;
  })).not.toBeNull();
  const selectedCommunityId = await page.evaluate(async () => {
    const { useCommunityState } = await import("/src/components/adapters/state/communityState.js");
    return useCommunityState.getState().communityState.selectedCommunityId;
  });

  const panel = page.getByRole("region", { name: /Community \d+ details/ });
  await expectLayoutFits(panel);
  await expect(page.locator(".tooltip-popup")).toHaveCount(1);
  await expect(page.locator(".item-table-details-cell")).toHaveCount(0);
  await expect(panel.locator(".community-details-summary")).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Top node attributes" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Top link attributes" })).toBeVisible();

  await panel.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(panel).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { useCommunityState } = await import("/src/components/adapters/state/communityState.js");
        return useCommunityState.getState().communityState.selectedCommunityId;
      }),
    )
    .toBe(selectedCommunityId);
  await expect.poll(() => page.evaluate(async () => {
    const { useCommunityState } = await import("/src/components/adapters/state/communityState.js");
    return useCommunityState.getState().communityState.isCommunityDetailsOpen;
  })).toBe(false);
});

test("Node statistics opens details for the node's community", async ({ page }) => {
  const getCommunityNode = () => page.evaluate(async () => {
    const [{ useGraphState }, { useCommunityState }] = await Promise.all([
      import("/src/components/adapters/state/graphState.js"),
      import("/src/components/adapters/state/communityState.js"),
    ]);
    const graph = useGraphState.getState().graphState.graph;
    const communityState = useCommunityState.getState().communityState;
    const node = graph.data.nodes.find(({ id }) => communityState.idToCommunity?.[id]);
    return node ? { nodeId: node.id, communityId: communityState.idToCommunity[node.id] } : null;
  });
  await expect.poll(getCommunityNode).not.toBeNull();
  const { nodeId } = await getCommunityNode();
  const tooltip = await openTooltip(page, { x: 100, y: 100 }, nodeId);
  await tooltip.locator('[data-tooltip-view="statistics"]').click();

  await expect(tooltip.locator(".node-statistics")).toBeVisible();
  const communityButton = tooltip.locator(".tooltip-popup-footer").getByRole("button", { name: "community" });
  await expect(communityButton).toBeVisible();
  await communityButton.click();
  await expect(tooltip.locator(".node-statistics")).toHaveCount(0);
  const communityDetails = tooltip.locator(".community-details");
  await expect(communityDetails).toBeVisible();
  await expect(communityDetails.locator(".community-details-summary")).toBeVisible();
  await expect(communityDetails.getByRole("heading", { name: "Top node attributes" })).toBeVisible();
  await expectTooltipFits(tooltip);

  await tooltip.locator(".tooltip-popup-footer").getByRole("button", { name: "Node statistics" }).click();
  await expect(communityDetails).toHaveCount(0);
  await expect(tooltip.locator(".node-statistics")).toBeVisible();
});

test("Selecting a node search result focuses it and opens node details", async ({ page }) => {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { usePixiState } = await import("/src/components/adapters/state/pixiState.js");
        return Object.keys(usePixiState.getState().pixiState.nodeMap ?? {}).length;
      }),
    )
    .toBeGreaterThan(0);
  await page.waitForTimeout(500);

  const menuButton = page.getByRole("button", { name: "Open Menu sidebar" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("button", { name: /^Search/ }).click();

  const nodeId = await page.evaluate(async () => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    const { useSearchState } = await import("/src/components/adapters/state/searchState.js");
    const node = useGraphState.getState().graphState.graph.data.nodes[0];
    const query = node.id.toLowerCase();
    const current = useSearchState.getState().searchState;
    useSearchState.getState().setAllSearchState({
      ...current,
      nodeSearchValue: query,
      nodeQuery: query,
      linkSearchValue: "",
      linkQuery: "",
    });
    return node.id;
  });

  const result = page.locator('.item-table-text[role="button"]').filter({ hasText: nodeId }).first();
  await expect(result).toBeVisible();
  const previousView = await getStageView(page);
  await result.click();

  await expect(page.getByRole("dialog", { name: /Node details:/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Focused node" })).toBeVisible();
  await expect(page.locator(".item-table-details-cell")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { useTooltipSettings } = await import("/src/components/adapters/state/tooltipState.js");
        const settings = useTooltipSettings.getState().tooltipSettings;
        return { active: settings.isClickTooltipActive, node: settings.clickTooltipData?.node };
      }),
    )
    .toEqual({ active: true, node: nodeId });
  await expect.poll(() => page.evaluate(async () => {
    const { useTooltipSettings } = await import("/src/components/adapters/state/tooltipState.js");
    return useTooltipSettings.getState().tooltipSettings.isViewFocusActive;
  })).toBe(true);
  await (page.viewportSize().width <= 520
    ? page.getByRole("region", { name: "Focused node" }).getByRole("button", { name: "Clear" }).click()
    : result.click());
  await expect(page.getByRole("region", { name: "Focused node" })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: /Node details:/ })).toHaveCount(0);
  await expectStageView(page, previousView);
});

test("Selecting a link search result focuses it and a second click restores the view", async ({ page }) => {
  await expect.poll(() => page.evaluate(async () => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    return useGraphState.getState().graphState.graph?.data?.links?.length ?? 0;
  })).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  const menuButton = page.getByRole("button", { name: "Open Menu sidebar" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("button", { name: /^Search/ }).click();
  await page.evaluate(async () => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    const { useSearchState } = await import("/src/components/adapters/state/searchState.js");
    const query = useGraphState.getState().graphState.graph.data.links[0].attrib.toLowerCase();
    const current = useSearchState.getState().searchState;
    useSearchState.getState().setAllSearchState({ ...current, linkSearchValue: query, linkQuery: query });
  });
  const result = page.locator('.item-table-text[role="button"]').first();
  await expect(result).toBeVisible();
  const previousView = await getStageView(page);
  await result.click();
  const focusBar = page.getByRole("region", { name: "Focused link" });
  await expect(focusBar).toBeVisible();
  const expectedNames = await page.evaluate(async () => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    const { useSearchState } = await import("/src/components/adapters/state/searchState.js");
    const { getNodeIdName } = await import("/src/components/domain/service/parsing/nodeIdParsing.js");
    const { getEndpointIdText } = await import("/src/components/domain/service/graph_calculations/graphLinkUtils.js");
    const { matchingLinks, selectedLinkId } = useSearchState.getState().searchState;
    const entry = matchingLinks.find(({ linkId }) => linkId === selectedLinkId);
    const nodeById = new Map(useGraphState.getState().graphState.graph.data.nodes.map((node) => [String(node.id), node]));
    const name = (id) => nodeById.get(String(id))?.name || nodeById.get(String(id))?.label || getNodeIdName(id) || id || "Unknown";
    return `${name(entry.sourceId ?? getEndpointIdText(entry.link.source))} ↔ ${name(entry.targetId ?? getEndpointIdText(entry.link.target))}`;
  });
  await expect(focusBar.locator(".node-focus-name")).toHaveText(expectedNames);
  await expect(page.getByRole("button", { name: "Focus view" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => {
    const { useSearchState } = await import("/src/components/adapters/state/searchState.js");
    return useSearchState.getState().searchState.selectedLinkId;
  })).not.toBeNull();
  await focusBar.getByRole("button", { name: "Focus: on" }).click();
  await expect(focusBar.getByRole("button", { name: "Focus: off" })).toBeVisible();
  await expectStageView(page, previousView);
  await focusBar.getByRole("button", { name: "Focus: off" }).click();
  await expect(focusBar.getByRole("button", { name: "Focus: on" })).toBeVisible();
  await result.click();
  await expect(page.getByRole("region", { name: "Focused link" })).toHaveCount(0);
  await expectStageView(page, previousView);
  await result.click();
  await focusBar.getByRole("button", { name: "Clear" }).click();
  await expect(focusBar).toHaveCount(0);
  await expectStageView(page, previousView);
});
