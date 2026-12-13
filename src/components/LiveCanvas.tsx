import React, { useEffect, useRef } from 'react';
import { drawKeyboard } from '../lib/canvasRenderer';
import { liveFrame, type LiveStyle } from '../lib/live';
import { VIEW } from '../lib/layout';
import type { Colorway } from '../types/ajazz';

interface LiveCanvasProps {
  style: LiveStyle;
  bands?: () => number[];
  colorway?: Colorway;
}

/** Animated preview of a host-driven live frame. */
export const LiveCanvas: React.FC<LiveCanvasProps> = ({ style, bands, colorway = 'graphite' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const latest = useRef({ style, bands, colorway });
  useEffect(() => {
    latest.current = { style, bands, colorway };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const render = (now: number) => {
      frame = requestAnimationFrame(render);
      if (!reduced && now - last < 1000 / 30) return;
      last = now;
      const current = latest.current;
      const t = reduced ? 0 : (now - start) / 1000;
      drawKeyboard(canvas, liveFrame(current.style, t, current.bands?.() ?? []), {
        showLabels: true,
        glow: true,
        appearance: 'lighting',
        colorway: current.colorway,
      });
    };

    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}`, width: '100%', display: 'block' }}
      aria-label="Live lighting preview"
    />
  );
};
