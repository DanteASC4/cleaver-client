<script lang="ts">
  import Button from '#lib/components/ui/Button.svelte';
  import { Appstate } from '#lib/appstate.svelte.ts';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { useHotkeyRecorder } from '@ark-ui/svelte/hotkeys';
  import { Tooltip } from '@ark-ui/svelte/tooltip';
  import { RotateCcw } from '@lucide/svelte';
  import { AutoLayout, createLayout } from 'animejs';
  import { onMount } from 'svelte';

  type HotkeyManProps = {
    binding: string;
    action: string;
    defaultKeybind: string;
  };

  let { binding, action, defaultKeybind }: HotkeyManProps = $props();
  let updating = $state(false);

  /*
    TODO
    - Maybe disable until done saving?
  */
  let layout: null | AutoLayout = null;
  const id = $props.id();

  function showDisplay() {
    if (!layout) {
      console.warn('[show] Could not get layout!');
      return;
    }

    layout.update(({ root }) => {
      root.querySelector('.recording-disp')?.classList.toggle('hidden');
    });
  }

  function hideDisplay() {
    if (!layout) {
      console.warn('[hide] Could not get layout!');
      return;
    }

    layout.update(({ root }) => {
      root.querySelector('.recording-disp')?.classList.toggle('hidden');
    });
  }

  // ? Apparently tauri does this internally, as when registering something like `Control+F1` it gives back `control+F1`
  const normalizeModifiers = (v: string) => {
    if (v.includes('Control')) v = v.replace('Control', 'control');
    if (v.includes('Shift')) v = v.replace('Shift', 'shift');
    if (v.includes('Alt')) v = v.replace('Alt', 'alt');
    if (v.includes('Meta')) v = v.replace('Meta', 'meta');
    return v;
  };

  const recorder = useHotkeyRecorder({
    onRecord: async (hk) => {
      console.log('---');
      console.log(hk.value);
      console.log(normalizeModifiers(hk.value));
      //! TODO: Give a toast if this fails, as I didn't get one when the shortcut regex failed
      const res = await Appstate.registerHotkey(
        normalizeModifiers(hk.value),
        action,
      );

      if (!res.bound) {
        toaster.toast({
          title: 'Failed to create shortcut!',
          level: 'error',
        });
        console.error(res.message);
        return;
      }

      const saved = await Appstate.saveCurrentSettings();
      if (saved) {
        toaster.toast({
          title: 'Keybinding set',
          body: 'Keybinding updated & saved!',
          level: 'success',
        });
      }
    },
    onCancel: () => {
      toaster.toast({
        title: 'Keybinding update cancelled.',
        level: 'info',
      });
      hideDisplay();
    },
    onClear: () => {
      toaster.toast({
        title: 'Cleared in-progress keybinding so far',
        level: 'info',
      });
      hideDisplay();
    },
  });

  let disableBtn = $derived(updating || recorder.state().recording);

  const beginRec = () => {
    recorder.start();
    showDisplay();
  };

  async function resetToDefaultBinding() {
    const res = await Appstate.registerHotkey(defaultKeybind, action);

    if (!res.bound) {
      toaster.toast({
        title: 'Failed reset Keybinding!',
        body: `Unable to revert action ${action} to default shortcut`,
        level: 'error',
      });
      console.error(res.message);
      return;
    }

    const saved = await Appstate.saveCurrentSettings();
    if (saved) {
      toaster.toast({
        title: 'Keybinding reset',
        body: 'Keybinding reverted back to default & saved!',
        level: 'success',
      });
    }
  }

  onMount(() => {
    const l = createLayout(`#${id}`, {
      leaveTo: {
        scale: 0,
      },
    });
    if (l) layout = l;
  });
</script>

{#key Appstate.settings.appSettings}
  <div
    class="relative w-104 bg-neutral border border-e-neutral-fg flex flex-col justify-evenly items-center h-50"
  >
    <!-- Not sure what this tool tip would say that wouldn't be redundant. Leaving in case I get feedback that it would be useful -->
    <div class="absolute bottom-2 right-2 flex flex-row space-x-px">
      <Tooltip.Root
        closeDelay={0}
        openDelay={0}
        positioning={{ placement: 'left-end' }}
      >
        <Tooltip.Trigger class="size-8 bt border border-indigo-700 ">
          ?
        </Tooltip.Trigger>
        <Tooltip.Positioner>
          <Tooltip.Arrow>
            <Tooltip.ArrowTip />
          </Tooltip.Arrow>
          <Tooltip.Content class="bg-stone-700 p-2">
            While recording:
            <br />
            <kbd>Esc</kbd> to cancel
            <br />
            <kbd>Backspace</kbd> to clear
          </Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip.Root>
      <button
        onclick={resetToDefaultBinding}
        class="size-8 bt border border-indigo-700 inline-flex justify-center items-center p-1"
      >
        <RotateCcw class="stroke-neutral-fg" />
      </button>
    </div>

    <div {id} class="flex justify-center items-center">
      <Button
        class="cursor-pointer disabled:brightness-150"
        disabled={disableBtn}
        onclick={beginRec}
      >
        {#if recorder.state().recording}
          Recording <span class="text-lg ml-1 -mb-px text-red-500/50">⏺ </span>
        {:else}
          Click to record
        {/if}
      </Button>
      <div
        class="recording-disp hidden border border-accent bg-stone-600 px-2 py-0.5 mx-2"
      >
        {recorder.state().value?.value ?? 'Press a key'}
      </div>
    </div>

    <div class="flex flex-col justify-center items-center text-center">
      <h4 class="bt-md font-light">Bound To</h4>
      {#if binding}
        <kbd class="bt-md">{binding}</kbd>
      {:else}
        <span class="italic">Nothing yet</span>
      {/if}
    </div>
  </div>
{/key}
