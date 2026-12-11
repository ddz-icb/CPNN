import { applyCameraPreset, dollyCamera } from "../../domain/service/canvas_drawing/camera3D.js";

export function ThreeDNavigationControls({ mode, setMode, cameraRef, nodes, upAxis, zoomSensitivity, onFitGraph, onReset }) {
  const zoom = (direction) => {
    const camera = cameraRef.current;
    if (!camera) return;
    dollyCamera(camera, direction * 0.15, zoomSensitivity);
    camera.z = direction > 0 ? Math.min(-50, camera.z) : Math.max(-100_000, camera.z);
    camera.redraw?.();
  };

  return (
    <section className="canvas-navigation-3d" aria-label="3D navigation controls">
      <div className="canvas-navigation-heading">3D Navigation</div>
      <div className="canvas-navigation-mode" role="group" aria-label="Drag mode">
        <button type="button" aria-pressed={mode === "rotate"} onClick={() => setMode("rotate")}>
          Rotate
        </button>
        <button type="button" aria-pressed={mode === "pan"} onClick={() => setMode("pan")}>
          Pan
        </button>
      </div>
      <div className="canvas-navigation-actions">
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(-1)}>
          −
        </button>
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1)}>
          +
        </button>
      </div>
      <details className="canvas-navigation-views">
        <summary>Views</summary>
        <div className="canvas-navigation-view-presets">
          <button type="button" onClick={() => applyCameraPreset(cameraRef.current, "front", upAxis)}>Front</button>
          <button type="button" onClick={() => applyCameraPreset(cameraRef.current, "top", upAxis)}>Top</button>
          <button type="button" onClick={() => applyCameraPreset(cameraRef.current, "side", upAxis)}>Side</button>
          <button type="button" onClick={() => applyCameraPreset(cameraRef.current, "isometric", upAxis)}>Isometric</button>
          <button type="button" onClick={onFitGraph} disabled={!nodes.length}>
            Fit graph
          </button>
          <button type="button" onClick={onReset}>Reset view</button>
        </div>
      </details>
    </section>
  );
}
