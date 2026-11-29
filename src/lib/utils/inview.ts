import type { Attachment } from 'svelte/attachments';

export type InViewOptions = IntersectionObserverInit & {
  // If we want custom enter/exit anims via a lib
  onEnter?: (element: Element) => void;
  onExit?: (element: Element) => void;
  // Preserve the existing one-shot behavior unless explicitly disabled.
  once?: boolean;
};

export const inView = (options: InViewOptions = {}): Attachment => {
  return (element: Element) => {
    const {
      threshold = 0.2,
      rootMargin = '0px',
      root,
      onEnter,
      onExit,
      once = true,
    } = options;
    let visible = false;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting === visible) continue;
          visible = entry.isIntersecting;
          element.setAttribute('data-visible', String(visible));

          if (visible) {
            onEnter?.(element);
            if (once) {
              observer.disconnect();
              return;
            }
          } else {
            onExit?.(element);
          }
        }
      },
      { threshold, rootMargin, root },
    );

    observer.observe(element);

    return () => observer.disconnect();
  };
};
