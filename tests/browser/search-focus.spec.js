import { expect, test } from "@playwright/test";
import { expectStageView, getStageView, startApp, waitForGraphRenderReady } from "./appTestUtils.js";

test.beforeEach(async ({ page }, testInfo) => {
  await startApp(page, testInfo.project.use.colorScheme);
});

test("Selecting a node search result focuses it and opens node details", async ({ page }) => {
  await waitForGraphRenderReady(page);
  const menuButton = page.getByRole("button", { name: "Open Menu sidebar" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("button", { name: /^Search/ }).click();

  const nodeId = await page.evaluate(async () => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    const { useSearchState } = await import("/src/components/adapters/state/searchState.js");
    const node = useGraphState.getState().graphState.graph.data.nodes[0];
    const query = node.id.toLowerCase();
    useSearchState.getState().submitNodeSearch(query, query);
    return node.id;
  });

  const result = page.locator('.item-table-text[role="button"]').filter({ hasText: nodeId }).first();
  await expect(result).toBeVisible();
  const previousView = await getStageView(page);
  await result.click();

  await expect(page.getByRole("dialog", { name: /Node details:/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Focused node" })).toBeVisible();
  await expect(page.locator(".item-table-details-cell")).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => {
    const { useTooltipSettings } = await import("/src/components/adapters/state/tooltipState.js");
    const settings = useTooltipSettings.getState().tooltipSettings;
    return { active: settings.isClickTooltipActive, node: settings.clickTooltipData?.node };
  })).toEqual({ active: true, node: nodeId });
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
  await waitForGraphRenderReady(page, { requireLinks: true });
  const menuButton = page.getByRole("button", { name: "Open Menu sidebar" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("button", { name: /^Search/ }).click();
  await page.evaluate(async () => {
    const { useGraphState } = await import("/src/components/adapters/state/graphState.js");
    const { useSearchState } = await import("/src/components/adapters/state/searchState.js");
    const query = useGraphState.getState().graphState.graph.data.links[0].attrib.toLowerCase();
    useSearchState.getState().submitLinkSearch(query, query);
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
