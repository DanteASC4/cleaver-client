<script lang="ts">
  import Button from '#lib/components/ui/Button.svelte';
  import HDivider from '#lib/components/ui/HDivider.svelte';
  import NumInput from '#lib/components/ui/NumInput.svelte';
  import { Appstate } from '#lib/appstate.svelte.ts';
  import { toaster } from '#lib/toaster.svelte.ts';
  import SelectList from '#lib/components/ui/SelectList.svelte';
  import { createListCollection } from '@ark-ui/svelte/listbox';
  import SettingsRow from './SettingsRow.svelte';
  import SettingsWrapper from './SettingsWrapper.svelte';

  let encoderChoice = $state(Appstate.settings.recordingSettings.encoder);
  let qualityChoice = $state(Appstate.settings.recordingSettings.quality);
  let frameRate = $state(Appstate.settings.recordingSettings.framerate);
  let recordDur = $state(Appstate.settings.recordingSettings.record_duration);
  let clipDur = $state(Appstate.settings.recordingSettings.clip_duration);
  let applying = $state(false);

  let needsSaving = $derived(
    encoderChoice !== Appstate.settings.recordingSettings.encoder ||
      qualityChoice !== Appstate.settings.recordingSettings.quality ||
      frameRate !== Appstate.settings.recordingSettings.framerate ||
      recordDur !== Appstate.settings.recordingSettings.record_duration ||
      clipDur !== Appstate.settings.recordingSettings.clip_duration,
  );

  async function applySettings() {
    if (applying || !needsSaving) return;

    applying = true;
    try {
      const recordingSettings = {
        encoder: encoderChoice,
        quality: qualityChoice,
        framerate: frameRate,
        record_duration: Math.round(recordDur),
        generate_thumbnails:
          Appstate.settings.recordingSettings.generate_thumbnails,
        clip_duration: Math.round(clipDur),
      };
      const current = Appstate.settings.recordingSettings;
      const restartsRecording =
        recordingSettings.encoder !== current.encoder ||
        recordingSettings.quality !== current.quality ||
        recordingSettings.framerate !== current.framerate ||
        recordingSettings.record_duration !== current.record_duration ||
        recordingSettings.generate_thumbnails !== current.generate_thumbnails;
      const result = await Appstate.applyRecordingSettings(recordingSettings);

      if (result.isErr()) {
        const localSaveFailed = result.error._tag === 'SettingsSaveError';
        toaster.toast({
          title: localSaveFailed
            ? 'Settings applied but could not be saved locally'
            : 'Failed to apply recording settings',
          body: result.error.message,
          level: 'error',
        });
        console.error(result.error);
        return;
      }

      recordDur = recordingSettings.record_duration;
      clipDur = recordingSettings.clip_duration;
      toaster.toast({
        title: 'Recording settings applied',
        body: restartsRecording
          ? 'Settings are saved. If a recording was active, it was restarted with them.'
          : 'Settings are saved. Any active recording keeps running.',
        level: 'success',
      });
    } finally {
      applying = false;
    }
  }

  const qualityOptionsList = createListCollection({
    items: [
      { label: 'Low', value: 'low' },
      { label: 'Medium', value: 'medium' },
      { label: 'High', value: 'high' },
    ],
  });

  const encoderOptionsList = createListCollection({
    items: [
      { label: 'Software (x264)', value: 'libx264' },
      { label: 'NVIDIA NVENC', value: 'nvenc' },
      { label: 'AMD AMF', value: 'amf' },
      { label: 'Intel Quick Sync', value: 'qsv' },
    ],
  });

  const frameRateOptionsList = createListCollection({
    items: [
      { label: '30', value: 30 },
      { label: '60', value: 60 },
    ],
  });

  const quickChoicesForRecordDuration = [
    { label: '10min', value: 600 },
    { label: '30min', value: 1800 },
    { label: '1hr', value: 3600 },
    { label: '2hr', value: 7200 },
    { label: '3hr', value: 10800 },
    { label: '5hr', value: 18000 },
  ];

  const quickChoicesForClipDuration = [
    { label: '30sec', value: 30 },
    { label: '1min', value: 60 },
    { label: '2min', value: 120 },
    { label: '3min', value: 180 },
    { label: '5min', value: 300 },
  ];
</script>

<SettingsWrapper>
  <Button
    class="sticky top-5 disabled:scale-75 disabled:top-0 transition-all"
    color="accent"
    disabled={!needsSaving || applying}
    onclick={applySettings}
  >
    {applying ? 'Applying…' : needsSaving ? 'Save & Apply' : 'No changes'}
    <!-- {applying ? 'Applying…' : 'Save & Apply'} -->
  </Button>
  <div class="flex justify-center py-4"></div>
  <SettingsRow
    sName="Video Encoder"
    sDesc="Hardware encoders require compatible hardware and FFmpeg support."
  >
    <SelectList
      bind:v={encoderChoice}
      label="Video encoder"
      opts={encoderOptionsList}
    />
  </SettingsRow>
  <br />
  <SettingsRow
    sName="Recording Quality"
    sDesc="Video quality for background recording"
  >
    <SelectList
      bind:v={qualityChoice}
      label="Quality preset"
      opts={qualityOptionsList}
    />
  </SettingsRow>
  <br />
  <SettingsRow
    sName="Recording Framerate"
    sDesc="Background recording framerate"
  >
    <SelectList
      bind:v={frameRate}
      label="Frames per second"
      opts={frameRateOptionsList}
    />
  </SettingsRow>
  <HDivider />
  <SettingsRow
    sName="Recording Duration"
    sDesc="Duration for the background recording. When reached the tail end of the recording will be dropped in favor of new footage."
  >
    <NumInput
      bind:v={recordDur}
      label="In minutes - default: 30min"
      step={1}
      min={10}
      max={450}
      quickChoices={quickChoicesForRecordDuration}
      defaultV={recordDur / 60}
      customUpdateV={(n) => n * 60}
    />
  </SettingsRow>
  <br />
  <SettingsRow
    sName="Clip Duration"
    sDesc="Duration for clips when using the clip hotkey"
  >
    <NumInput
      bind:v={clipDur}
      label="In seconds - default: 60s"
      step={1}
      min={10}
      max={600}
      defaultV={clipDur}
      quickChoices={quickChoicesForClipDuration}
    />
  </SettingsRow>
</SettingsWrapper>
