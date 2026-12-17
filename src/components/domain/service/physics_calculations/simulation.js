import * as d3 from "d3";
import { forceSimulation, forceLink } from "d3-force-3d";
import { getLinkDistance } from "./physicsGraph.js";
import { getLinkWeightMagnitudeExtent } from "../graph_calculations/graphStatistics.js";
import { redraw3D } from "../canvas_drawing/render3D.js";
import { redraw } from "../canvas_drawing/render2D.js";
import { getChevronRenderEntries, getParallelLinkLayoutData } from "../canvas_drawing/linkLayout.js";
import { createFrameScheduler } from "../utils/frameScheduler.js";

export function getSimulation(linkLength, threeD, linkForce = true, graphData, planarForces = false) {
  const weightExtent = graphData ? getLinkWeightMagnitudeExtent(graphData) : null;
  const nodes = graphData?.nodes ?? [];
  const links = graphData?.links ?? [];
  if (threeD) {
    return getSimulation3D(linkLength, linkForce, weightExtent, nodes, links, planarForces);
  } else {
    return getSimulation2D(linkLength, linkForce, weightExtent, nodes, links);
  }
}

function createLinkForce(forceLinkFactory, linkLength, linkForce, weightExtent, links) {
  const link = forceLinkFactory()
    .id((d) => d.id)
    .distance((link) => getLinkDistance(linkLength, link, weightExtent))
    .links(links);

  if (linkForce === false) {
    link.strength(0);
  }

  return link;
}

function getSimulation2D(linkLength, linkForce, weightExtent, nodes, links) {
  const simulation = d3
    .forceSimulation(nodes)
    .force("link", createLinkForce(d3.forceLink, linkLength, linkForce, weightExtent, links))
    .alphaMin(0.05);

  simulation.randomSource();
  return simulation;
}

function getSimulation3D(linkLength, linkForce, weightExtent, nodes, links, planarForces) {
  const simulation = forceSimulation(nodes, 3)
    .force("link", createLinkForce(planarForces ? d3.forceLink : forceLink, linkLength, linkForce, weightExtent, links))
    .alphaMin(0.05);

  simulation.randomSource();
  return simulation;
}

export function mountSimulation(
  simulation,
  graphData,
  lines,
  linkWidth,
  linkColorscheme,
  linkAttribsToColorIndices,
  showNodeLabels,
  nodeMap,
  grid3D,
  app,
  container,
  cameraRef,
  threeD
) {
  const drawFunc = mountRedraw(
    simulation,
    graphData,
    lines,
    linkWidth,
    linkColorscheme,
    linkAttribsToColorIndices,
    showNodeLabels,
    nodeMap,
    grid3D,
    app,
    container,
    cameraRef,
    threeD
  );

  simulation
    .on("end", () => drawFunc())
    .nodes(graphData.nodes)
    .force("link")
    .links(graphData.links);

  return drawFunc;
}

export function mountRedraw(
  simulation,
  graphData,
  lines,
  linkWidth,
  linkColorscheme,
  linkAttribsToColorIndices,
  showNodeLabels,
  nodeMap,
  grid3D,
  app,
  container,
  cameraRef,
  threeD
) {
  const drawToken = (simulation.__drawToken ?? 0) + 1;
  simulation.__drawToken = drawToken;
  const layouts = getParallelLinkLayoutData(graphData.links);
  const renderPlan = {
    layouts,
    chevronEntries: threeD ? null : getChevronRenderEntries(graphData.links, layouts),
  };

  const isActiveDraw = () => simulation.__drawToken === drawToken;

  const drawImmediate = () => {
    if (!isActiveDraw()) return;
    if (threeD) {
      const viewport = typeof container === "function" ? container() : container;
      redraw3D(graphData, lines, linkWidth, linkColorscheme, linkAttribsToColorIndices, showNodeLabels, nodeMap, grid3D, app, viewport, cameraRef.current, renderPlan);
      return;
    }
    redraw(graphData, lines, linkWidth, linkColorscheme, linkAttribsToColorIndices, showNodeLabels, nodeMap, app, renderPlan);
  };

  if (typeof simulation?.__cancelDraw === "function") {
    simulation.__cancelDraw();
  }

  const drawScheduler = createFrameScheduler(drawImmediate);
  const drawNow = drawScheduler.flush;
  app.__redrawGraph = drawNow;
  simulation.__cancelDraw = () => {
    if (simulation.__drawToken === drawToken) {
      simulation.__drawToken = drawToken + 1;
    }
    if (app.__redrawGraph === drawNow) app.__redrawGraph = null;
    drawScheduler.cancel();
  };

  // expose the redraw function so interactions (e.g. zooming) can trigger re-projection without relying on simulation ticks
  if (threeD && cameraRef?.current) {
    cameraRef.current.redraw = drawNow;
  } else if (cameraRef?.current?.redraw) {
    cameraRef.current.redraw = null;
  }

  simulation.on("tick.redraw", drawScheduler.schedule);

  return drawNow;
}
