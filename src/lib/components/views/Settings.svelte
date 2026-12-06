<script lang="ts">
  import TabNavigation from '#c/ui/TabNavigation.svelte';
  import AppSettings from '#c/features/settings/AppSettings.svelte';
  import RecordingSettings from '#c/features/settings/RecordingSettings.svelte';
  import Theming from './sub/Theming.svelte';
  import DevPanel from '../features/DevPanel.svelte';

  let settingsView = $state('app');
</script>

<section class="size-full grid grid-cols-1 grid-rows-[80px_1fr]">
  <TabNavigation
    bind:value={settingsView}
    tabs={[
      { value: 'recording', label: 'Recording Settings' },
      { value: 'app', label: 'App Settings' },
      { value: 'theme', label: 'App Theme' },
      // { value: 'dev', label: 'Dev' },
    ]}
    rootClass="w-full flex items-center settings-header py-6 z-[101] bg-stone-900"
    listClass="m6x11-md relative isolate flex justify-evenly gap-0.5 flex-row w-full"
    triggerClass="h-12"
  />
  {#if settingsView === 'recording'}
    <RecordingSettings />
  {:else if settingsView === 'app'}
    <AppSettings />
  {:else if settingsView === 'theme'}
    <Theming />
  {:else if settingsView === 'dev'}
    <DevPanel />
  {/if}
</section>

<style>
  :global(.settings-header) {
    position: relative;
    image-rendering: pixelated;
    &::after {
      content: '';
      position: absolute;
      bottom: -4px;
      left: 0;
      width: 100%;
      height: 16px;
      image-rendering: pixelated;
      background-image: url('/img/dither_bottom.png');
      background-size: 32px 32px;
      background-repeat: repeat-x;
      background-position: center left;
      opacity: 0.65;
      filter: blur(0.25px);
    }
  }
</style>
