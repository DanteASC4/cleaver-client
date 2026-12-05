<script lang="ts">
  import HotkeyMan from './HotkeyMan.svelte';
  import SettingsWrapper from './SettingsWrapper.svelte';
  import SettingsRow from './SettingsRow.svelte';
  import UpdateSettings from './UpdateSettings.svelte';
  import { Appstate } from '#lib/appstate.svelte.ts';
  import { listify } from 'radashi';
  import { getFallback } from 'valibot';
  import {
    ActionsWithGlobalShortcutsSchema,
    type ValidAction,
    type ValidShortcut,
  } from '#lib/types.ts';
  import ClipSfxChooser from './ClipSfxChooser.svelte';

  let defaultBindings = getFallback(ActionsWithGlobalShortcutsSchema);
  const shortcutDescriptions: Record<ValidAction, string> = {
    clip: 'Save a clip from the current recording.',
    recording: 'Toggle the background recording on or off.',
    mark: 'Mark a moment in the current recording.',
  };

  let bindings = $derived(
    listify(Appstate.settings.appSettings.actionsShortcuts, (k, v) => [
      k,
      v,
    ]) as [ValidAction, ValidShortcut][],
  );
</script>

<SettingsWrapper id="appsettings" class="gap-y-2 py-4">
  <UpdateSettings />
  <br />
  <SettingsRow
    sName="Clip Sfx"
    sDesc="Choose a built-in sound, upload your own audio, or set the clip sound to none."
  >
    <ClipSfxChooser />
  </SettingsRow>
  <br />
  {#each bindings as [action, shortcut], i (i)}
    <SettingsRow sDesc={shortcutDescriptions[action]}>
      {#snippet sName()}
        <h3
          class="bt-md underline cursor-help underline-offset-2 decoration-primary"
        >
          Shortcut - <span class="capitalize">{action}</span>
        </h3>
      {/snippet}
      <HotkeyMan
        defaultKeybind={defaultBindings[action]}
        binding={shortcut}
        {action}
      />
    </SettingsRow>
  {/each}
</SettingsWrapper>
