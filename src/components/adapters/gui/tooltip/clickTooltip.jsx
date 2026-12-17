import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, useId } from "react";

import log from "../../logging/logger.js";
import "../../../../styles/pdb_viewer.css";

import { useTooltipSettings } from "../../state/tooltipState.js";
import { useTheme } from "../../state/themeState.js";
import { useNodeDetails } from "../hooks/useNodeDetails.js";
import { useProteinDetails } from "../hooks/useProteinDetails.js";
import { useGraphState } from "../../state/graphState.js";
import { useColorschemeState } from "../../state/colorschemeState.js";
import { RightSidebar } from "../reusable_components/rightSidebar.jsx";
import { TooltipPopupItem, TooltipPopupLinkItem } from "../reusable_components/tooltipComponents.jsx";
import { Button } from "../reusable_components/sidebarComponents.jsx";
import { SidebarFooterActions, SidebarFooterButton } from "../reusable_components/sidebarFooterActions.jsx";
import { AttributeList } from "../reusable_components/AttributeLabel.jsx";
import { describeSector } from "../../../domain/service/canvas_drawing/sectorGeometry.js";
import { getColor } from "../../../domain/service/canvas_drawing/colorUtils.js";
import { downloadNodeIdsCsv } from "../../../domain/service/download/download.js";
import { usePixiState } from "../../state/pixiState.js";
import { useRenderState } from "../../state/canvasState.js";
import { formatWeight } from "../../../domain/service/graph_calculations/graphLinkUtils.js";
import { getAdjacentNodes } from "../../../domain/service/graph_calculations/graphTopology.js";

import { getNodeStatistics } from "../../../domain/service/graph_calculations/nodeStatistics.js";
import { NodeStatistics } from "./nodeStatistics.jsx";
import { useCommunityState } from "../../state/communityState.js";
import { CommunityDetails } from "../reusable_components/communityDetails.jsx";
import { RightPanelNavigation } from "../reusable_components/rightPanelNavigation.jsx";

export function ClickTooltip({ onSelectInsightsPanel, onCloseInsightsPanel }) {
  const { theme } = useTheme();
  const { tooltipSettings, setTooltipSettings } = useTooltipSettings();
  const { graphState } = useGraphState();
  const { colorschemeState } = useColorschemeState();
  const { pixiState } = usePixiState();
  const { renderState } = useRenderState();
  const { communityState } = useCommunityState();

  const viewerRef = useRef(null);
  const [view, setView] = useState("details");
  const isAdjacentView = view === "adjacent";
  const isCommunityView = view === "community";

  const clickData = tooltipSettings.clickTooltipData;
  const nodeId = clickData?.node;
  const nodeAttribs = clickData?.nodeAttribs ?? [];
  const isTooltipActive = tooltipSettings.isClickTooltipActive;
  const { displayName, entries: nodeEntries, hasPhosphosites } = useNodeDetails(nodeId);
  const proteinDetails = useProteinDetails(nodeId);
  const { fullName, description, pdbId, protIdNoIsoform, responsePdb, uniprotStatus, pdbStatus, isApiComplete } = proteinDetails;
  const nodeHeading = displayName || nodeId;
  const [isPdbModelReady, setIsPdbModelReady] = useState(false);
  const hasPdbModel = Boolean(responsePdb?.data);
  const isTooltipApiReady = Boolean(!nodeId || (uniprotStatus !== "idle" && isApiComplete && (!hasPdbModel || isPdbModelReady)));

  useEffect(() => {
    if (nodeId) setView("details");
  }, [nodeId]);

  useEffect(() => {
    if (!isTooltipActive) return;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setTooltipSettings("isClickTooltipActive", false);
      onCloseInsightsPanel?.();
    };
    document.addEventListener("keydown", onKeyDown, { capture: true });
    return () => document.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [isTooltipActive, onCloseInsightsPanel, setTooltipSettings]);

  usePdbViewer(viewerRef, responsePdb, theme.name, isTooltipActive, setIsPdbModelReady, nodeId);

  const nodeColors = colorschemeState.nodeColorscheme?.data ?? [];
  const nodeAttribsToColorIndices = colorschemeState.nodeAttribsToColorIndices ?? [];

  const adjacentNodes = useMemo(() => getAdjacentNodes(graphState.graph?.data, nodeId), [graphState.graph, nodeId]);

  const statistics = useMemo(
    () => (view === "statistics" ? getNodeStatistics(graphState.graph?.data, nodeId) : null),
    [graphState.graph, nodeId, view],
  );
  const communityId = communityState.idToCommunity?.[nodeId];
  const community = communityState.communities.find(({ id }) => id?.toString() === communityId?.toString());
  const heading = isCommunityView && community ? community.label : nodeHeading;

  const adjacentNodeList = useMemo(() => adjacentNodes.map(({ node }) => node), [adjacentNodes]);

  const getNodeScreenPosition = useCallback(
    (node) => {
      if (!node) return null;
      const circle = pixiState.nodeMap?.[node.id]?.circle;
      if (!circle) return null;
      const canvasEl = renderState.app?.renderer?.canvas ?? renderState.app?.renderer?.view ?? renderState.app?.canvas;
      if (!canvasEl) return null;
      try {
        const rect = canvasEl.getBoundingClientRect();
        const wt = circle.worldTransform;
        return { x: rect.left + wt.tx, y: rect.top + wt.ty };
      } catch {
        return null;
      }
    },
    [pixiState.nodeMap, renderState.app],
  );

  const handleExportAdjacent = useCallback(() => {
    if (!adjacentNodeList.length) return;
    const baseName = nodeId ? `${nodeId}_adjacent` : "adjacent_nodes";
    downloadNodeIdsCsv(adjacentNodeList, baseName);
  }, [adjacentNodeList, nodeId]);

  const navigateToNode = useCallback(
    (node) => {
      if (!node) return;
      const pos = getNodeScreenPosition(node);
      setView("details");
      setTooltipSettings("clickTooltipData", {
        node: node.id,
        nodeAttribs: node.attribs ?? [],
        x: pos?.x ?? clickData?.x ?? 0,
        y: pos?.y ?? clickData?.y ?? 0,
      });
    },
    [clickData, getNodeScreenPosition, setTooltipSettings],
  );

  const footerContent = useMemo(() => {
    if (view !== "details") {
      return (
        <>
          <div className="tooltip-popup-footer-links" />
          <SidebarFooterActions>
            <SidebarFooterButton text="Back to node" data-tooltip-view="details" onClick={() => setView("details")} />
            {isAdjacentView && (
              <SidebarFooterButton text="Export" onClick={handleExportAdjacent} disabled={!adjacentNodeList.length} />
            )}
            {view === "statistics" && community && <SidebarFooterButton text="community" onClick={() => setView("community")} />}
            {isCommunityView && (
              <SidebarFooterButton text="Node statistics" data-tooltip-view="statistics" onClick={() => setView("statistics")} />
            )}
            <SidebarFooterButton
              text={isAdjacentView ? "Node statistics" : "Neighbors"}
              data-tooltip-view={isAdjacentView ? "statistics" : "adjacent"}
              onClick={() => setView(isAdjacentView ? "statistics" : "adjacent")}
            />
          </SidebarFooterActions>
        </>
      );
    }

    return (
      <>
        <div className="tooltip-popup-footer-links">
          {protIdNoIsoform && <TooltipPopupLinkItem text={"UniProt"} link={`https://www.uniprot.org/uniprotkb/${protIdNoIsoform}/`} />}
          {pdbId && <TooltipPopupLinkItem text="RCSB PDB" link={`https://www.rcsb.org/structure/${pdbId}/`} />}
        </div>
        <SidebarFooterActions>
          <SidebarFooterButton text="Node statistics" data-tooltip-view="statistics" onClick={() => setView("statistics")} />
          <SidebarFooterButton text="Neighbors" data-tooltip-view="adjacent" onClick={() => setView("adjacent")} />
        </SidebarFooterActions>
      </>
    );
  }, [adjacentNodeList.length, community, handleExportAdjacent, isAdjacentView, isCommunityView, view, protIdNoIsoform, pdbId]);

  const showDetails = view === "details";
  const handleRightPanelSelect = useCallback(
    (nextView) => {
      if (nextView === "node") return;
      setTooltipSettings("isClickTooltipActive", false);
      onSelectInsightsPanel?.(nextView);
    },
    [onSelectInsightsPanel, setTooltipSettings],
  );
  const panelNavigation = onSelectInsightsPanel ? (
    <RightPanelNavigation activeView="node" nodeAvailable={Boolean(nodeId)} onSelect={handleRightPanelSelect} />
  ) : null;

  return (
    <RightSidebar
      className="node-details-side-panel"
      heading={heading}
      close={() => {
        setTooltipSettings("isClickTooltipActive", false);
        onCloseInsightsPanel?.();
      }}
      contentKey={nodeId}
      footer={footerContent}
      navigation={panelNavigation}
      dataAttributes={{
        "data-tooltip-api-ready": isTooltipApiReady ? "true" : "false",
        "data-tooltip-uniprot-status": uniprotStatus,
        "data-tooltip-pdb-status": pdbStatus,
        "data-tooltip-pdb-model-ready": hasPdbModel ? (isPdbModelReady ? "true" : "false") : "not-applicable",
      }}
    >
      <div hidden={!showDetails}>
        <NodeDetails
          nodeId={nodeId}
          nodeEntries={nodeEntries}
          hasPhosphosites={hasPhosphosites}
          fullName={fullName}
          nodeAttribs={nodeAttribs}
          description={description}
          pdbId={pdbId}
          pdbStatus={pdbStatus}
          responsePdb={responsePdb}
          viewerRef={viewerRef}
        />
      </div>
      {view === "statistics" && <NodeStatistics statistics={statistics} community={community} />}
      {isCommunityView && <CommunityDetails community={community} showHeading={false} />}
      {isAdjacentView && (
        <AdjacentNodesList
          adjacentNodes={adjacentNodes}
          nodeAttribsToColorIndices={nodeAttribsToColorIndices}
          nodeColors={nodeColors}
          borderColor={theme.circleBorderColor}
          onViewNode={(node) => navigateToNode(node)}
        />
      )}
    </RightSidebar>
  );
}

function NodeDetails({ nodeId, nodeEntries, hasPhosphosites, fullName, nodeAttribs, description, pdbId, pdbStatus, responsePdb, viewerRef }) {
  const entryContent =
    Array.isArray(nodeEntries) && nodeEntries.length > 0
      ? nodeEntries.map(({ id, name, phosphosites }, index) => (
          <div key={`${id}-${name}-${index}`}>
            {id}
            {name ? ` (${name})` : ""}
            {phosphosites?.length ? ` - ${phosphosites.join(", ")}` : ""}
          </div>
        ))
      : "—";
  const hasPdbModel = Boolean(responsePdb?.data);
  const pdbStatusText = pdbStatus === "loading" ? "Loading 3D structure…" : !hasPdbModel ? "3D preview unavailable" : null;

  return (
    <>
      <TooltipPopupItem heading={"Node ID"} value={nodeId} />
      <TooltipPopupItem heading={`Node Entries${hasPhosphosites ? " and Phosphosites" : ""}`} value={entryContent} />
      {fullName && <TooltipPopupItem heading={"Full Name"} value={fullName} />}
      <TooltipPopupItem heading={"Annotations"} value={nodeAttribs.length ? <AttributeList values={nodeAttribs} /> : null} />
      {description && <ExpandableDescription description={description} />}
      <section className="pdb-structure-section" aria-labelledby="pdb-structure-heading" hidden={!pdbId}>
        <div className="pdb-structure-heading">
          <h3 id="pdb-structure-heading">3D structure</h3>
          <a
            href={`https://www.rcsb.org/structure/${pdbId}/`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open PDB ${pdbId} on RCSB PDB`}
          >
            PDB {pdbId}
          </a>
        </div>
        <div className="pdb-viewer-frame" aria-busy={pdbStatus === "loading"}>
          <div
            className={`pdb-viewer${hasPdbModel ? "" : " pdb-viewer--pending"}`}
            ref={viewerRef}
            role="img"
            aria-label={pdbId ? `3D molecular structure visualization for PDB ${pdbId}` : "3D molecular structure visualization"}
          />
          {pdbStatusText && <div className="pdb-viewer-status" role="status">{pdbStatusText}</div>}
        </div>
        {hasPdbModel && <p className="pdb-viewer-hint">Drag to rotate · Scroll to zoom</p>}
      </section>
    </>
  );
}

function ExpandableDescription({ description }) {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const contentRef = useRef(null);
  const contentId = useId();

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content || expanded) return;

    const update = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(content).lineHeight);
      setCanExpand(content.scrollHeight > lineHeight * 5 + 1);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(content);
    return () => observer.disconnect();
  }, [description, expanded]);

  return (
    <div className="tooltip-popup-item node-description">
      <div className="node-description-header">
        <span className="tooltip-popup-item-label">Description</span>
        {canExpand && (
          <button
            type="button"
            className="node-description-toggle"
            aria-controls={contentId}
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
      <div
        id={contentId}
        ref={contentRef}
        className={`tooltip-popup-item-value node-description-text${expanded ? " node-description-text--expanded" : ""}`}
      >
        {description}
      </div>
    </div>
  );
}

function usePdbViewer(viewerRef, responsePdb, themeName, isTooltipActive, onModelReadyChange, viewerKey) {
  const [viewer, setViewer] = useState(null);

  const getViewerBackground = useCallback(() => {
    const viewerFrame = viewerRef.current?.closest(".pdb-viewer-frame") ?? viewerRef.current;
    if (!viewerFrame) return null;
    const { backgroundColor } = getComputedStyle(viewerFrame);
    const match = backgroundColor?.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!match) return backgroundColor || null;

    const [, r, g, b] = match;
    const toHex = (value) => Number(value).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }, [viewerRef]);

  useEffect(() => {
    if (!viewer) return;
    try {
      viewer.clear();
    } catch (error) {
      log.error(error);
    }
    setViewer(null);
  }, [viewerKey]);

  useEffect(() => {
    if (!viewerRef.current || viewer || !isTooltipActive || !responsePdb?.data) return;
    let cancelled = false;
    import("3dmol/build/3Dmol.es6.js")
      .then(({ createViewer }) => {
        if (cancelled || !viewerRef.current) return;
        const backgroundColor = getViewerBackground() ?? (themeName === "light" ? "#eef2ff" : "#101849");
        const config = { backgroundColor, preserveDrawingBuffer: true };
        setViewer(createViewer(viewerRef.current, config));
      })
      .catch((error) => {
        if (!cancelled) log.error(error);
      });
    return () => { cancelled = true; };
  }, [getViewerBackground, isTooltipActive, responsePdb, themeName, viewer]);

  useEffect(() => {
    if (!viewer) return;
    const backgroundColor = getViewerBackground() ?? (themeName === "light" ? "#eef2ff" : "#101849");
    viewer.setBackgroundColor(backgroundColor);
    viewer.render();
  }, [getViewerBackground, themeName, viewer]);

  useEffect(() => {
    if (!viewer || !viewerRef.current || typeof ResizeObserver === "undefined") return;
    const resizeViewer = () => {
      viewer.resize?.();
      viewer.render();
    };
    const resizeObserver = new ResizeObserver(resizeViewer);
    resizeObserver.observe(viewerRef.current);
    resizeViewer();
    return () => resizeObserver.disconnect();
  }, [viewer, viewerRef]);

  useEffect(() => {
    if (!viewer) return;

    if (!isTooltipActive || !responsePdb?.data) {
      onModelReadyChange?.(false);
      viewer.clear();
      viewer.render();
      return;
    }

    let frameId = null;
    onModelReadyChange?.(false);

    try {
      viewer.clear();
      viewer.addModel(responsePdb.data, "pdb");
      viewer.setStyle({}, { cartoon: { color: "spectrum" } });
      viewer.zoomTo();
      viewer.resize?.();
      viewer.render();
      frameId = window.requestAnimationFrame(() => onModelReadyChange?.(true));
    } catch (error) {
      log.error(error);
      onModelReadyChange?.(false);
    }

    return () => {
      if (frameId != null) window.cancelAnimationFrame(frameId);
    };
  }, [viewer, responsePdb, isTooltipActive, onModelReadyChange]);
}

function AdjacentNodesList({ adjacentNodes, nodeAttribsToColorIndices, nodeColors, borderColor, onViewNode }) {
  if (!adjacentNodes.length) {
    return <div className="tooltip-adjacent-empty">No adjacent nodes available.</div>;
  }

  return (
    <div className="tooltip-adjacent-list">
      {adjacentNodes.map(({ node, connections }) => (
        <div className="tooltip-adjacent-card" key={node.id}>
          <div className="tooltip-adjacent-card-header">
            <NodePreview node={node} nodeAttribsToColorIndices={nodeAttribsToColorIndices} nodeColors={nodeColors} borderColor={borderColor} />
            <div className="tooltip-adjacent-card-meta">
              <div className="tooltip-adjacent-node-id-row">
                <div className="tooltip-adjacent-node-id">{node.id}</div>
                {onViewNode && <Button className="tooltip-popup-action" text="View node" onClick={() => onViewNode(node)} />}
              </div>
              <div className="tooltip-adjacent-node-attribs">
                <AttributeList values={node.attribs} />
              </div>
            </div>
          </div>
          <div className="tooltip-adjacent-connection-list">
            {connections.map((connection, index) => (
              <div
                className="tooltip-adjacent-connection"
                key={`${node.id}-${formatConnectionAttribs(connection.attribs)}-${connection.direction}-${index}`}
              >
                <ConnectionDirectionBadge direction={connection.direction} />
                <span className="tooltip-adjacent-connection-attribs">{formatConnectionAttribs(connection.attribs)}</span>
                <span className="tooltip-adjacent-connection-weight">weight: {formatWeight(connection.weight)}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function formatConnectionAttribs(attribs) {
  return Array.isArray(attribs) && attribs.length > 0 ? attribs.join(", ") : "No attributes";
}

function ConnectionDirectionBadge({ direction }) {
  const directionConfig = {
    outgoing: { label: "out", symbol: "->", title: "Directed link from selected node to this neighbor" },
    incoming: { label: "in", symbol: "<-", title: "Directed link from this neighbor to selected node" },
    undirected: { label: "both", symbol: "<->", title: "Undirected link" },
  };
  const config = directionConfig[direction] ?? directionConfig.undirected;

  return (
    <span className={`tooltip-adjacent-direction tooltip-adjacent-direction--${direction ?? "undirected"}`} aria-label={config.title}>
      <span className="tooltip-adjacent-direction-symbol" aria-hidden="true">
        {config.symbol}
      </span>
      <span className="tooltip-adjacent-direction-label">{config.label}</span>
    </span>
  );
}

function NodePreview({ node, nodeAttribsToColorIndices, nodeColors, borderColor, size = 24 }) {
  if (!node) return null;
  const attribs = Array.isArray(node.attribs) && node.attribs.length > 0 ? node.attribs : [null];
  const radius = size / 2 - 2;
  const center = size / 2;
  const baseColor = getColor(nodeAttribsToColorIndices?.[attribs[0]], nodeColors);

  const wedges = attribs.slice(1).map((attrib, index) => {
    const segmentIndex = index + 1;
    const total = attribs.length;
    const startAngle = (segmentIndex * 2 * Math.PI) / total;
    const endAngle = ((segmentIndex + 1) * 2 * Math.PI) / total;
    return {
      color: getColor(nodeAttribsToColorIndices?.[attrib], nodeColors),
      path: describeSector(center, center, radius - 1, startAngle, endAngle),
      key: `${attrib}-${index}`,
    };
  });

  return (
    <svg className="tooltip-node-preview" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Preview of ${node.id}`}>
      <circle cx={center} cy={center} r={radius} fill={baseColor} stroke={borderColor} strokeWidth="2" />
      {wedges.map((wedge) => (
        <path key={wedge.key} d={wedge.path} fill={wedge.color} stroke="none" />
      ))}
    </svg>
  );
}
