<script lang="ts">
  import { appLocalDataDir, join } from '@tauri-apps/api/path';
  import { convertFileSrc } from '@tauri-apps/api/core';
  import { BaseDirectory, mkdir, writeFile } from '@tauri-apps/plugin-fs';
  import { createListCollection, Select } from '@ark-ui/svelte';
  import { Portal } from '@ark-ui/svelte/portal';
  import { AudioLines, ChevronsUpDown, FileUp, X } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import Button from '#lib/components/ui/Button.svelte';
  import Volume from '#lib/components/ui/Volume.svelte';
  import { Appstate } from '#lib/appstate.svelte.ts';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { ClipSfxChoices, type ClipSfx } from '#lib/types.ts';
  import { FileUpload } from '@ark-ui/svelte/file-upload';

  let open = $state(false);
  let vol = $state(0);
  let saving = $state(false);
  let uploadError = $state<string | null>(null);

  let usingCustomSfx = $derived(
    Appstate.settings.appSettings.clipSfx === 'custom',
  );
  let selectedSfxValues = $derived([Appstate.settings.appSettings.clipSfx]);
  let customSfxPath = $derived(Appstate.settings.appSettings.customClipSfxPath);
  let customSfxSrc = $derived(
    usingCustomSfx && customSfxPath ? convertFileSrc(customSfxPath) : null,
  );

  const sfxChoices = createListCollection({
    items: [
      ...ClipSfxChoices.map((value) => ({
        label: `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`,
        value,
      })),
      { label: 'Custom', value: 'custom' },
      { label: 'None', value: 'none' },
    ],
  });

  function playSfx(e: MouseEvent, value: (typeof ClipSfxChoices)[number]) {
    e.stopPropagation();
    const actual = `/clip-sfx/${value}.mp3`;
    console.log(`Playing ${actual} at ${vol}`);
    const sound = new Audio(actual);
    sound.volume = vol;
    void sound.play();
  }

  function playCustomSfx(e: MouseEvent) {
    e.stopPropagation();
    const actual = customSfxSrc;
    if (!actual) return;

    const sound = new Audio(actual);
    sound.volume = vol;
    void sound.play();
  }

  function isClipSfxChoice(value: string): value is ClipSfx {
    return (
      value === 'custom' ||
      value === 'none' ||
      (ClipSfxChoices as readonly string[]).includes(value)
    );
  }

  async function handleSfxChange({ value }: { value: string[] }) {
    const choice = value[0];
    if (!choice || !isClipSfxChoice(choice)) return;

    saving = true;
    try {
      const saved = await Appstate.setClipSfx(choice, customSfxPath);
      if (saved.isErr()) {
        toaster.error('Could not save Clip SFX settings', {
          body: saved.error.message,
        });
      }
    } finally {
      open = false;
      saving = false;
    }
  }

  function getAudioExtension(file: File): string {
    const extension = file.name.match(/\.([a-z0-9]{1,10})$/i)?.[1];
    if (extension) return extension.toLowerCase();

    const extensionByMimeType: Record<string, string> = {
      'audio/aac': 'aac',
      'audio/flac': 'flac',
      'audio/mp4': 'm4a',
      'audio/mpeg': 'mp3',
      'audio/ogg': 'ogg',
      'audio/wav': 'wav',
      'audio/webm': 'webm',
      'audio/x-aiff': 'aiff',
      'audio/x-m4a': 'm4a',
      'audio/x-wav': 'wav',
    };
    const mimeExtension = extensionByMimeType[file.type.toLowerCase()];
    if (mimeExtension) return mimeExtension;

    throw new Error(
      'Could not determine the audio file extension. Choose a file with a recognized audio extension.',
    );
  }

  async function handleFileAccept({ files }: { files: File[] }) {
    const file = files[0];
    if (!file) return;

    saving = true;
    uploadError = null;
    try {
      const fileName = `custom.${getAudioExtension(file)}`;
      const relativePath = await join('clip-sfx', fileName);
      const localDataPath = await appLocalDataDir();
      const storedPath = await join(localDataPath, 'clip-sfx', fileName);

      await mkdir('clip-sfx', {
        baseDir: BaseDirectory.AppLocalData,
        recursive: true,
      });
      await writeFile(relativePath, new Uint8Array(await file.arrayBuffer()), {
        baseDir: BaseDirectory.AppLocalData,
      });

      const saved = await Appstate.setClipSfx('custom', storedPath);
      if (saved.isErr()) {
        uploadError = `The audio file was written, but the setting could not be saved: ${saved.error.message}`;
        toaster.error('Could not save Clip SFX settings', {
          body: saved.error.message,
        });
        return;
      }

      toaster.success('Custom Clip SFX saved', {
        body: `Using ${fileName}.`,
      });
    } catch (error) {
      uploadError =
        error instanceof Error
          ? error.message
          : 'Could not save the audio file.';
      toaster.error('Could not save custom Clip SFX', {
        body: uploadError,
      });
    } finally {
      saving = false;
    }
  }

  async function removeCustomSfx() {
    if (Appstate.settings.appSettings.clipSfx !== 'custom') return;

    saving = true;
    try {
      const saved = await Appstate.setClipSfx('none', null);
      if (saved.isErr()) {
        toaster.error('Could not remove custom Clip SFX', {
          body: saved.error.message,
        });
      }
    } finally {
      saving = false;
    }
  }

  function getFileErrorMessage(error: string): string {
    const messages: Record<string, string> = {
      FILE_EXISTS: 'This file is already selected.',
      FILE_INVALID: 'This file could not be read.',
      FILE_INVALID_TYPE: 'Choose an audio file.',
      FILE_TOO_LARGE: 'This audio file is too large.',
      FILE_TOO_SMALL: 'This audio file is too small.',
      TOO_MANY_FILES: 'Only one audio file can be selected.',
    };
    return messages[error] ?? error.replaceAll('_', ' ').toLowerCase();
  }

  onMount(() => {
    const savedVol = localStorage.getItem('clip-sfx-volume');
    const volNum = savedVol ? parseFloat(savedVol) : NaN;
    if (!isNaN(volNum)) vol = volNum;

    function hideOnScroll() {
      if (open) open = false;
    }

    const cont = document.getElementById('appsettings');
    if (!cont) return;

    cont.addEventListener('scroll', hideOnScroll);
    return () => {
      cont.removeEventListener('scroll', hideOnScroll);
    };
  });
</script>

<div class="w-full flex-1 flex justify-end items-center">
  <div class="grid w-3/4 grid-cols-2 gap-x-2 gap-y-2">
    <div class="col-span-2 flex items-center justify-center gap-4">
      <h4 class="m6x11">Clip SFX Volume</h4>
      <Volume bind:vol vname="clip-sfx-volume" />
    </div>

    <div
      class={[
        'min-w-0 transition-[filter] duration-150 ease-linear',
        usingCustomSfx && 'brightness-50',
      ]}
    >
      <Select.Root
        {open}
        value={selectedSfxValues}
        collection={sfxChoices}
        disabled={saving}
        onOpenChange={({ open: nextOpen }) => (open = nextOpen)}
        onValueChange={handleSfxChange}
        onPointerDownOutside={() => (open = false)}
        onInteractOutside={() => (open = false)}
      >
        <Select.Label class="m6x11 pointer-events-none">
          Clip SFX Choice
        </Select.Label>
        <Select.Control
          class="relative flex items-center border border-primary bg-neutral transition-[filter] duration-150 ease-linear hover:brightness-125"
        >
          <Select.Trigger
            class="bt z-10 flex w-full items-center justify-between gap-2 px-2 py-2.5"
          >
            <Select.ValueText
              placeholder={usingCustomSfx ? 'Custom audio in use' : 'Select'}
            />
          </Select.Trigger>
          <Select.Indicator
            class="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 items-center justify-center"
          >
            <ChevronsUpDown class="ico-pxl" size={24} />
          </Select.Indicator>
        </Select.Control>
        <Portal>
          <Select.Positioner>
            <Select.Content
              class="z-10 flex max-h-[25vh] min-w-(--reference-width) flex-col gap-1 overflow-y-auto border border-neutral-fg bg-primary-darker p-1 shadow-xl shadow-primary-darker/50 outline-none"
            >
              <Select.ItemGroup class="flex flex-col">
                <Select.ItemGroupLabel
                  class="m6x11-md leading-8 text-accent/75"
                >
                  SFX Choices
                </Select.ItemGroupLabel>
                {#each sfxChoices.items as sfx (sfx.value)}
                  <Select.Item
                    class="group relative flex items-center justify-between gap-2 p-2 leading-4 bt data-[state=checked]:text-accent"
                    item={sfx}
                  >
                    <Select.ItemText class="relative">
                      {sfx.label}
                      {#if sfx.value !== 'none' && sfx.value !== 'custom'}
                        <Button
                          class="absolute top-1/2 left-full z-10 ml-2 -translate-y-1/2 opacity-0 group-hover:opacity-100"
                          color="accent"
                          size="sm"
                          onclick={(e) =>
                            playSfx(
                              e,
                              sfx.value as (typeof ClipSfxChoices)[number],
                            )}
                        >
                          Play
                        </Button>
                      {/if}
                    </Select.ItemText>
                    <Select.ItemIndicator class="ml-auto text-success">
                      ✓
                    </Select.ItemIndicator>
                  </Select.Item>
                {/each}
              </Select.ItemGroup>
            </Select.Content>
          </Select.Positioner>
        </Portal>
        <Select.HiddenSelect />
      </Select.Root>
    </div>

    <div
      class={[
        'min-w-0 transition-[filter] duration-150 ease-linear',
        !usingCustomSfx && 'brightness-50',
      ]}
    >
      <FileUpload.Root
        maxFiles={1}
        accept="audio/*"
        disabled={saving}
        onFileAccept={handleFileAccept}
        class="flex flex-col gap-2"
      >
        <FileUpload.Label class="m6x11">Custom SFX Upload</FileUpload.Label>
        <FileUpload.Dropzone
          class="bt flex min-h-24 w-full flex-col items-center justify-center gap-2 border-2 border-dashed border-primary p-3 text-center transition-colors data-dragging:border-accent data-dragging:bg-primary/20"
        >
          <FileUp size={32} />
          <span class="text-sm">Click here or drop an audio file</span>
        </FileUpload.Dropzone>

        <FileUpload.Context>
          {#snippet render(context)}
            {#if context().acceptedFiles.length > 0}
              <FileUpload.ItemGroup type="accepted" class="flex flex-col gap-1">
                {#each context().acceptedFiles as file (`${file.name}-${file.size}-${file.lastModified}`)}
                  <FileUpload.Item
                    {file}
                    class="flex min-w-0 items-center gap-2 border border-success/60 bg-success/10 p-2"
                  >
                    <FileUpload.ItemPreview
                      type="audio/*"
                      class="flex size-8 shrink-0 items-center justify-center text-success"
                    >
                      <AudioLines size={20} />
                    </FileUpload.ItemPreview>
                    <div class="flex min-w-0 flex-1 flex-col">
                      <FileUpload.ItemName class="truncate text-sm" />
                      <FileUpload.ItemSizeText
                        class="text-xs text-neutral-fg/70"
                      />
                    </div>
                    <FileUpload.ItemDeleteTrigger
                      class="shrink-0 text-xs text-error hover:underline"
                      onclick={removeCustomSfx}
                    >
                      Remove
                    </FileUpload.ItemDeleteTrigger>
                  </FileUpload.Item>
                {/each}
              </FileUpload.ItemGroup>
            {/if}

            {#if context().rejectedFiles.length > 0}
              <FileUpload.ItemGroup type="rejected" class="flex flex-col gap-1">
                {#each context().rejectedFiles as rejection (`${rejection.file.name}-${rejection.file.size}-${rejection.file.lastModified}`)}
                  <FileUpload.Item
                    file={rejection.file}
                    class="flex min-w-0 items-start gap-2 border border-error/60 bg-error/10 p-2 text-error"
                  >
                    <FileUpload.ItemPreview
                      type="audio/*"
                      class="flex size-8 shrink-0 items-center justify-center"
                    >
                      <AudioLines size={20} />
                    </FileUpload.ItemPreview>
                    <FileUpload.ItemPreview
                      type=".*"
                      class="flex size-8 shrink-0 items-center justify-center"
                    >
                      <X size={20} />
                    </FileUpload.ItemPreview>
                    <div class="flex min-w-0 flex-1 flex-col">
                      <FileUpload.ItemName class="truncate text-sm" />
                      <FileUpload.ItemSizeText class="text-xs" />
                      <div class="mt-1 text-xs">
                        {#each rejection.errors as error (error)}
                          <p>{getFileErrorMessage(error)}</p>
                        {/each}
                      </div>
                    </div>
                    <FileUpload.ItemDeleteTrigger
                      class="shrink-0 text-xs hover:underline"
                    >
                      Dismiss
                    </FileUpload.ItemDeleteTrigger>
                  </FileUpload.Item>
                {/each}
              </FileUpload.ItemGroup>
            {/if}
          {/snippet}
        </FileUpload.Context>

        {#if uploadError}
          <p class="text-xs text-error">{uploadError}</p>
        {/if}

        {#if usingCustomSfx}
          <div
            class="flex flex-col gap-2 border border-accent/60 bg-neutral/70 p-2"
          >
            {#if customSfxSrc}
              <div class="flex items-center gap-2 text-sm text-accent">
                <AudioLines size={18} />
                <span>Current custom audio</span>
              </div>
              <Button color="accent" size="sm" onclick={playCustomSfx}>
                Play
              </Button>
            {:else}
              <p class="text-sm text-warn">
                Choose an audio file to use a custom clip sound.
              </p>
            {/if}
          </div>
        {/if}

        <FileUpload.HiddenInput />
      </FileUpload.Root>
    </div>
  </div>
</div>
