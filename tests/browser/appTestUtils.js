import { expect } from "@playwright/test";

export async function startApp(page, colorScheme = "light") {
  await page.route("https://rest.uniprot.org/**", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("/");
  await expect(page.locator(".app-shell")).toBeVisible();
  await page.evaluate(async (dark) => {
    const { useTheme, darkTheme, lightTheme } = await import("/src/components/adapters/state/themeState.js");
    useTheme.getState().setTheme(dark ? darkTheme : lightTheme);
  }, colorScheme === "dark");
}

export async function waitForGraphRenderReady(page, { nodeId, requireLinks = false } = {}) {
  await expect.poll(() => page.evaluate(async ({ requestedNodeId, requireLinks }) => {
    const [{ useGraphFlags }, { useGraphState }, { usePixiState }] = await Promise.all([
      import("/src/components/adapters/state/graphFlagsState.js"),
      import("/src/components/adapters/state/graphState.js"),
      import("/src/components/adapters/state/pixiState.js"),
    ]);
    const ready = useGraphFlags.getState().graphFlags.filteredAfterStart;
    const graph = useGraphState.getState().graphState.graph;
    const nodes = graph?.data?.nodes ?? [];
    const links = graph?.data?.links ?? [];
    const node = requestedNodeId
      ? nodes.find(({ id }) => id === requestedNodeId)
      : nodes[0];
    const mappedNode = node && usePixiState.getState().pixiState.nodeMap?.[node.id]?.node;

    return Boolean(ready && node && mappedNode?.id === node.id && (!requireLinks || links.length > 0));
  }, { requestedNodeId: nodeId, requireLinks }), { timeout: 15000 }).toBe(true);
}

export async function getStageView(page) {
  return page.evaluate(async () => {
    const { useRenderState } = await import("/src/components/adapters/state/canvasState.js");
    const { useContainer } = await import("/src/components/adapters/state/containerState.js");
    const stage = useRenderState.getState().renderState.app?.stage;
    const { width, height } = useContainer.getState().container;
    return stage ? { x: stage.x, y: stage.y, scale: stage.scale.x, width, height } : null;
  });
}

export async function expectStageView(page, expected) {
  await expect.poll(async () => {
    const current = await getStageView(page);
    return current && Math.max(
      Math.abs((current.width / 2 - current.x) / current.scale - (expected.width / 2 - expected.x) / expected.scale),
      Math.abs((current.height / 2 - current.y) / current.scale - (expected.height / 2 - expected.y) / expected.scale),
      Math.abs(current.scale - expected.scale),
    );
  }).toBeLessThan(0.01);
}
