<script lang="ts" generics="Value extends string">
  import { SegmentGroup } from '@ark-ui/svelte/segment-group';
  import type { Snippet } from 'svelte';
  import { cn, type ClassValue } from 'tailwind-variants';

  type TabOption<T extends string> = {
    value: T;
    label: string | Snippet;
    disabled?: boolean;
  };

  type TabNavigationProps = {
    tabs: readonly TabOption<Value>[];
    value: Value;
    rootClass?: ClassValue;
    listClass?: ClassValue;
    triggerClass?: ClassValue;
    indicatorClass?: ClassValue;
  };

  const ids = { item: (value: string) => value };
  const defaultIndicatorClass =
    'pointer-events-none pix-border pix-border-primary opacity-50 rounded-md transition-[width,height,left,top] ease-out duration-200';

  let {
    tabs,
    value = $bindable(),
    rootClass = '',
    listClass = '',
    triggerClass = '',
    indicatorClass = defaultIndicatorClass,
  }: TabNavigationProps = $props();
</script>

<div class={cn(rootClass, 'z-10')}>
  <SegmentGroup.Root
    bind:value
    {ids}
    orientation="horizontal"
    class={cn(listClass, 'relative isolate')}
  >
    <SegmentGroup.Indicator class={cn(indicatorClass, 'segment-indicator')} />
    {#each tabs as tab (tab.value)}
      <SegmentGroup.Item
        class={cn(triggerClass, 'relative')}
        value={tab.value}
        disabled={tab.disabled ?? false}
      >
        <SegmentGroup.ItemText class="relative z-1">
          {#if typeof tab.label === 'string'}
            {tab.label}
          {:else}
            {@render tab.label()}
          {/if}
        </SegmentGroup.ItemText>
        <SegmentGroup.ItemControl class="hidden" />
        <SegmentGroup.ItemHiddenInput />
      </SegmentGroup.Item>
    {/each}
  </SegmentGroup.Root>
</div>

<style>
  :global(.segment-indicator) {
    position: absolute;
    z-index: 0;
    top: var(--top);
    margin-left: -25px;
    width: calc(var(--width) + 50px);
    height: var(--height);
  }
</style>
