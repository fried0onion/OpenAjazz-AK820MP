import { describe, expect, it } from 'vitest';
import { colorwayForTheme } from '../src/lib/theme';

describe('theme-matched keyboard colourway', () => {
  it('uses Graphite/Yellow in dark mode', () => {
    expect(colorwayForTheme('dark')).toBe('graphite');
    expect(colorwayForTheme(undefined)).toBe('graphite');
    expect(colorwayForTheme(null)).toBe('graphite');
  });

  it('uses Retro/Orange in light mode', () => {
    expect(colorwayForTheme('light')).toBe('retro');
  });
});
