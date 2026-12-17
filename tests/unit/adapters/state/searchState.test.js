import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { searchStateInit, useSearchState } from "../../../../src/components/adapters/state/searchState.js";

afterEach(() => {
  useSearchState.getState().setAllSearchState(searchStateInit);
});

test("submitting node and link searches updates only the matching search", () => {
  const store = useSearchState.getState();
  const matchingNodes = [{ id: "old-node" }];
  const matchingLinks = [{ linkId: "old-link" }];
  store.setAllSearchState({
    ...searchStateInit,
    nodeQuery: "old node",
    linkQuery: "old link",
    matchingNodes,
    matchingLinks,
  });

  store.setNodeSearchValue("AKT1");
  store.setLinkSearchValue("source:AKT1");
  assert.equal(useSearchState.getState().searchState.nodeSearchValue, "AKT1");
  assert.equal(useSearchState.getState().searchState.linkSearchValue, "source:AKT1");

  store.submitNodeSearch("AKT1", "akt1");
  let state = useSearchState.getState().searchState;
  assert.equal(state.nodeSearchValue, "AKT1");
  assert.equal(state.nodeQuery, "akt1");
  assert.deepEqual(state.matchingNodes, []);
  assert.equal(state.linkQuery, "old link");
  assert.strictEqual(state.matchingLinks, matchingLinks);

  useSearchState.getState().submitLinkSearch("source:AKT1", "source:akt1");
  state = useSearchState.getState().searchState;
  assert.equal(state.linkSearchValue, "source:AKT1");
  assert.equal(state.linkQuery, "source:akt1");
  assert.deepEqual(state.matchingLinks, []);
  assert.equal(state.nodeQuery, "akt1");
  assert.deepEqual(state.matchingNodes, []);
});

test("clearing one search retains the other search results and restores their highlights", () => {
  const matchingLinks = [{ linkId: "link-1" }];
  const matchingNodes = [{ id: "node-1" }];
  useSearchState.getState().setAllSearchState({
    ...searchStateInit,
    nodeSearchValue: "node",
    nodeQuery: "node",
    linkSearchValue: "link",
    linkQuery: "link",
    matchingNodes,
    matchingLinks,
    selectedNodeId: "node-1",
    selectedLinkId: "link-1",
  });

  useSearchState.getState().clearNodeSearch(["link-1"]);
  let state = useSearchState.getState().searchState;
  assert.equal(state.nodeSearchValue, "");
  assert.equal(state.nodeQuery, "");
  assert.deepEqual(state.matchingNodes, []);
  assert.equal(state.selectedNodeId, null);
  assert.deepEqual(state.highlightedNodeIds, []);
  assert.deepEqual(state.highlightedLinkIds, ["link-1"]);
  assert.equal(state.linkQuery, "link");
  assert.strictEqual(state.matchingLinks, matchingLinks);

  useSearchState.getState().clearLinkSearch(["node-1"]);
  state = useSearchState.getState().searchState;
  assert.equal(state.linkSearchValue, "");
  assert.equal(state.linkQuery, "");
  assert.deepEqual(state.matchingLinks, []);
  assert.equal(state.selectedLinkId, null);
  assert.deepEqual(state.highlightedNodeIds, ["node-1"]);
  assert.deepEqual(state.highlightedLinkIds, []);
  assert.equal(state.nodeQuery, "");
  assert.strictEqual(state.matchingNodes, matchingNodes);
});

test("node and link selection keep the selected result and highlights in sync", () => {
  useSearchState.getState().setAllSearchState({
    ...searchStateInit,
    selectedLinkId: "link-1",
    highlightedLinkIds: ["link-1"],
  });

  useSearchState.getState().selectNode("node-1");
  let state = useSearchState.getState().searchState;
  assert.equal(state.selectedNodeId, "node-1");
  assert.equal(state.selectedLinkId, null);
  assert.deepEqual(state.highlightedNodeIds, ["node-1"]);
  assert.deepEqual(state.highlightedLinkIds, []);
  useSearchState.getState().clearNodeSelection();
  state = useSearchState.getState().searchState;
  assert.equal(state.selectedNodeId, null);
  assert.deepEqual(state.highlightedNodeIds, []);

  useSearchState.getState().setSearchState("isLinkViewFocusActive", false);
  useSearchState.getState().setSelectedLink("link-2");
  state = useSearchState.getState().searchState;
  assert.equal(state.selectedNodeId, null);
  assert.equal(state.selectedLinkId, "link-2");
  assert.deepEqual(state.highlightedNodeIds, []);
  assert.deepEqual(state.highlightedLinkIds, ["link-2"]);
  assert.equal(state.isLinkViewFocusActive, true);

  useSearchState.getState().setSelectedLink(null);
  state = useSearchState.getState().searchState;
  assert.equal(state.selectedLinkId, null);
  assert.deepEqual(state.highlightedLinkIds, []);
  assert.equal(state.isLinkViewFocusActive, true);
  useSearchState.getState().setSearchState("isLinkViewFocusActive", false);
  useSearchState.getState().setSelectedLink(null);
  assert.equal(useSearchState.getState().searchState.isLinkViewFocusActive, false);
});

test("search results replace matches and highlights and clear stale selections", () => {
  const matchingNodes = [{ id: "node-2" }];
  const matchingLinks = [{ linkId: "link-2" }];
  useSearchState.getState().setAllSearchState({
    ...searchStateInit,
    nodeSearchValue: "node",
    nodeQuery: "node",
    selectedNodeId: "old-node",
    selectedLinkId: "old-link",
  });

  useSearchState.getState().setSearchResults({
    matchingNodes,
    matchingLinks,
    highlightedNodeIds: ["node-2"],
    highlightedLinkIds: ["link-2"],
  });

  const state = useSearchState.getState().searchState;
  assert.strictEqual(state.matchingNodes, matchingNodes);
  assert.strictEqual(state.matchingLinks, matchingLinks);
  assert.deepEqual(state.highlightedNodeIds, ["node-2"]);
  assert.deepEqual(state.highlightedLinkIds, ["link-2"]);
  assert.equal(state.selectedNodeId, null);
  assert.equal(state.selectedLinkId, null);
  assert.equal(state.nodeQuery, "node");
});

test("highlight toggles preserve current matches and selections", () => {
  const matchingNodes = [{ id: "node-1" }];
  useSearchState.getState().setAllSearchState({
    ...searchStateInit,
    matchingNodes,
    selectedNodeId: "node-1",
  });

  useSearchState.getState().setSearchHighlights(["node-1", "node-2"], ["link-1"]);

  const state = useSearchState.getState().searchState;
  assert.deepEqual(state.highlightedNodeIds, ["node-1", "node-2"]);
  assert.deepEqual(state.highlightedLinkIds, ["link-1"]);
  assert.strictEqual(state.matchingNodes, matchingNodes);
  assert.equal(state.selectedNodeId, "node-1");
});
