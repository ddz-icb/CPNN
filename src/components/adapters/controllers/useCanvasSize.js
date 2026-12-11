import { useEffect } from "react";
import { handleResize, keepCanvasCentered } from "../../domain/service/canvas_interaction/interactiveCanvas.js";

export function useCanvasSize({ app, containerRef, cameraRef, threeD, setAllContainer }) {
  // Keep the backing canvas sharp when its size or the browser pixel ratio changes.
  useEffect(() => {
    if (!app || !containerRef.current) return;

    const onSizeChange = (width, height, previousWidth, previousHeight) => {
      if (previousWidth && previousHeight) {
        keepCanvasCentered(app, cameraRef.current, previousWidth, previousHeight, width, height, threeD);
      }
      setAllContainer({ width, height });
    };
    const resize = () => handleResize(containerRef, app, onSizeChange);
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(containerRef.current);

    let resolutionQuery;
    const onResolutionChange = () => {
      resize();
      watchResolution();
    };
    const watchResolution = () => {
      resolutionQuery?.removeEventListener?.("change", onResolutionChange);
      if (!window.matchMedia) return;
      resolutionQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      resolutionQuery.addEventListener?.("change", onResolutionChange);
    };
    watchResolution();
    resize();

    return () => {
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      observer?.disconnect();
      resolutionQuery?.removeEventListener?.("change", onResolutionChange);
    };
  }, [app, cameraRef, containerRef, threeD, setAllContainer]);
}
