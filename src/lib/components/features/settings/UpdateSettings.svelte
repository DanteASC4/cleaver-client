<script lang="ts">
  import Button from '#lib/components/ui/Button.svelte';
  import SettingsRow from './SettingsRow.svelte';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { invoke } from '@tauri-apps/api/core';
  import { relaunch } from '@tauri-apps/plugin-process';
  import { check } from '@tauri-apps/plugin-updater';

  type AvailableUpdate = NonNullable<Awaited<ReturnType<typeof check>>>;

  let availableUpdate = $state<AvailableUpdate | null>(null);
  let status = $state<'idle' | 'checking' | 'downloading' | 'installing'>(
    'idle',
  );

  async function checkForUpdates() {
    if (status !== 'idle') return;

    status = 'checking';
    availableUpdate = null;

    try {
      availableUpdate = await check();

      if (!availableUpdate) {
        toaster.toast({
          title: 'You’re up to date',
          body: 'No newer version was found.',
          level: 'success',
        });
        return;
      }

      toaster.toast({
        title: `Version ${availableUpdate.version} is available`,
        body: 'Select Install to download and apply it.',
        level: 'info',
        lifetime: 5000,
      });
    } catch (error) {
      console.error('Could not check for updates:', error);
      toaster.toast({
        title: 'Could not check for updates',
        body: 'The release feed could not be reached. For alpha builds, run the latest setup file shared with you.',
        level: 'warning',
        lifetime: 6000,
      });
    } finally {
      status = 'idle';
    }
  }

  async function installUpdate() {
    if (!availableUpdate || status !== 'idle') return;

    let coreStopAttempted = false;
    status = 'downloading';

    try {
      await availableUpdate.download();

      status = 'installing';
      coreStopAttempted = true;
      await invoke('core_stop_for_update');
      await availableUpdate.install();
      // On Windows, install() exits the app, so relaunch() only runs elsewhere.
      await relaunch();
    } catch (error) {
      console.error('Could not install update:', error);
      if (coreStopAttempted) {
        await invoke('core_ensure_running').catch((restartError) => {
          console.error('Could not restart the recording core:', restartError);
        });
      }
      toaster.toast({
        title: 'Could not install update',
        body: error instanceof Error ? error.message : String(error),
        level: 'error',
        lifetime: 6000,
      });
    } finally {
      status = 'idle';
    }
  }
</script>

<SettingsRow
  sName="Software Updates"
  sDesc="Check for a signed update. Installing stops any active recording first. Alpha installers can also be updated by running the latest setup file."
>
  <Button
    color="accent"
    disabled={status !== 'idle'}
    onclick={availableUpdate ? installUpdate : checkForUpdates}
  >
    {#if status === 'checking'}
      Checking…
    {:else if status === 'downloading'}
      Downloading…
    {:else if status === 'installing'}
      Installing…
    {:else if availableUpdate}
      Install v{availableUpdate.version}
    {:else}
      Check for updates
    {/if}
  </Button>
</SettingsRow>
