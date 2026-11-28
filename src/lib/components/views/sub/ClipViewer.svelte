<script lang="ts">
  import PlayPause from '#lib/components/ui/PlayPause.svelte';
  import Volume from '#lib/components/ui/Volume.svelte';
  import type { ClipPayload } from '#lib/types.ts';
  import { reportVideoError, VideoPlayError } from '#u/errors.ts';
  import { formatSeconds } from '#u/fmt.ts';
  import { Slider, type SliderValueChangeDetails } from '@ark-ui/svelte/slider';
  import { ArrowLeftToLine, ArrowRightToLine, X } from '@lucide/svelte';
  import { convertFileSrc } from '@tauri-apps/api/core';
  import { Result, type Result as ResultType } from 'better-result';
  import type { ClassValue } from 'svelte/elements';
  import { onDestroy, onMount, tick } from 'svelte';
  import AnimIcon from '#lib/components/ui/AnimIcon.svelte';
  import { Tooltip } from '@ark-ui/svelte/tooltip';
  import { Portal } from '@ark-ui/svelte/portal';
  import Button from '#lib/components/ui/Button.svelte';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { areq } from '#r/client.ts';
  import { clipTrimReq, copyClipToClipboardReq } from '#r/reqs.ts';
  import TriangleDown from '#lib/components/ui/TriangleDown.svelte';

  type ClipViewerProps = {
    clip: ClipPayload;
    onClose: () => void;
  };

  type PendingSeekPreview = {
    time: number;
    localX: number;
    trackWidth: number;
  };

  type SeekPreview = {
    left: number;
    width: number;
    height: number;
  };

  const SEEK_PREVIEW_WIDTH = 256;
  const SEEK_PREVIEW_THROTTLE_MS = 100;

  let { clip, onClose }: ClipViewerProps = $props();

  let vol = $state(0);
  let vid = $state<HTMLVideoElement>();
  let previewVideo = $state<HTMLVideoElement>();
  let ready = $state(false);
  let vidDuration = $state(0);
  let trimming = $state(false);
  let copying = $state(false);
  let trimInProgress = $state(false);
  let videoMounted = $state(true);

  let playbackTime = $state(0);
  let start = $state(0);
  let end = $state(100);
  let seekPreview = $state<SeekPreview | null>(null);
  let pendingSeekPreview: PendingSeekPreview | null = null;
  let seekPreviewTimer: number | undefined;
  let previewErrorLogged = false;

  let sliderValue = $derived(trimming ? [start, end] : [playbackTime]);

  let markers = $derived.by(() => {
    const marks = [0];
    if (vidDuration === 0) return marks;

    for (let i = 1; i < vidDuration + 1; i++) {
      marks.push(i);
    }

    return marks;
  });

  function oncanplay() {
    ready = true;
  }

  function ontimeupdate() {
    if (vid) playbackTime = vid.currentTime;
  }

  function handleMetadata() {
    if (!vid) return;

    hideSeekPreview();
    previewErrorLogged = false;
    vidDuration = vid.duration;
    end = vid.duration;
  }

  function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
  }

  function hideSeekPreview() {
    pendingSeekPreview = null;
    seekPreview = null;
    if (seekPreviewTimer !== undefined) {
      window.clearTimeout(seekPreviewTimer);
      seekPreviewTimer = undefined;
    }
  }

  // Keep preview seeks isolated from the video the user is watching.
  function updateSeekPreviewFrame() {
    const video = previewVideo;
    const request = pendingSeekPreview;
    if (!video || !request || trimInProgress || previewErrorLogged) return;
    if (video.readyState < HTMLMediaElement.HAVE_METADATA || video.seeking)
      return;

    if (Math.abs(video.currentTime - request.time) > 0.05) {
      try {
        video.currentTime = request.time;
      } catch (error) {
        reportSeekPreviewError(error);
      }
      return;
    }

    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

    const width = Math.min(
      SEEK_PREVIEW_WIDTH,
      video.videoWidth,
      request.trackWidth,
    );
    if (width <= 0 || video.videoHeight <= 0) return;

    const height = Math.round((width * video.videoHeight) / video.videoWidth);
    const halfWidth = Math.min(width / 2, request.trackWidth / 2);
    const left = clamp(
      request.localX,
      halfWidth,
      request.trackWidth - halfWidth,
    );

    seekPreview = { left, width, height };
    pendingSeekPreview = null;
  }

  function scheduleSeekPreviewUpdate() {
    if (!pendingSeekPreview || seekPreviewTimer !== undefined) return;

    seekPreviewTimer = window.setTimeout(() => {
      seekPreviewTimer = undefined;
      updateSeekPreviewFrame();
    }, SEEK_PREVIEW_THROTTLE_MS);
  }

  function handleSeekbarPointerMove(event: PointerEvent) {
    if (
      !ready ||
      !Number.isFinite(vidDuration) ||
      vidDuration <= 0 ||
      trimInProgress ||
      previewErrorLogged
    ) {
      return;
    }

    const seekbar = event.currentTarget;
    if (!(seekbar instanceof HTMLElement)) return;

    const bounds = seekbar.getBoundingClientRect();
    if (bounds.width <= 0) return;

    const localX = clamp(event.clientX - bounds.left, 0, bounds.width);
    const ratio = localX / bounds.width;
    const maxTime = Math.max(0, vidDuration - 0.05);
    const minTime = Math.min(0.1, maxTime);
    const time = clamp(ratio * maxTime, minTime, maxTime);
    pendingSeekPreview = { time, localX, trackWidth: bounds.width };
    seekPreview = null;

    if (
      previewVideo &&
      !previewVideo.seeking &&
      previewVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      Math.abs(previewVideo.currentTime - time) <= 0.05
    ) {
      updateSeekPreviewFrame();
      return;
    }

    scheduleSeekPreviewUpdate();
  }

  function reportSeekPreviewError(error: unknown) {
    if (previewErrorLogged) return;

    previewErrorLogged = true;
    hideSeekPreview();
    console.warn('[clip-viewer] seek preview failed', error);
  }

  function handlePreviewVideoError() {
    reportSeekPreviewError(previewVideo?.error ?? 'Unknown video error');
  }

  function toggleTrimming() {
    trimming = !trimming;
  }

  async function copyClipToClipboard() {
    if (copying || trimInProgress) return;

    copying = true;
    try {
      const result = await areq(copyClipToClipboardReq, {
        body: { path: clip.path },
      });

      if (result.isErr()) {
        toaster.toast({
          title: 'Could not copy clip',
          body: result.error.message,
          level: 'error',
        });
        return;
      }

      toaster.toast({
        title: 'Clip copied',
        body: 'Paste the video file into another app.',
        level: 'success',
      });
    } finally {
      copying = false;
    }
  }

  async function trimClip() {
    if (!ready || trimInProgress) return;

    const trimStart = start;
    const trimDuration = end - start;
    if (
      !Number.isFinite(trimStart) ||
      !Number.isFinite(trimDuration) ||
      trimStart < 0 ||
      trimDuration <= 0
    ) {
      toaster.toast({
        title: 'Invalid trim range',
        body: 'Choose an end time after the start time.',
        level: 'error',
      });
      return;
    }

    vid?.pause();
    hideSeekPreview();
    trimInProgress = true;
    ready = false;
    videoMounted = false;

    try {
      // Release the video file before the core replaces it, especially on Windows.
      await tick();

      const result = await areq(clipTrimReq, {
        body: {
          path: clip.path,
          from: trimStart,
          to: trimDuration,
        },
      });

      if (result.isErr()) {
        toaster.toast({
          title: 'Could not trim clip',
          body: result.error.message,
          level: 'error',
        });
        return;
      }

      playbackTime = 0;
      start = 0;
      end = 0;
      vidDuration = 0;
      trimming = false;
      toaster.toast({
        title: 'Clip trimmed',
        body: 'The original clip was replaced with the trimmed version.',
        level: 'success',
      });
    } finally {
      videoMounted = true;
      trimInProgress = false;
    }
  }

  const thumbsV2: ClassValue =
    'flex **:stroke-accent *:size-full items-center justify-center size-6 active:scale-150 transition-transform duration-250 ease-in-out outline-none';

  function handleValueChange(details: SliderValueChangeDetails) {
    const vals = details.value;

    if (!Array.isArray(vals)) {
      console.error('Unknown details from slider change!');
      console.warn(details);
      return;
    }

    if (!vid || trimInProgress) return;

    if (!trimming && vals.length === 1) {
      playbackTime = vals[0];
      vid.currentTime = playbackTime;
      return;
    } else if (trimming && vals.length === 2) {
      start = vals[0];
      end = vals[1];
      vid.currentTime = start;
      return;
    }

    console.error('Incorrect slider values on change!');
    console.warn(details);
  }

  const playpause = async () => {
    const video = vid;
    if (!video || trimInProgress) return false;

    if (video.paused) {
      const playResult: ResultType<void, VideoPlayError> =
        await Result.tryPromise({
          try: () => {
            return video.play();
          },
          catch: (cause) =>
            new VideoPlayError({
              cause,
              message: 'Failed to play video',
            }),
        });

      await playResult.tapErrorAsync(reportVideoError);
      if (playResult.status === 'error') return false;
      return true;
    } else {
      video.pause();
      return true;
    }
  };

  onMount(() => {
    const savedVol = localStorage.getItem('volume');
    const volNum = savedVol ? parseFloat(savedVol) : NaN;
    if (!isNaN(volNum)) vol = volNum;
  });

  onDestroy(hideSeekPreview);
</script>

<div class="size-full @container flex items-center flex-col mb-6">
  {#if videoMounted}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video
      bind:this={vid}
      src={convertFileSrc(clip.path)}
      onloadedmetadata={handleMetadata}
      {oncanplay}
      {ontimeupdate}
      volume={vol}
      class="aspect-video w-[85cqw] p-2 drop-shadow-xl drop-shadow-primary-dark/75"
    >
    </video>
  {:else}
    <div
      class="aspect-video w-[85cqw] p-2 flex items-center justify-center drop-shadow-xl drop-shadow-primary-dark/75"
    >
      Trimming clip…
    </div>
  {/if}
  <div class="w-full px-20 max-w-[100cqw]">
    <div
      class="w-full flex flex-row justify-start items-center space-x-4 mb-6 mt-4"
    >
      <div class="bt-md">
        {formatSeconds(playbackTime)} / {formatSeconds(vidDuration)}
      </div>
      <PlayPause click={playpause} />
      <Volume bind:vol />
      <Button
        color="secondary"
        disabled={copying || trimInProgress}
        onclick={copyClipToClipboard}
      >
        {#if !copying}
          Copy
        {:else}
          Copying
        {/if}
      </Button>
      <Tooltip.Root closeDelay={0} openDelay={0}>
        <Tooltip.Trigger>
          <button
            class="purp"
            disabled={trimInProgress}
            onclick={toggleTrimming}
          >
            <AnimIcon icon="chop" />
          </button>
        </Tooltip.Trigger>
        <Portal>
          <Tooltip.Positioner>
            <Tooltip.Content
              class="bg-stone-700 p-2 border-2 border-accent-dark"
            >
              Trim the clip!
            </Tooltip.Content>
          </Tooltip.Positioner>
        </Portal>
      </Tooltip.Root>

      {#if trimming}
        <Button
          disabled={!ready || trimInProgress || end <= start}
          onclick={trimClip}
        >
          {trimInProgress ? 'Trimming…' : 'Trim!'}
        </Button>
      {/if}
      <Button
        class="ml-auto"
        disabled={trimInProgress}
        onclick={onClose}
        aria-label="Close clip viewer"
      >
        <X />
      </Button>
    </div>
    {#if ready}
      <Slider.Root
        onValueChange={handleValueChange}
        min={0}
        max={vidDuration}
        step={0.01}
        value={sliderValue}
        class="w-full flex flex-col pix-bg-accent pt-2 pb-1 px-8 mb-4"
        thumbAlignment="center"
        thumbCollisionBehavior={trimming ? 'push' : 'none'}
        disabled={trimInProgress}
      >
        {#if trimming}
          <div class="flex justify-between mt-2 mb-4 bt-md">
            <Slider.Label>
              {formatSeconds(start)}
            </Slider.Label>
            <Slider.Label>
              {formatSeconds(end)}
            </Slider.Label>
          </div>
        {/if}
        <Slider.Control
          class="relative flex items-center h-5"
          onpointermove={handleSeekbarPointerMove}
          onpointerleave={hideSeekPreview}
        >
          <Slider.Track
            class="flex-1 bg-primary-dark rounded-full h-2.5 overflow-hidden"
          >
            <Slider.Range class="h-full bg-primary rounded-full" />
          </Slider.Track>
          <Slider.Thumb
            index={0}
            class="flex  **:stroke-accent {trimming
              ? '-ml-2'
              : '*:-mt-7.5'} *:size-full items-center justify-center size-6 active:scale-150 transition-transform duration-250 ease-in-out outline-none"
          >
            <Slider.HiddenInput />
            {#if trimming}
              <ArrowRightToLine strokeWidth={2} />
            {:else}
              <TriangleDown color="accent" />
            {/if}
          </Slider.Thumb>
          {#if trimming}
            <Slider.Thumb index={1} class="{thumbsV2} -ml-1 translate-x-1/2">
              <Slider.HiddenInput />
              <ArrowLeftToLine strokeWidth={2} />
            </Slider.Thumb>
            <!-- <Slider.Thumb index={2} class="{thumbsV2} -mr-2"> -->
            <!--   <Slider.HiddenInput value={end} /> -->
            <!--   <ArrowLeftToLine strokeWidth={2} /> -->
            <!-- </Slider.Thumb> -->
          {/if}
          <video
            bind:this={previewVideo}
            src={convertFileSrc(clip.path)}
            preload="metadata"
            muted
            playsinline
            aria-hidden="true"
            tabindex="-1"
            class="pointer-events-none absolute bottom-full z-20 mb-2 -translate-x-1/2 border border-primary-dark bg-black shadow-xl"
            style={seekPreview
              ? `left: ${seekPreview.left}px; width: ${seekPreview.width}px; height: ${seekPreview.height}px; opacity: 1;`
              : 'left: 0; width: 1px; height: 1px; opacity: 0;'}
            onloadedmetadata={scheduleSeekPreviewUpdate}
            onloadeddata={updateSeekPreviewFrame}
            onseeked={updateSeekPreviewFrame}
            onerror={handlePreviewVideoError}
          ></video>
        </Slider.Control>
        <Slider.MarkerGroup
          class="flex flex-row justify-between *:text-primary/90 pt-1"
        >
          {#key vidDuration}
            {#each markers as mark (mark)}
              <Slider.Marker value={mark}>
                {#if mark % 5 === 0}
                  <span class="flex flex-col justify-center items-center">
                    |
                    <br />
                    <span class="text-center bt"> {mark} </span>
                  </span>
                {:else}
                  <span class="flex flex-col justify-start items-center">
                    •
                  </span>
                {/if}
              </Slider.Marker>
            {/each}
          {/key}
        </Slider.MarkerGroup>
      </Slider.Root>
    {/if}
  </div>
</div>
