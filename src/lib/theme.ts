import { useEffect, useState } from 'react';
import type { Colorway } from '../types/ajazz';

/** Theme and keyboard colourway move together: dark = graphite, light = retro. */
export function colorwayForTheme(theme: string | null | undefined): Colorway {
  return theme === 'light' ? 'retro' : 'graphite';
}

export function currentColorway(): Colorway {
  if (typeof document === 'undefined') return 'graphite';
  return colorwayForTheme(document.documentElement.dataset.theme);
}

export function subscribeColorway(listener: (colorway: Colorway) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const update = () => listener(currentColorway());
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
}

export function useColorway(): Colorway {
  const [colorway, setColorway] = useState<Colorway>(() => currentColorway());
  useEffect(() => subscribeColorway(setColorway), []);
  return colorway;
}
