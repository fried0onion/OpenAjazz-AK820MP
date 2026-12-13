import React, { useEffect, useRef, useState } from 'react';
import { drawKeyboard } from '../lib/canvasRenderer';
import { frameForEffect, type EffectConfig } from '../lib/effects';
import { VIEW } from '../lib/layout';
import type { Colorway } from '../types/ajazz';

interface EffectPreviewProps {
  mode: number;
  config?: Partial<EffectConfig>;
  colorway?: Colorway;
  className?: string;
}

/** Small animated approximation of one firmware effect. */
export const EffectPreview: React.FC<EffectPreviewProps> = ({
  mode,
  config,
  colorway = 'graphite',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(true);
  const brightness = config?.brightness ?? 5;
  const speed = config?.speed ?? 3;
  const direction = config?.direction ?? 0;
  const colorIndex = config?.colorIndex ?? 7;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const intersection = new IntersectionObserver(
      (entries) => setVisible(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: '80px' },
    );
    intersection.observe(canvas);
    return () => intersection.disconnect();
  }, []);

  const latest = useRef({ visible });
  useEffect(() => {
    latest.current = { visible };
  }, [visible]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const render = (now: number) => {
      frame = requestAnimationFrame(render);
      if (!latest.current.visible) return;
      if (!reduced && now - last < 1000 / 15) return;
      last = now;

      const t = reduced ? 0 : (now - start) / 1000;
      drawKeyboard(
        canvas,
        frameForEffect({ mode, brightness, speed, direction, colorIndex }, t),
        {
          showLabels: false,
          glow: false,
          dim: 1,
          appearance: 'lighting',
          colorway,
        },
      );
    };

    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [mode, brightness, speed, direction, colorIndex, colorway]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}
      aria-hidden="true"
    />
  );
};
