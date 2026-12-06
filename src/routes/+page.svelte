<script lang="ts">
  import Button from '#lib/components/ui/Button.svelte';
  import TabNavigation from '#c/ui/TabNavigation.svelte';
  import Live from '#c/Live.svelte';
  import Player from '#c/views/Player.svelte';
  import Clips from '#c/views/Clips.svelte';
  import { Appstate } from '#lib/appstate.svelte.ts';
  import { areq } from '#r/client.ts';
  import { startRecordingReq, stopRecordingReq } from '#r/reqs.ts';
  import Settings from '#c/views/Settings.svelte';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { Portal } from '@ark-ui/svelte/portal';
  import { X } from '@lucide/svelte';
  import { Tour, useTour, type TourStepDetails } from '@ark-ui/svelte/tour';

  console.log('Initializing...');
  const initResult = await Appstate.init();

  const appState = initResult.match({
    ok: (value) => {
      toaster.success('App initialized!', {});
      return value;
    },
    err: (error) => {
      console.error({ message: error.message, cause: error.cause });
      throw error;
    },
  });

  const ready = appState.ready;
  let view = $state('clips');

  async function handleStopReq() {
    console.log('Stopping rec...');
    const result = (await areq(stopRecordingReq)).unwrap();
    console.log(result);
  }

  async function handleStartReq() {
    console.log('Starting rec...');
    const result = (await areq(startRecordingReq)).unwrap();
    console.log(result);
  }

  const steps: TourStepDetails[] = [
    {
      id: 'welcome',
      type: 'dialog',
      title: 'Welcome to Cleaver!',
      description:
        'This super-short tour will take you through the essentials for cleaving some clips.',
      actions: [{ label: 'Begin Tour', action: 'next' }],
    },
    {
      id: 'rectoggle',
      type: 'tooltip',
      title: 'Starting & Stopping Recording',
      description:
        "This button will start a background recording if there's not one in-progress, or will stop the recording if there is one.",
      target: () => document.querySelector<HTMLButtonElement>('#rectoggle'),
      actions: [
        { label: 'Back', action: 'prev' },
        { label: 'Next', action: 'next' },
      ],
    },
    {
      // ! TODO: Show demo recording & highlight cleaver icon
      id: 'recviewing',
      type: 'tooltip',
      title: 'Your live recording',
      description:
        'Your live recording lives under this tab, where you can view any portion of it & pull clips from any desired length of it. You can do that via the Cleaver icon!',
      target: () => document.querySelector<HTMLElement>('#recordings'),
      actions: [
        { label: 'Back', action: 'prev' },
        { label: 'Next', action: 'next' },
      ],
    },
    {
      // ! TODO: Also highlight the 3-dots
      id: 'clipviewing',
      type: 'tooltip',
      title: 'Clips',
      description: 'Any clips you create will be viewable here in this tab. ',
      target: () => document.querySelector<HTMLElement>('#clips'),
      actions: [
        { label: 'Back', action: 'prev' },
        { label: 'Next', action: 'next' },
      ],
    },
    {
      id: 'settingsviewing',
      type: 'tooltip',
      title: 'Settings',
      description:
        'Here you can change various settings for the both the app & recording. Note that some settings will restart the recording.\n Hotkeys for clipping, clip duration, recording quality, etc...',
      target: () => document.querySelector<HTMLElement>('#settings'),
      actions: [
        { label: 'Back', action: 'prev' },
        { label: 'Next', action: 'next' },
      ],
    },
    {
      id: 'complete',
      type: 'dialog',
      title: 'Get cleaving!',
      description: "That's the gist of things, time to get cleaving!",
      actions: [{ label: 'Finish', action: 'dismiss' }],
    },
  ];

  const tour = useTour({ steps, spotlightRadius: 0 });
</script>

{#snippet timelineLabel()}
  Recordings <Live />
{/snippet}

<main
  class="size-full h-dvh grid grid-cols-1 grid-rows-[75px_1fr_55px] justify-center pt-4 relative"
>
  <TabNavigation
    bind:value={view}
    tabs={[
      { value: 'recordings', label: timelineLabel },
      { value: 'clips', label: 'Clips' },
      { value: 'settings', label: 'Settings' },
    ]}
    rootClass="w-full nav-border flex items-center py-6 bg-stone-900"
    listClass="[&>:not([data-state=checked])]:hover:drop-shadow-lg [&>:not([data-state=checked])]:hover:drop-shadow-primary transition-drop-shadow duration-500 ease-in-out relative isolate flex justify-evenly gap-0.5 flex-row w-full"
    triggerClass="h-18 m6x11-lg relative"
  />
  <div class="flex flex-col gap-4 mt-4 overflow-auto">
    {#if ready}
      {#if view === 'recordings'}
        <Player />
      {:else if view === 'clips'}
        {#key Appstate.clipsRevision}
          <Clips />
        {/key}
      {:else if view === 'settings'}
        <Settings />
      {/if}
    {/if}
  </div>
  <div
    class="size-full flex flex-row justify-evenly items-center border-t border-t-primary"
  >
    <!-- * Same ID as they will never exist at the same time -->
    {#if Appstate.isLive}
      <Button id="rectoggle" onclick={handleStopReq}>Stop Recording</Button>
    {:else}
      <Button id="rectoggle" onclick={handleStartReq}>Start Recording</Button>
    {/if}
  </div>
  <Button
    onclick={() => tour().start()}
    color="info"
    class="bt absolute bottom-2 right-2"
  >
    ?
  </Button>
  <Tour.Root {tour}>
    <Portal>
      <Tour.Backdrop class="z-40 bg-info-darker/60" />
      <Tour.Spotlight />
      <Tour.Positioner
        class="z-50 [--tour-z-index:50] data-[type=dialog]:fixed data-[type=dialog]:inset-0 data-[type=dialog]:flex data-[type=dialog]:items-center data-[type=dialog]:justify-center"
      >
        <Tour.Content
          class="group relative z-50 flex w-80 flex-col gap-2 border-2 border-info-dark bg-neutral p-4 outline-0 data-[type=dialog]:w-100"
        >
          <Tour.Arrow
            class="[--arrow-background:var(--color-neutral)] [--arrow-size:10px]"
          >
            <Tour.ArrowTip class="border-t-2 border-l-2 border-info-dark" />
          </Tour.Arrow>
          <Tour.CloseTrigger
            class="absolute top-2 right-2 inline-flex size-6 cursor-pointer items-center justify-center transition-colors hover:bg-info/50"
          >
            <X class="size-4" />
          </Tour.CloseTrigger>
          <Tour.Title
            class="pr-6 [font-family:var(--m6)] text-[18px] text-info group-data-[type=dialog]:text-[36px]"
          />
          <Tour.Description
            class="whitespace-pre-line text-sm leading-relaxed text-neutral-fg"
          />
          <Tour.Control class="flex items-center justify-between">
            <Tour.ProgressText class="text-xs text-neutral-fg opacity-70" />
            <div class="flex gap-2">
              <Tour.Actions>
                {#snippet children(actions)}
                  {#each actions() as action (action.label)}
                    <Tour.ActionTrigger
                      {action}
                      class="pix-border pix-border-info bt inline-flex h-fit cursor-pointer items-center justify-center px-4 py-2 transition-transform hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:grayscale"
                    />
                  {/each}
                {/snippet}
              </Tour.Actions>
            </div>
          </Tour.Control>
        </Tour.Content>
      </Tour.Positioner>
    </Portal>
  </Tour.Root>
</main>
