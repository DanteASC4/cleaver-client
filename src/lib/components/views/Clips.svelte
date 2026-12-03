<script lang="ts">
  import type { ClipPayload } from '#lib/types.ts';
  import { areq } from '#r/client.ts';
  import { Format } from '@ark-ui/svelte/format';
  import { clipDeleteReq, clipRenameReq, getClipsReq } from '#r/reqs.ts';
  import { onDestroy, onMount } from 'svelte';
  import { join, localDataDir, sep } from '@tauri-apps/api/path';
  import { convertFileSrc } from '@tauri-apps/api/core';
  import { createLayout } from 'animejs';
  import { fly } from 'svelte/transition';
  import { sineInOut } from 'svelte/easing';
  import ClipViewer from './sub/ClipViewer.svelte';
  import { Menu } from '@ark-ui/svelte/menu';
  import { Portal } from '@ark-ui/svelte/portal';
  import { EllipsisVertical } from '@lucide/svelte';
  import { Dialog } from '@ark-ui/svelte/dialog';
  import { mapify } from 'radashi';
  import { dialogStyles } from '#lib/styles/dialog.ts';
  import Button from '../ui/Button.svelte';
  import TextInput from '../ui/TextInput.svelte';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { inView } from '#u/inview.ts';

  //! TODO move to types file
  type ClipsViewAction = 'rename' | 'delete';

  //! TODO - derive list of clips so `convertFileSrc` only run once per clip
  let clips = $state<ClipPayload[]>([]);
  let active = $state<null | ClipPayload>(null);
  let layout: null | ReturnType<typeof createLayout> = null;
  let clipMap = $derived(
    clips.length > 0 ? mapify(clips, (c) => c.id) : new Map(),
  );

  let dopen = $state(false);
  let action: ClipsViewAction = $state('rename');
  let actionClip = $state<null | ClipPayload>(null);
  let triggeredBy = $state<string | null>('');
  let clipNewName = $state('');

  let previewRoot = $state<null | string>(null);
  let hoverId = $state<null | string>(null);
  let hoverFrame = $state(1);
  let hoverTimer: undefined | ReturnType<typeof setInterval>;

  const openActionDialog = (act: ClipsViewAction, tClip: string) => {
    const target = clipMap.has(tClip);
    if (target) {
      actionClip = clipMap.get(tClip);
      action = act;
      dopen = true;
    } else {
      console.error('Something went wrong trying to manage that clip!');
    }
  };

  const closeActionDialog = () => {
    dopen = false;
    actionClip = null;
    clipNewName = '';
  };

  async function showClips() {
    console.log('Getting local clips!');
    const savedclips = (await areq(getClipsReq)).unwrap();
    console.log(savedclips);
    clips = savedclips;
  }

  async function renameClip() {
    if (!actionClip) {
      // ? This should be almost impossible
      toaster.toast({
        level: 'warning',
        title: 'Unable to rename clip',
        body: 'Tried to rename unknown clip',
      });
      return;
    }

    //! TODO: Validate clip name characters (valibot + pass to textinput pattern)
    const result = await areq(clipRenameReq, {
      body: {
        id: actionClip.id,
        title: clipNewName,
      },
    });

    closeActionDialog();

    result.match({
      ok: (v) => {
        const lcl = clips.findIndex((c) => c.id === v.id);
        if (lcl === -1) {
          // ? Should be impossible
          console.warn('Clip updated but not found locally?');
          return;
        }

        clips[lcl].title = v.title;
      },
      err: (e) => {
        console.error(e);
        toaster.toast({ level: 'error', title: 'Rename failed!' });
      },
    });
  }

  async function deleteClip() {
    if (!actionClip) {
      // ? This should be almost impossible
      toaster.toast({
        level: 'warning',
        title: 'Unable to delete clip',
        body: 'Tried to delete an unknown clip',
      });
      return;
    }

    const toDel = actionClip.id;
    const result = await areq(clipDeleteReq, {
      body: {
        id: actionClip.id,
      },
    });

    closeActionDialog();

    result.match({
      ok: () => {
        toaster.toast({ level: 'success', title: 'Clip deleted!' });
        const target = clips.findIndex((c) => c.id === toDel);
        if (target !== -1) {
          clips.splice(target, 1);
        }
      },
      err: (e) => {
        console.error(e);
        toaster.toast({ level: 'error', title: 'Deletion failed!' });
      },
    });
  }

  async function choose(clip: ClipPayload) {
    if (layout === null) return;

    layout
      .update(({ root }) => {
        root.querySelectorAll('.clip-thumbnail.hidden').forEach((thumbnail) => {
          thumbnail.classList.remove('hidden');
        });
        const chosen = root.querySelector(`#${CSS.escape(clip.id)}`);
        chosen?.classList.add('hidden');
      })
      .then(() => {
        active = clip;
      });
  }

  async function closeClipViewer() {
    const revealThumbnails = layout?.update(({ root }) => {
      root.querySelectorAll('.clip-thumbnail.hidden').forEach((thumbnail) => {
        thumbnail.classList.remove('hidden');
      });
    });

    await revealThumbnails;
    active = null;
  }

  async function resolvePreviewRoot() {
    previewRoot = await join(
      await localDataDir(),
      'cleaver-data',
      'clip-thumbnails',
    );
  }

  function previewSrc(clip: ClipPayload, frame: number) {
    if (previewRoot === null) return undefined;
    return convertFileSrc(
      `${previewRoot}${sep()}${clip.id}${sep()}${frame}.webp`,
    );
  }

  function startPreview(clip: ClipPayload) {
    stopPreview();
    if (clip.preview_thumbnail_count < 2) return;
    hoverId = clip.id;
    hoverTimer = setInterval(() => {
      hoverFrame = (hoverFrame % clip.preview_thumbnail_count) + 1;
    }, 500);
  }

  function stopPreview() {
    clearInterval(hoverTimer);
    hoverId = null;
    hoverFrame = 1;
  }

  function layoutHandler(container: HTMLDivElement) {
    layout = createLayout(container, {
      leaveTo: {
        transform: 'scale(0)',
        opacity: 0,
        ease: 'inOut(2)',
        duration: 500,
      },
    });

    return () => {
      console.log('Cleaning up...');
    };
  }

  const warnDialog = dialogStyles({ color: 'warn' });
  const infoDialog = dialogStyles({ color: 'info' });

  onMount(() => {
    showClips();
    resolvePreviewRoot();
  });

  onDestroy(stopPreview);
</script>

<div
  {@attach layoutHandler}
  class="size-full overflow-y-auto flex flex-col justify-start items-center space-y-4 pt-4"
>
  {#if active !== null}
    <div
      transition:fly={{ y: 20, duration: 500, easing: sineInOut }}
      id={active.id}
      class="w-full grow inline-flex flex-col justify-center items-center"
    >
      <ClipViewer clip={active} onClose={closeClipViewer} />
    </div>
  {/if}
  <Menu.Root
    positioning={{ placement: 'left' }}
    onTriggerValueChange={(details) => {
      triggeredBy = details.value;
    }}
  >
    <div
      class="h-full w-[90%] inline-flex flex-row flex-wrap @container justify-around items-center"
    >
      {#each clips as clip (clip.id)}
        <div
          class="clip-thumbnail relative w-[30cqw] my-1"
          transition:fly={{ y: -20, duration: 250 }}
          id={clip.id}
        >
          <button
            type="button"
            class="block w-full"
            onclick={() => choose(clip)}
            onpointerenter={() => startPreview(clip)}
            onpointerleave={stopPreview}
          >
            {#if clip.preview_thumbnail_count > 0}
              <img
                src={previewSrc(clip, hoverId === clip.id ? hoverFrame : 1)}
                alt=""
                class="aspect-video size-full p-2 object-cover"
              />
            {:else}
              <!-- src={convertFileSrc(clip.path)} -->
              <video
                {@attach inView({
                  onEnter: (e) => {
                    if (e instanceof HTMLVideoElement) {
                      e.src = convertFileSrc(clip.path);
                    }
                  },
                  onExit: (e) => {
                    if (e instanceof HTMLVideoElement) {
                      e.src = '';
                    }
                  },
                })}
                class="aspect-video size-full p-2"
              >
              </video>
            {/if}
          </button>
          <Menu.Trigger
            value={clip.id}
            class="top-2 -right-2 text-accent absolute select-none"
          >
            <EllipsisVertical size={18} />
          </Menu.Trigger>
          <div class="bt px-4">
            <div>{clip.title}</div>
            <Format.RelativeTime value={new Date(clip.created_at_ms)} />
          </div>
        </div>
      {/each}
    </div>
    <Portal>
      <Menu.Positioner>
        <Menu.Content
          class="relative flex flex-col p-2 w-32 bg-stone-800 shadow-lg *:transition-transform *:duration-100 *:ease shadow-accent-dark outline-none border border-accent *:cursor-pointer *:hover:bg-accent/10 *:hover:scale-110 space-y-2"
        >
          <Menu.Item
            value="rename"
            onclick={() => openActionDialog('rename', triggeredBy ?? '')}
          >
            Rename
          </Menu.Item>
          <Menu.Item
            value="delete"
            onclick={() => openActionDialog('delete', triggeredBy ?? '')}
          >
            Delete
          </Menu.Item>
        </Menu.Content>
      </Menu.Positioner>
    </Portal>
  </Menu.Root>
</div>

<Dialog.Root bind:open={dopen} role="alertdialog">
  <Portal>
    {#if action === 'delete'}
      <Dialog.Backdrop class={warnDialog.backdrop()} />
      <Dialog.Positioner class={warnDialog.pos()}>
        <Dialog.Content class="{warnDialog.base()} w-72">
          <Dialog.Title class={warnDialog.title()}>Confirm Delete</Dialog.Title>
          <Dialog.CloseTrigger class={warnDialog.closeTrigger()}>
            X
          </Dialog.CloseTrigger>
          <Dialog.Description class={warnDialog.desc()}>
            Are you sure? This action is <i>iireversible!</i>
          </Dialog.Description>
          <div
            class="w-full space-x-1 flex flex-row items-center justify-evenly *:w-[stretch] py-2"
          >
            <Button onclick={deleteClip} color="error">Yes</Button>
            <Button onclick={closeActionDialog}>No</Button>
          </div>
        </Dialog.Content>
      </Dialog.Positioner>
    {:else if action === 'rename'}
      <Dialog.Backdrop class={infoDialog.backdrop()} />
      <Dialog.Positioner class={infoDialog.pos()}>
        <Dialog.Content class="{infoDialog.base()} w-72">
          <Dialog.Title class={infoDialog.title()}>Rename Clip</Dialog.Title>
          <Dialog.CloseTrigger class={infoDialog.closeTrigger()}>
            X
          </Dialog.CloseTrigger>
          <Dialog.Description class={infoDialog.desc()}>
            Alphanumeric only!
            <TextInput bind:value={clipNewName} color="primary" />
          </Dialog.Description>
          <div
            class="w-full space-x-1 flex flex-row items-center justify-evenly *:w-[stretch] py-2"
          >
            <Button onclick={renameClip} color="info">Rename</Button>
            <Button onclick={closeActionDialog}>Cancel</Button>
          </div>
        </Dialog.Content>
      </Dialog.Positioner>
    {/if}
  </Portal>
</Dialog.Root>
