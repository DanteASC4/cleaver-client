<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cn, type ClassValue } from 'tailwind-variants';

  type SettingsWrapperProps = {
    children: Snippet;
    class?: ClassValue;
    id?: string;
  };

  let p: SettingsWrapperProps = $props();
  // let {children} = p;
  // let { children }: SettingsWrapperProps = $props();
</script>

<div
  id={p.id}
  class={cn(
    'grid grid-cols-1 grid-flow-row-dense justify-items-center overflow-auto px-4 size-full',
    p.class,
  )}
>
  {@render p.children()}
</div>
