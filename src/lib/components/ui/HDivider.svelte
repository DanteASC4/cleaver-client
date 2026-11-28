<script lang="ts">
  import type { ClassValue } from 'svelte/elements';
  import { cn } from 'tailwind-variants';

  type HDividerProps = {
    class?: ClassValue;
  };
  let props: HDividerProps = $props();
</script>

<div
  class={cn(
    'w-full h-1 border-2 border-dashed mb-4 mt-8 border-primary/50',
    props.class,
  )}
></div>
