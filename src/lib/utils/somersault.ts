import { cubicIn, cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';

type SomersaultParams = {
  duration?: number;
  delay?: number;
  easing?: (t: number) => number;
  perspective?: number;
  rotations?: number;
  yOffset?: number;
  direction?: 'forward' | 'backward';
};
export function somersault(
  node: HTMLElement,
  {
    duration = 600,
    delay = 0,
    easing,
    perspective = 800,
    rotations = 1,
    yOffset = 40,
    direction = 'forward',
  }: SomersaultParams = {},
  options?: { direction: 'in' | 'out' | 'both' },
): TransitionConfig {
  const existingTransform = getComputedStyle(node).transform.replace(
    'none',
    '',
  );
  const dirMultiplier = direction === 'forward' ? -1 : 1;
  const resolvedEasing =
    easing ?? (options?.direction === 'out' ? cubicIn : cubicOut);

  return {
    delay,
    duration,
    easing: resolvedEasing,
    css: (t, u) => {
      const phaseMultiplier = options?.direction === 'out' ? -1 : 1;
      const angle = u * 360 * rotations * dirMultiplier * phaseMultiplier;
      const y = u * yOffset;
      return `
          transform: ${existingTransform} perspective(${perspective}px) translateY(${y}px) rotateX(${angle}deg);
          opacity: ${t};
        `;
    },
  };
}
