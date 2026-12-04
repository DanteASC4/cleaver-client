<script lang="ts">
  import { toaster } from '#lib/toaster.svelte.ts';
  import type { MessageLevels } from '#lib/types.ts';
  import Button from '../ui/Button.svelte';

  // async function coreStatusReq() {
  //   console.log('Requesting core status...');
  //   const status = await areq(statusReq);
  //   status.tap(console.log);
  // }
  //
  // async function settingsGetReq() {
  //   const getsettings = await areq(getSettingsReq);
  //   getsettings.tap(console.log);
  // }

  const testToast = (l: MessageLevels, lifetime?: number): undefined => {
    console.log(`Requested a ${l} toast`);
    switch (l) {
      case 'neutral':
        toaster.toast('Test Toast', {
          body: `This should be showing a ${l} toast.`,
          lifetime,
        });
        break;
      case 'info':
        toaster.info('Test Toast', {
          body: `This should be showing a ${l} toast.`,
          lifetime,
        });
        break;
      case 'warning':
        toaster.warn('Test Toast', {
          body: `This should be showing a ${l} toast.`,
          lifetime,
        });
        break;
      case 'error':
        toaster.error('Test Toast', {
          body: `This should be showing a ${l} toast.`,
          lifetime,
        });
        break;
      case 'success':
        toaster.success('Test Toast', {
          body: `This should be showing a ${l} toast.`,
          lifetime,
        });
        break;
      default:
        break;
    }
  };
</script>

<div class="flex flex-row flex-wrap p-2 gap-x-1">
  <Button onclick={() => testToast('neutral')}>Neutral Toast</Button>
  <Button onclick={() => testToast('info')}>Info Toast</Button>
  <Button onclick={() => testToast('warning')}>Warning Toast</Button>
  <Button onclick={() => testToast('error')}>Error Toast</Button>
  <Button onclick={() => testToast('success')}>Success Toast</Button>
</div>

<!-- <Button onclick={coreStatusReq}>Core Status</Button> -->
<!-- <Button onclick={settingsGetReq}>Settings Get</Button> -->
