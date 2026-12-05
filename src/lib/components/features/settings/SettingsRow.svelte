<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Portal } from '@ark-ui/svelte/portal';
  import { Tooltip } from '@ark-ui/svelte/tooltip';

  type SettingsRowProps = {
    sName: string | Snippet;
    sDesc: string;
    children: Snippet;
  };

  let { sName, sDesc, children }: SettingsRowProps = $props();
</script>

<div class="w-full flex justify-between items-center">
  <Tooltip.Root positioning={{ placement: 'bottom' }} openDelay={0}>
    <Tooltip.Trigger>
      {#if typeof sName === 'string'}
        <h3
          class="bt-md flex-none underline cursor-help underline-offset-2 decoration-primary"
        >
          {sName}
        </h3>
      {:else}
        {@render sName()}
      {/if}
    </Tooltip.Trigger>
    <Portal>
      <Tooltip.Positioner>
        <Tooltip.Content>
          <p
            class="max-w-sm bg-neutral p-1 border border-neutral-fg text-sm z-50"
          >
            {sDesc}
          </p>
        </Tooltip.Content>
      </Tooltip.Positioner>
    </Portal>
  </Tooltip.Root>

  {@render children()}
</div>
