import { linear } from 'svelte/easing';

// function splitCSSUnit(value: string | number): [number, string] {
//   const split =
//     typeof value === 'string' && value.match(/^\s*(-?[\d.]+)([^\s]*)\s*$/);
//   return split
//     ? [Number.parseFloat(split[1]), split[2] || 'px']
//     : [value as number, 'px'];
// }

//? Unused for now, but may implement later
export function disintegrate(
  node: Element,
  {
    delay = 0,
    duration = 500,
    easing = linear,
    // x = 0,
    // y = 0,
    opacity = 0,
    dir = 'in',
  }: {
    delay?: number;
    duration?: number;
    easing?: (t: number) => number;
    // x?: string | number;
    // y?: string | number;
    dir?: 'in' | 'out';
    opacity?: number;
  },
) {
  const fe = document.getElementById('turb') as SVGFETurbulenceElement | null;
  const style = getComputedStyle(node);
  // const transform = style.transform === 'none' ? '' : style;
  const targetOpacity = +style.opacity;
  const od = targetOpacity * (1 - opacity);
  // const [xValue, xUnit] = splitCSSUnit(x);
  // const [yValue, yUnit] = splitCSSUnit(y);
  if (!fe) {
    return {
      duration,
      delay,
      easing: easing ?? linear,
      css: (_: number, u: number) => {
        return `
          opacity: ${targetOpacity - od * u};
        `;
      },
    };
  }
  return {
    duration,
    delay,
    easing: easing ?? linear,
    tick: (t: number) => {
      const actual = dir === 'in' ? Math.abs(1 - t) : t;
      //if(dir === 'in') {
      //
      //}
      fe.setAttribute('baseFrequency', String(actual));
    },
    css: (_: number, u: number) => {
      return `
          opacity: ${targetOpacity - od * u};
        `;
    },
  };
}
