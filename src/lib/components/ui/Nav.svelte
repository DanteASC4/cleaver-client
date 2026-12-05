<script lang="ts">
  import TabNavigation from './TabNavigation.svelte';
  import Live from '../Live.svelte';

  type NavProps = {
    view: string;
  };

  let { view = $bindable() }: NavProps = $props();
</script>

{#snippet timelineLabel()}
  Recordings <Live />
{/snippet}

<TabNavigation
  bind:value={view}
  tabs={[
    { value: 'recordings', label: timelineLabel },
    { value: 'clips', label: 'Clips' },
    { value: 'settings', label: 'Settings' },
  ]}
  rootClass="w-full nav-border flex items-center py-6 bg-stone-900"
  listClass="*:w-64 *:h-18 [&>:not([data-selected])]:hover:drop-shadow-lg [&>:not([data-selected])]:hover:drop-shadow-primary transition-drop-shadow duration-500 ease-in-out relative isolate inline-flex justify-evenly gap-0.5 flex-row w-full"
  triggerClass="m6x11-lg relative"
/>
