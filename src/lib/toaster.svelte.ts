import { SvelteMap } from 'svelte/reactivity';
import type { ToasterState } from './types';
import { randId } from './utils/rand-id';

export const toaster = $state<ToasterState>({
  // slices: [],
  slices: new SvelteMap(),
  init(lifetime: number) {
    const id = randId();
    const now = performance.now();
    const remover = setTimeout(() => {
      if (this.slices.has(id)) {
        this.slices.delete(id);
      } else {
        console.warn('Orphaned toast!');
        console.log(this);
      }
      // ? Add constant lifetime for out-anim to finish
    }, lifetime + 600);
    return { id, now, remover };
  },
  toast(title, { body, lifetime = 3000, actions }) {
    // const id = Math.random().toString(36).substring(2);
    // const now = performance.now();
    // // Later maybe bind things?
    // // TODO: Hover to pause timer
    // const remover = setTimeout(() => {
    //   const target = this.slices.findIndex((t) => t.id === id);
    //   if (target === -1) {
    //     console.warn('Orphaned toast!');
    //     console.log(this);
    //   } else {
    //     this.slices.splice(target, 1);
    //   }
    // }, lifetime);
    const { id, now, remover } = this.init(lifetime);
    this.slices.set(id, {
      id,
      started: now,
      remover,
      title,
      body,
      level: 'neutral',
      lifetime,
      actions,
    });
  },
  info(title, { body, lifetime = 3000, actions }) {
    const { id, now, remover } = this.init(lifetime);
    this.slices.set(id, {
      id,
      started: now,
      remover,
      title,
      body,
      level: 'info',
      lifetime,
      actions,
    });
  },
  warn(title, { body, lifetime = 3000, actions }) {
    const { id, now, remover } = this.init(lifetime);
    this.slices.set(id, {
      id,
      started: now,
      remover,
      title,
      body,
      level: 'warning',
      lifetime,
      actions,
    });
  },
  error(title, { body, lifetime = 3000, actions }) {
    const { id, now, remover } = this.init(lifetime);
    this.slices.set(id, {
      id,
      started: now,
      remover,
      title,
      body,
      level: 'error',
      lifetime,
      actions,
    });
  },
  success(title, { body, lifetime = 3000, actions }) {
    const { id, now, remover } = this.init(lifetime);
    this.slices.set(id, {
      id,
      started: now,
      remover,
      title,
      body,
      level: 'success',
      lifetime,
      actions,
    });
  },
  async promise(fn, { loading, success, error }) {
    const loadParts = this.init(1500);
    try {
      this.slices.set(loadParts.id, {
        id: loadParts.id,
        started: loadParts.now,
        remover: loadParts.remover,
        title: loading ?? 'Beginning promises',
        level: 'info',
        lifetime: 1500,
      });
      await fn;
      const successParts = this.init(2500);
      this.slices.set(successParts.id, {
        id: successParts.id,
        started: successParts.now,
        remover: successParts.remover,
        title: success ?? 'Promise succeeded!',
        level: 'success',
        lifetime: 2500,
      });
    } catch (err) {
      const errorParts = this.init(2500);
      this.slices.set(errorParts.id, {
        id: errorParts.id,
        started: errorParts.now,
        remover: errorParts.remover,
        title: error ?? 'Promise failed!',
        body: String(err),
        level: 'error',
        lifetime: 5000,
      });
    }
  },
});
