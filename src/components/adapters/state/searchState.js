import { create } from "zustand";

export const nodeSearchValueInit = "";
export const nodeQueryInit = "";
export const linkSearchValueInit = "";
export const linkQueryInit = "";
export const highlightedNodeIdsInit = [];
export const highlightedLinkIdsInit = [];
export const matchingNodesInit = [];
export const matchingLinksInit = [];

export const searchStateInit = {
  nodeSearchValue: nodeSearchValueInit,
  nodeQuery: nodeQueryInit,
  linkSearchValue: linkSearchValueInit,
  linkQuery: linkQueryInit,
  highlightedNodeIds: highlightedNodeIdsInit,
  highlightedLinkIds: highlightedLinkIdsInit,
  matchingNodes: matchingNodesInit,
  matchingLinks: matchingLinksInit,
  selectedNodeId: null,
  selectedLinkId: null,
  isLinkViewFocusActive: true,
};

function updateSearchState(set, updates) {
  set((state) => ({
    searchState: { ...state.searchState, ...updates },
  }));
}

export const useSearchState = create((set) => ({
  searchState: searchStateInit,
  setSearchState: (key, value) =>
    updateSearchState(set, { [key]: value }),
  setAllSearchState: (value) =>
    set(() => ({
      searchState: { ...searchStateInit, ...(value ?? {}) },
    })),
  setNodeSearchValue: (value) => updateSearchState(set, { nodeSearchValue: value }),
  setLinkSearchValue: (value) => updateSearchState(set, { linkSearchValue: value }),
  submitNodeSearch: (value, query) =>
    updateSearchState(set, {
      nodeSearchValue: value,
      nodeQuery: query,
      matchingNodes: [],
      selectedNodeId: null,
    }),
  submitLinkSearch: (value, query) =>
    updateSearchState(set, {
      linkSearchValue: value,
      linkQuery: query,
      matchingLinks: [],
      selectedLinkId: null,
    }),
  clearNodeSearch: (highlightedLinkIds) =>
    updateSearchState(set, {
      nodeSearchValue: nodeSearchValueInit,
      nodeQuery: nodeQueryInit,
      matchingNodes: matchingNodesInit,
      selectedNodeId: null,
      highlightedNodeIds: highlightedNodeIdsInit,
      highlightedLinkIds,
    }),
  clearLinkSearch: (highlightedNodeIds) =>
    updateSearchState(set, {
      linkSearchValue: linkSearchValueInit,
      linkQuery: linkQueryInit,
      matchingLinks: matchingLinksInit,
      selectedLinkId: null,
      highlightedNodeIds,
      highlightedLinkIds: highlightedLinkIdsInit,
    }),
  selectNode: (nodeId) =>
    updateSearchState(set, {
      selectedNodeId: nodeId,
      selectedLinkId: null,
      highlightedNodeIds: [nodeId],
      highlightedLinkIds: highlightedLinkIdsInit,
    }),
  clearNodeSelection: () =>
    updateSearchState(set, {
      selectedNodeId: null,
      highlightedNodeIds: highlightedNodeIdsInit,
    }),
  setSelectedLink: (linkId) =>
    set((state) => ({
      searchState: {
        ...state.searchState,
        selectedNodeId: null,
        selectedLinkId: linkId,
        isLinkViewFocusActive: linkId ? true : state.searchState.isLinkViewFocusActive,
        highlightedNodeIds: highlightedNodeIdsInit,
        highlightedLinkIds: linkId ? [linkId] : highlightedLinkIdsInit,
      },
    })),
  setSearchHighlights: (highlightedNodeIds, highlightedLinkIds) =>
    updateSearchState(set, { highlightedNodeIds, highlightedLinkIds }),
  setSearchResults: ({ matchingNodes, matchingLinks, highlightedNodeIds, highlightedLinkIds }) =>
    updateSearchState(set, {
      matchingNodes,
      matchingLinks,
      highlightedNodeIds,
      highlightedLinkIds,
      selectedNodeId: null,
      selectedLinkId: null,
    }),
}));
