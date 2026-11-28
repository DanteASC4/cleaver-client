import type { ToasterState } from './types';

export const toaster = $state<ToasterState>({
  slices: [],
  toast({ title, body, level = 'neutral', lifetime = 3000, actions }) {
    const id = Math.random().toString(36).substring(2);
    const now = performance.now();
    // Later maybe bind things?
    // TODO: Hover to pause timer
    const remover = setTimeout(() => {
      const target = this.slices.findIndex((t) => t.id === id);
      if (target === -1) {
        console.warn('Orphaned toast!');
        console.log(this);
      } else {
        this.slices.splice(target, 1);
      }
    }, lifetime);
    this.slices.unshift({
      id,
      started: now,
      remover,
      title,
      body,
      level,
      lifetime,
      actions,
    });
  },
});
