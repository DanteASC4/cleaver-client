<script lang="ts" generics="Value extends string">
  import { Tabs } from '@ark-ui/svelte/tabs';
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

  const defaultIndicatorClass =
    'absolute -z-1 pix-border pix-border-primary opacity-50 rounded-md transition-[width,height,left,top] ease-out duration-200';

  let {
    tabs,
    value = $bindable(),
    rootClass = '',
    listClass = '',
    triggerClass = '',
    indicatorClass = defaultIndicatorClass,
  }: TabNavigationProps = $props();
</script>

<Tabs.Root bind:value class={cn(rootClass, 'z-10')}>
  <Tabs.List class={cn(listClass)}>
    {#each tabs as tab (tab.value)}
      <Tabs.Trigger
        id={tab.value}
        class={cn(triggerClass)}
        value={tab.value}
        disabled={tab.disabled ?? false}
      >
        {#if typeof tab.label === 'string'}
          {tab.label}
        {:else}
          {@render tab.label()}
        {/if}
      </Tabs.Trigger>
    {/each}
    <Tabs.Indicator class={cn(indicatorClass, 'tab-indicator')} />
  </Tabs.List>
</Tabs.Root>

<style>
  :global(.tab-indicator) {
    /* zag sets an inline left, so offset with margin instead */
    margin-left: -25px;
    width: calc(var(--width) + 50px);
  }
</style>
