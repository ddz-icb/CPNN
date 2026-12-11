import log from "../logging/logger.js";
import { useRef, useEffect } from "react";
import { applyNode3DState } from "../../domain/service/canvas_drawing/pixiShading.js";
import { applyLineGraphicsState } from "../../domain/service/canvas_drawing/pixiLinkRenderer.js";
import { usePhysics } from "../state/physicsState.js";
import { useCanvasSize } from "./useCanvasSize.js";
import { ThreeDNavigationControls } from "../gui/canvasNavigationControls.jsx";
import { useAppearance } from "../state/appearanceState.js";
import { graphInit, useGraphState } from "../state/graphState.js";
import { useContainer } from "../state/containerState.js";
import { tooltipInit, useTooltipSettings } from "../state/tooltipState.js";
import { useError } from "../state/errorState.js";
import { useReset } from "../state/resetState.js";
import { useColorschemeState } from "../state/colorschemeState.js";
import { mountSimulation } from "../../domain/service/physics_calculations/simulation.js";
import { useTheme } from "../state/themeState.js";
import { pixiStateInit, usePixiState } from "../state/pixiState.js";
import { filteredAfterStartInit, useGraphFlags } from "../state/graphFlagsState.js";
import { simulationInit, useRenderState } from "../state/canvasState.js";
import { setupStage } from "../../domain/service/canvas_drawing/stageSetup.js";
import { resetGridVisibility, resetStageTransform, restoreProjectionHidden } from "../../domain/service/canvas_drawing/stageTransforms.js";
import { clearCameraOrbitCenter } from "../../domain/service/canvas_drawing/camera3D.js";
import { useCanvasCamera } from "./useCanvasCamera.js";
import { usePixiApplication } from "./usePixiApplication.js";
import { createInteractiveSimulation, stopSimulation } from "./interactiveSimulation.js";

export function RenderControl() {
  const { appearance, setAppearance } = useAppearance();
  const { physics } = usePhysics();
  const { theme } = useTheme();
  const { colorschemeState } = useColorschemeState();
  const { graphState, setGraphState } = useGraphState();
  const { graphFlags, setGraphFlags } = useGraphFlags();
  const { pixiState, setPixiState, setAllPixiState } = usePixiState();
  const { container, setAllContainer } = useContainer();
  const { setTooltipSettings, setAllTooltipSettings } = useTooltipSettings();
  const { setError } = useError();
  const { reset, setReset } = useReset();
  const { renderState, setRenderState } = useRenderState();

  const containerRef = useRef(null);
  const nodes = graphState.graph?.data?.nodes ?? [];
  const {
    cameraRef, controlsRef: threeDControlsRef, navigationMode, setNavigationMode,
    upAxis, resetView, fitGraph,
  } = useCanvasCamera({
    appearance, physics, container, grid3D: pixiState.grid3D, nodes, setAppearance,
  });

  useEffect(() => {
    return () => renderState.app?.__interactionCleanup?.();
  }, [renderState.app]);

  // reset simulation //
  useEffect(() => {
    if (!reset) return;

    setGraphState("graph", graphInit);
    setGraphFlags("filteredAfterStart", filteredAfterStartInit);
    setAllPixiState(pixiStateInit);

    setAllTooltipSettings(tooltipInit);
    clearCameraOrbitCenter(cameraRef.current);

    if (renderState.simulation) {
      stopSimulation(renderState.simulation);
      setRenderState("simulation", simulationInit);
    }

    if (renderState.app) {
      renderState.app.stage.removeChildren();
      containerRef.current.appendChild(renderState.app.canvas);
    }

    setReset(null);
  }, [reset]);

  usePixiApplication({
    containerRef,
    graph: graphState.graph,
    app: renderState.app,
    setAllContainer,
    setRenderState,
    setError,
  });
  // set stage //
  useEffect(() => {
    if (
      pixiState.nodeContainers ||
      !renderState.app ||
      !graphState.graph ||
      !container.width ||
      !container.height ||
      !theme ||
      !colorschemeState.nodeColorscheme
    )
      return;
    log.info("Setting stage");

    try {
      const stage = setupStage({
        app: renderState.app,
        graph: graphState.graph,
        container,
        theme,
        colorschemeState,
        setTooltipSettings,
        getTooltipSettings: () => useTooltipSettings.getState().tooltipSettings,
        threeD: appearance.threeD,
        show3DGrid: appearance.show3DGrid,
      });

      if (!stage) return;

      setAllPixiState(stage);
    } catch (error) {
      setError(error.message);
      log.error(error.message);
    }
  }, [renderState.app, graphState.graph, colorschemeState.nodeColorscheme, container.width, container.height, theme, appearance.threeD]);

  // init simulation //
  useEffect(() => {
    if (!renderState.app || !graphState.graph || renderState.simulation || graphFlags.filteredAfterStart) {
      return;
    }
    log.info("Init simulation");

    try {
      const newSimulation = createInteractiveSimulation({
        app: renderState.app,
        graph: graphState.graph,
        physics,
        threeD: appearance.threeD,
        container,
        setTooltipSettings,
        cameraRef,
        controlsRef: threeDControlsRef,
      });
      setRenderState("simulation", newSimulation);
    } catch (error) {
      setError(error.message);
      log.error(error.message);
    }
  }, [renderState.app, graphState.graph, physics.linkLength, physics.linkForce]);

  // change 2D <-> 3D
  useEffect(() => {
    if (!renderState.app || !graphState.graph || !renderState.simulation) return;
    log.info(`Switch simulation to ${appearance.threeD ? "3D" : "2D"}`);

    stopSimulation(renderState.simulation);

    try {
      applyLineGraphicsState(appearance.threeD, {
        graph: graphState.graph,
        nodeContainers: pixiState.nodeContainers,
        lines2D: pixiState.lines2D,
        lines3D: pixiState.lines3D,
        setPixiState,
      });
      if (pixiState.nodeContainers) {
        pixiState.nodeContainers.sortableChildren = !!appearance.threeD;
      }
      if (!appearance.threeD) {
        restoreProjectionHidden(pixiState.nodeMap);
      }
      resetGridVisibility(pixiState.grid3D, appearance.threeD && appearance.show3DGrid);
      resetStageTransform(renderState.app?.stage);
      const newSimulation = createInteractiveSimulation({
        app: renderState.app,
        graph: graphState.graph,
        physics,
        threeD: appearance.threeD,
        container,
        setTooltipSettings,
        cameraRef,
        controlsRef: threeDControlsRef,
      });
      applyNode3DState(pixiState.nodeMap, appearance.threeD, appearance.enable3DShading);
      setRenderState("simulation", newSimulation);
    } catch (error) {
      setError(error.message);
      log.error(error.message);
    }
  }, [appearance.threeD]);

  // running simulation //
  useEffect(() => {
    const activeLines = appearance.threeD ? pixiState.lines3D : pixiState.lines2D;
    if (
      !pixiState.nodeContainers ||
      !graphState.graph ||
      !renderState.simulation ||
      !graphFlags.filteredAfterStart ||
      !activeLines ||
      !pixiState.grid3D
    )
      return;
    log.info("Running simulation with the following graph:", graphState.graph);

    try {
      const redraw = mountSimulation(
        renderState.simulation,
        graphState.graph.data,
        activeLines,
        appearance.linkWidth,
        colorschemeState.linkColorscheme,
        colorschemeState.linkAttribsToColorIndices,
        appearance.showNodeLabels,
        pixiState.nodeMap,
        pixiState.grid3D,
        renderState.app,
        () => useContainer.getState().container,
        cameraRef,
        appearance.threeD,
      );
      redraw();
    } catch (error) {
      setError("Error loading graph. The graph data is most likely incorrect", error.message);
      log.error(error.message);

      stopSimulation(renderState.simulation);
    }

    return () => stopSimulation(renderState.simulation);
  }, [
    graphState.graph?.data?.nodes,
    graphState.graph?.data?.links,
    pixiState.nodeContainers,
    pixiState.lines2D,
    pixiState.lines3D,
    pixiState.grid3D,
    renderState.simulation,
    graphFlags.filteredAfterStart,
    appearance.threeD,
  ]);

  useCanvasSize({ app: renderState.app, containerRef, cameraRef, threeD: appearance.threeD, setAllContainer });

  return (
    <div className="canvas">
      <div ref={containerRef} className="canvas-renderer" />
      {appearance.threeD && renderState.app && (
        <ThreeDNavigationControls
          mode={navigationMode}
          setMode={setNavigationMode}
          cameraRef={cameraRef}
          nodes={nodes}
          upAxis={upAxis}
          zoomSensitivity={appearance.threeDZoomSensitivity}
          onFitGraph={fitGraph}
          onReset={resetView}
        />
      )}
    </div>
  );
}
