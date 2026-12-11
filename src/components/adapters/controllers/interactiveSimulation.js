import { radius } from "../../domain/service/canvas_drawing/drawingConstants.js";
import { initDragAndZoom } from "../../domain/service/canvas_interaction/interactiveCanvas.js";
import { getSimulation } from "../../domain/service/physics_calculations/simulation.js";

export function createInteractiveSimulation({ app, graph, physics, threeD, container, setTooltipSettings, cameraRef, controlsRef }) {
  const simulation = getSimulation(
    physics.linkLength, threeD, physics.linkForce, graph.data, physics.elevationForce,
  );
  initDragAndZoom(
    app, simulation, radius, setTooltipSettings, container.width, container.height,
    threeD, cameraRef, controlsRef,
  );
  return simulation;
}

export function stopSimulation(simulation) {
  simulation?.__cancelDraw?.();
  simulation?.stop();
}
