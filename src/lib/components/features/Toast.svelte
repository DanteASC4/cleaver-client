<script lang="ts">
  import { toaster } from '#lib/toaster.svelte.ts';
  import type { MessageLevels } from '#lib/types.ts';
  import { disintegrate } from '#u/disintegrate.ts';
  import {
    Check,
    Info,
    Megaphone,
    ShieldAlert,
    TriangleAlert,
  } from '@lucide/svelte';
  import { flip } from 'svelte/animate';
  import type { ClassValue } from 'tailwind-variants';
  import PixelateFilter from '../ui/PixelateFilter.svelte';
  import { somersault } from '#lib/utils/somersault.ts';

  const borderc = (l: MessageLevels): ClassValue => {
    if (l === 'neutral') return 'border-neutral-fg';
    if (l === 'info') return 'border-indigo-500';
    if (l === 'error') return 'border-red-500';
    if (l === 'success') return 'border-emerald-500';
    if (l === 'warning') return 'border-yellow-500';
    return 'border-neutral-fg';
  };

  const textc = (l: MessageLevels): ClassValue => {
    if (l === 'neutral') return 'text-neutral-fg';
    if (l === 'info') return 'text-indigo-500';
    if (l === 'error') return 'text-red-500';
    if (l === 'success') return 'text-emerald-500';
    if (l === 'warning') return 'text-yellow-500';
    return 'text-neutral-fg';
  };
</script>

<div
  class="deck size-full max-w-sm h-24 absolute top-2 right-2 {toaster.slices
    .size > 0
    ? 'z-100'
    : ''}"
>
  <PixelateFilter id="toast-pixelate" />
  {#each toaster.slices.entries() as [_id, slice], i (i)}
    <div
      class={[
        'turbfilter size-full flex flex-col justify-center items-center border-4 bg-neutral-700',
        borderc(slice.level ?? 'neutral'),
        textc(slice.level ?? 'neutral'),
      ]}
      style="--card: {toaster.slices.size - i}"
      animate:flip
      in:somersault={{ direction: 'forward' }}
      out:somersault={{ direction: 'backward' }}
    >
      <div class="flex flex-row justify-start items-center space-x-4">
        <div class="inline-flex justify-center items-center *:h-6 *:w-6">
          {#if slice.level === 'neutral'}
            <Megaphone class="stroke-neutral-fg" />
          {:else if slice.level === 'info'}
            <Info class="stroke-indigo-500" />
          {:else if slice.level === 'error'}
            <ShieldAlert class="stroke-red-500" />
          {:else if slice.level === 'success'}
            <Check class="stroke-emerald-500" />
          {:else if slice.level === 'warning'}
            <TriangleAlert class="stroke-yellow-500" />
          {/if}
        </div>
        <div class="flex flex-col justify-start items-start grow">
          <h4 class="underline m6x11-md">{slice.title}</h4>
          {#if slice.body}
            <p>{slice.body}</p>
          {/if}
        </div>
      </div>
      {#if slice.actions}
        {@render slice.actions()}
      {/if}
    </div>
  {/each}
</div>
