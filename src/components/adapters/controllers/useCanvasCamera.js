import { useEffect, useRef, useState } from "react";

import { centerGraphInContainer } from "../../domain/service/canvas_drawing/graphLayout.js";
import {
  applyCameraPreset,
  fitCameraToNodes,
  getCameraOrbitAngles,
  resetCamera3D,
  setCameraOrbit,
} from "../../domain/service/canvas_drawing/camera3D.js";
import { threeDFovInit } from "../../domain/service/graph_settings/graphSettingsDefaults.js";

export function useCanvasCamera({ appearance, physics, container, grid3D, nodes, setAppearance }) {
  const cameraRef = useRef({ ...appearance.cameraRef });
  const controlsRef = useRef(null);
  const previousUpAxis = useRef("y");
  const regularViewAngles = useRef(null);
  const [navigationMode, setNavigationMode] = useState("rotate");
  const upAxis = appearance.threeD && physics.elevationForce ? "z" : "y";

  controlsRef.current = {
    orbitSensitivity: appearance.threeDOrbitSensitivity,
    panSensitivity: appearance.threeDPanSensitivity,
    zoomSensitivity: appearance.threeDZoomSensitivity,
    invertVertical: appearance.threeDInvertVertical,
    navigationMode,
    upAxis,
    onReset: () => {
      setAppearance("threeDFov", threeDFovInit);
      setAppearance("threeDFovText", threeDFovInit);
    },
  };

  useEffect(() => {
    setAppearance("cameraRef", cameraRef);
  }, [setAppearance, cameraRef]);

  useEffect(() => {
    if (!container.width || !container.height) return;
    if (!Number.isFinite(cameraRef.current.x)) cameraRef.current.x = container.width / 2;
    if (!Number.isFinite(cameraRef.current.y)) cameraRef.current.y = container.height / 2;
  }, [container.width, container.height]);

  useEffect(() => {
    const fov = Number(appearance.threeDFov);
    if (!Number.isFinite(fov)) return;
    cameraRef.current.fov = fov;
    cameraRef.current.redraw?.();
  }, [appearance.threeDFov]);

  useEffect(() => {
    if (!grid3D) return;
    grid3D.__gridPlane = appearance.threeD && physics.elevationForce ? "xy" : "xz";
    cameraRef.current.redraw?.();
  }, [grid3D, appearance.threeD, physics.elevationForce]);

  useEffect(() => {
    if (!appearance.threeD) return;
    const camera = cameraRef.current;
    if (upAxis === "z") {
      if (previousUpAxis.current === "y") regularViewAngles.current = getCameraOrbitAngles(camera, "y");
      applyCameraPreset(camera, "front", "z");
    } else {
      const angles = previousUpAxis.current === "z" && regularViewAngles.current
        ? regularViewAngles.current
        : getCameraOrbitAngles(camera, "y");
      setCameraOrbit(camera, angles.pitch, angles.yaw, "y");
      camera.redraw?.();
    }
    previousUpAxis.current = upAxis;
  }, [appearance.threeD, physics.elevationForce]);

  useEffect(() => {
    if (!appearance.threeD) setNavigationMode("rotate");
  }, [appearance.threeD]);

  const resetView = () => {
    resetCamera3D(cameraRef.current, container, upAxis);
    setAppearance("threeDFov", threeDFovInit);
    setAppearance("threeDFovText", threeDFovInit);
  };
  const fitGraph = () => {
    centerGraphInContainer(nodes, container);
    fitCameraToNodes(cameraRef.current, nodes, container);
  };

  return { cameraRef, controlsRef, navigationMode, setNavigationMode, upAxis, resetView, fitGraph };
}
