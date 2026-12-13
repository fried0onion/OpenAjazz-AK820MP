import React, { useEffect, useMemo, useRef, useState } from 'react';
import { device, type DeviceState } from '../services/deviceService';
import type { Colorway, LightingState } from '../types/ajazz';
import { drawKeyboard, keyAtPoint } from '../lib/canvasRenderer';
import { frameForEffect, frameFromHexMap, type EffectConfig, type Rgb } from '../lib/effects';
import { VIEW } from '../lib/layout';

interface KeyboardCanvasProps {
  selectedLed?: number | null;
  onSelectKey?: (led: number) => void;
  onPaintKey?: (led: number) => void;
  lighting?: LightingState;
  colors?: Record<number, string>;
  colorway?: Colorway;
  showLabels?: boolean;
  glow?: boolean;
  dim?: number;
  className?: string;
  paintMode?: boolean;
  animate?: boolean;
  appearance?: 'product' | 'lighting';
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const KeyboardCanvas: React.FC<KeyboardCanvasProps> = ({
  selectedLed = null,
  onSelectKey,
  onPaintKey,
  lighting,
  colors,
  colorway,
  showLabels = true,
  glow = true,
  dim = 1,
  className = '',
  paintMode = false,
  animate = false,
  appearance = 'product',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [deviceState, setDeviceState] = useState<DeviceState>(device.getState());

  useEffect(() => device.subscribe(setDeviceState), []);

  const activeLighting = lighting ?? deviceState.lighting;
  const activeColors = colors ?? deviceState.colors;
  const activeColorway = colorway ?? deviceState.colorway;

  const effectConfig: EffectConfig = useMemo(
    () => ({
      mode: activeLighting.mode,
      brightness: activeLighting.brightness,
      speed: activeLighting.speed,
      direction: activeLighting.direction,
      colorIndex: activeLighting.colorIndex,
      lightsOff: deviceState.lightsOff && !paintMode,
    }),
    [activeLighting, deviceState.lightsOff, paintMode],
  );

  const latest = useRef({
    paintMode,
    animate,
    appearance,
    effectConfig,
    colors: activeColors,
    colorway: activeColorway,
    selectedLed,
    showLabels,
    glow,
    dim,
  });
  useEffect(() => {
    latest.current = {
      paintMode,
      animate,
      appearance,
      effectConfig,
      colors: activeColors,
      colorway: activeColorway,
      selectedLed,
      showLabels,
      glow,
      dim,
    };
  });

  const render = (t: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const current = latest.current;
    let frame: Record<number, Rgb> = {};
    let drawAppearance: 'product' | 'lighting' = 'product';

    if (current.paintMode) {
      frame = frameFromHexMap(current.colors, current.dim);
      drawAppearance = 'product';
    } else if (current.animate || current.appearance === 'lighting') {
      frame = frameForEffect(current.effectConfig, t, { dim: current.dim });
      drawAppearance = 'lighting';
    }

    drawKeyboard(canvas, frame, {
      showLabels: current.showLabels,
      glow: current.glow,
      selected: current.selectedLed,
      dim: current.dim,
      appearance: drawAppearance,
      colorway: current.colorway,
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = prefersReducedMotion();
    let frame = 0;
    let last = 0;
    const start = performance.now();

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!reduced && now - last < 1000 / 30) return;
      last = now;
      render((now - start) / 1000);
    };

    if (animate && !reduced) {
      frame = requestAnimationFrame(loop);
    } else {
      render(0);
    }

    const observer = new ResizeObserver(() => {
      if (!animate || reduced) render(0);
    });
    observer.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
    // React to the visual inputs; `render` reads the latest via the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, activeColorway, paintMode]);

  useEffect(() => {
    if (animate && !prefersReducedMotion()) return;
    render(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    animate,
    paintMode,
    activeLighting,
    activeColors,
    activeColorway,
    selectedLed,
    showLabels,
    glow,
    dim,
    appearance,
  ]);

  const lastPainted = useRef<number | null>(null);

  const ledAt = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return keyAtPoint(canvas, event.clientX, event.clientY);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    if (!onSelectKey && !onPaintKey) return;
    const led = ledAt(event);
    if (led === null) return;
    if (onPaintKey) {
      lastPainted.current = led;
      onPaintKey(led);
    } else if (onSelectKey) {
      onSelectKey(led);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onPaintKey || event.buttons !== 1) return;
    const led = ledAt(event);
    if (led === null || led === lastPainted.current) return;
    lastPainted.current = led;
    onPaintKey(led);
  };

  const handlePointerUp = () => {
    lastPainted.current = null;
  };

  const interactive = Boolean(onSelectKey || onPaintKey);

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`${interactive ? 'cursor-crosshair' : ''} ${className}`}
      style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}
      aria-label="AJAZZ AK820 Max Plus keyboard visualiser"
    />
  );
};
