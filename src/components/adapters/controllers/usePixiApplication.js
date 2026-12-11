import { useEffect, useRef } from "react";
import * as PIXI from "pixi.js";

import { getCanvasResolution } from "../../domain/service/canvas_interaction/interactiveCanvas.js";
import log from "../logging/logger.js";

export function usePixiApplication({ containerRef, graph, app, setAllContainer, setRenderState, setError }) {
  const instanceRef = useRef(null);
  const generationRef = useRef(0);
  const initializingRef = useRef(false);

  useEffect(() => {
    generationRef.current += 1;
    return () => {
      generationRef.current += 1;
      initializingRef.current = false;
      instanceRef.current?.destroy(true, { children: true });
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current || app || !graph || initializingRef.current) return;
    initializingRef.current = true;
    log.info("Init PIXI app");

    const { width: rawWidth, height: rawHeight } = containerRef.current.getBoundingClientRect();
    const width = Math.round(rawWidth);
    const height = Math.round(rawHeight);
    const generation = generationRef.current;
    setAllContainer({ width, height });

    async function initialize() {
      let application;
      try {
        application = new PIXI.Application();
        await application.init({
          width,
          height,
          antialias: true,
          autoStart: false,
          resolution: getCanvasResolution(),
          backgroundAlpha: 0,
          autoDensity: true,
          preference: "webgpu",
        });
        if (generation !== generationRef.current || !containerRef.current) {
          application.destroy(true, { children: true });
          return;
        }
        instanceRef.current = application;
        containerRef.current.appendChild(application.canvas);
        setRenderState("app", application);
        log.info(`PIXI Initialized successfully using ${application.renderer.type === PIXI.RendererType.WEBGPU ? "WebGPU" : "WebGL"} renderer`);
      } catch (error) {
        if (generation !== generationRef.current) return;
        setError(error.message);
        log.error(error.message);
      } finally {
        if (generation === generationRef.current) initializingRef.current = false;
      }
    }

    initialize();
  }, [containerRef, graph, app, setAllContainer, setRenderState, setError]);
}
