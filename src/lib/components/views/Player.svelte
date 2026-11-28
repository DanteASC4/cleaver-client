<script lang="ts">
  import PlayPause from '#lib/components/ui/PlayPause.svelte';
  import Volume from '#lib/components/ui/Volume.svelte';
  import AnimIcon from '#lib/components/ui/AnimIcon.svelte';
  import Button from '#lib/components/ui/Button.svelte';
  import { formatSeconds } from '#u/fmt.ts';
  import { toaster } from '#lib/toaster.svelte.ts';
  import { areq } from '#r/client.ts';
  import { invoke } from '@tauri-apps/api/core';
  import { CoreLoader } from '#r/player-loader.ts';
  import {
    clipReq,
    playbackManifestReq,
    type ClipExportArgs,
  } from '#r/reqs.ts';
  import { Format } from '@ark-ui/svelte/format';
  import { Slider, type SliderValueChangeDetails } from '@ark-ui/svelte';
  import { Portal } from '@ark-ui/svelte/portal';
  import { Tooltip } from '@ark-ui/svelte/tooltip';
  import { MediaPlayer, type DvrWindow, type MediaPlayerClass } from 'dashjs';
  import { ArrowLeftToLine, ArrowRightToLine, VideoOff } from '@lucide/svelte';
  import type { Attachment } from 'svelte/attachments';
  import { clamp, retry } from 'radashi';
  import { onMount } from 'svelte';
  import { DEMO_PLAYER } from '$app/env/public';
  import TriangleDown from '../ui/TriangleDown.svelte';

  const MANIFEST_URL = 'cleaver://core/manifest.mpd';
  const LIVE_DELAY_FRAGMENT_COUNT = 3;
  const LIVE_SYNC_INTERVAL_MS = 1000;
  const TICK_MAJOR_STEPS = [5, 10, 30, 60, 120, 300, 600, 1800, 3600];
  const TICK_MAX_MAJOR_TICKS = 10;
  const TICK_MINOR_PER_MAJOR = 5;
  const PLAYER_DEMO_WINDOW_SECONDS = 1800;
  const PLAYER_DEMO_START_SECONDS = 300;

  type SliderPreview = {
    date: Date;
    left: number;
    loading: boolean;
    time: number;
    src: string | null;
  };

  type TickMark = {
    value: number;
    major: boolean;
  };

  function getTickMarks(duration: number): TickMark[] {
    if (duration <= 0) return [];

    const major =
      TICK_MAJOR_STEPS.find(
        (step) => duration / step <= TICK_MAX_MAJOR_TICKS,
      ) ?? TICK_MAJOR_STEPS[TICK_MAJOR_STEPS.length - 1];
    const minor = major / TICK_MINOR_PER_MAJOR;
    const marks: TickMark[] = [];

    for (let value = 0; value <= duration; value += minor) {
      marks.push({ value, major: value % major === 0 });
    }

    return marks;
  }

  let videoElement = $state<HTMLVideoElement>();
  let player: MediaPlayerClass | undefined;
  let pWindow = $state<DvrWindow | null>(null);
  let thumb = $state(0);
  let manifestReady = $state(false);
  let demoMode = $state(false);
  let sliderPreview = $state<SliderPreview | null>(null);
  let vol = $state(1);
  let isPlaying = $state(false);
  let showVideo = $state(false);
  let seeking = $state(false);
  let trimming = $state(false);
  let trimInProgress = $state(false);
  let trimStart = $state(0);
  let trimEnd = $state(0);
  let previewTimer: number | undefined;
  let previewRequestId = 0;
  let previewObjectUrl: string | undefined;
  let previewThumbnailKey: string | undefined;
  let windowDuration = $derived(
    pWindow ? Math.max(0, pWindow.end - pWindow.start) : 0,
  );
  let trimDuration = $derived(Math.max(0, trimEnd - trimStart));
  let markers = $derived(getTickMarks(windowDuration));
  let sliderValue = $derived(trimming ? [trimStart, trimEnd] : [thumb]);
  let canExportTrim = $derived(
    pWindow !== null &&
      !trimInProgress &&
      Number.isFinite(trimStart) &&
      Number.isFinite(trimDuration) &&
      trimStart >= 0 &&
      trimDuration > 0 &&
      trimEnd <= windowDuration,
  );

  function syncPlaybackState(
    video: HTMLVideoElement,
    activePlayer: MediaPlayerClass,
  ) {
    isPlaying = !video.paused;

    try {
      const nextWindow = activePlayer.getDvrWindow();
      if (
        !Number.isFinite(nextWindow.start) ||
        !Number.isFinite(nextWindow.end) ||
        nextWindow.end <= nextWindow.start
      ) {
        return;
      }

      if (
        pWindow?.start !== nextWindow.start ||
        pWindow?.end !== nextWindow.end
      ) {
        pWindow = nextWindow;
      }

      const duration = nextWindow.end - nextWindow.start;
      if (trimming) {
        trimStart = clamp(trimStart, 0, duration);
        trimEnd = clamp(trimEnd, trimStart, duration);
      }

      if (seeking) return;

      thumb =
        showVideo && Number.isFinite(video.currentTime)
          ? clamp(video.currentTime - nextWindow.start, 0, duration)
          : duration;
    } catch {
      // dash.js has no DVR window until it has initialized the live stream.
    }
  }

  function getThumbnailId(url: string) {
    try {
      const path = new URL(url, MANIFEST_URL).pathname;
      const prefix = '/v1/playback/thumbnail/';
      return path.startsWith(prefix)
        ? decodeURIComponent(path.slice(prefix.length))
        : null;
    } catch {
      return null;
    }
  }

  function handleSliderPointerMove(event: PointerEvent) {
    if (!pWindow || windowDuration <= 0) return;

    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (rect.width <= 0) return;

    const offset = clamp(event.clientX - rect.left, 0, rect.width);
    const time = (offset / rect.width) * windowDuration;
    const previewHalfWidth = Math.min(80, rect.width / 2);
    const date = Number.isFinite(pWindow.startAsUtc)
      ? new Date((pWindow.startAsUtc + time) * 1000)
      : new Date(Date.now() - (windowDuration - time) * 1000);

    sliderPreview = {
      date,
      left: clamp(offset, previewHalfWidth, rect.width - previewHalfWidth),
      loading: !demoMode && player !== undefined,
      time,
      src: null,
    };

    const requestId = ++previewRequestId;
    if (previewTimer !== undefined) window.clearTimeout(previewTimer);
    if (demoMode || !player) return;

    previewTimer = window.setTimeout(() => {
      previewTimer = undefined;
      const activePlayer = player;
      if (!activePlayer) return;

      activePlayer.provideThumbnail(time, (thumbnail) => {
        if (requestId !== previewRequestId) return;
        if (!thumbnail) {
          if (sliderPreview) sliderPreview.loading = false;
          return;
        }

        const id = getThumbnailId(thumbnail.url);
        if (!id) {
          if (sliderPreview) sliderPreview.loading = false;
          return;
        }

        const key = `${thumbnail.url}:${thumbnail.x}:${thumbnail.y}`;
        if (key === previewThumbnailKey && previewObjectUrl) {
          if (sliderPreview) {
            sliderPreview.src = previewObjectUrl;
            sliderPreview.loading = false;
          }
          return;
        }

        void invoke<ArrayBuffer>('playback_thumbnail', { id })
          .then((data) => {
            const src = URL.createObjectURL(
              new Blob([data], { type: 'image/webp' }),
            );
            if (requestId !== previewRequestId) {
              URL.revokeObjectURL(src);
              return;
            }

            if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = src;
            previewThumbnailKey = key;
            if (sliderPreview) {
              sliderPreview.src = src;
              sliderPreview.loading = false;
            }
          })
          .catch((error: unknown) => {
            if (requestId === previewRequestId) {
              if (sliderPreview) sliderPreview.loading = false;
              console.warn('[dash-player] thumbnail preview failed', error);
            }
          });
      });
    }, 100);
  }

  function clearSliderPreview() {
    previewRequestId += 1;
    if (previewTimer !== undefined) {
      window.clearTimeout(previewTimer);
      previewTimer = undefined;
    }
    sliderPreview = null;
  }

  function getSliderValues(details: SliderValueChangeDetails) {
    const values = details.value;
    if (!Array.isArray(values)) {
      console.error('Unexpected playback slider value!');
      console.warn(details);
      return null;
    }

    return values;
  }

  function handleValueChange(details: SliderValueChangeDetails) {
    const values = getSliderValues(details);
    if (values === null || trimInProgress) return;

    seeking = true;

    if (trimming && values.length === 2) {
      trimStart = clamp(values[0], 0, windowDuration);
      trimEnd = clamp(values[1], trimStart, windowDuration);
      return;
    }

    if (!trimming && values.length === 1) {
      thumb = clamp(values[0], 0, windowDuration);
      return;
    }

    console.error('Unexpected number of playback slider values!', details);
  }

  function handleValueChangeEnd(details: SliderValueChangeDetails) {
    seeking = false;
    const values = getSliderValues(details);

    if (values === null || windowDuration <= 0) return;

    if (trimming && values.length === 2) {
      trimStart = clamp(values[0], 0, windowDuration);
      trimEnd = clamp(values[1], trimStart, windowDuration);
      player?.seek(trimStart);
      return;
    }

    if (!trimming && values.length === 1) {
      void startPlaybackAt(clamp(values[0], 0, windowDuration));
      return;
    }

    console.error('Unexpected number of playback slider values!', details);
  }

  async function playVideo() {
    const video = videoElement;
    if (!video) return false;

    try {
      await video.play();
      isPlaying = !video.paused;
      return true;
    } catch (error) {
      console.error('[dash-player] play request failed', error);
      return false;
    }
  }

  async function startPlaybackAt(position: number) {
    thumb = position;
    showVideo = true;
    if (!player) return false;

    player.seek(position);
    return playVideo();
  }

  function getLivePosition() {
    const targetDelay = player?.getTargetLiveDelay() ?? 0;
    const liveDelay = Number.isFinite(targetDelay) ? targetDelay : 0;
    return Math.max(0, windowDuration - liveDelay);
  }

  async function togglePlayback() {
    if (trimInProgress) return false;

    if (demoMode) {
      if (isPlaying) {
        isPlaying = false;
      } else {
        showVideo = true;
        isPlaying = true;
      }
      return true;
    }

    if (!showVideo) {
      if (!pWindow) return false;
      return startPlaybackAt(getLivePosition());
    }

    const video = videoElement;
    if (!video) return false;

    if (video.paused) return playVideo();

    video.pause();
    isPlaying = false;
    return true;
  }

  function resumeLive() {
    if (trimInProgress) return;

    videoElement?.pause();
    showVideo = false;
    trimming = false;
    isPlaying = false;
    thumb = windowDuration;
  }

  function toggleTrimming() {
    if (trimInProgress || !showVideo || !pWindow || windowDuration <= 0) {
      return;
    }

    if (!trimming) {
      trimStart = 0;
      trimEnd = windowDuration;
    }

    trimming = !trimming;
  }

  async function exportTrim() {
    if (!pWindow || !canExportTrim) return;

    if (demoMode) {
      toaster.toast({
        title: 'Player demo mode',
        body: 'Clip export is disabled in the simulated player.',
        level: 'info',
      });
      return;
    }

    const startSeconds = pWindow.start + trimStart;
    const durationSeconds = trimEnd - trimStart;
    const payload: ClipExportArgs = {
      startSeconds,
      endSeconds: startSeconds + durationSeconds,
    };

    trimInProgress = true;
    try {
      const result = await areq(clipReq, { body: payload });
      if (result.isErr()) {
        toaster.toast({
          title: 'Could not export clip',
          body: result.error.message,
          level: 'error',
        });
        return;
      }

      toaster.toast({
        title: 'Clip exported',
        body: `${result.value.title} is ready in the Clips view.`,
        level: 'success',
      });
      trimming = false;
    } finally {
      trimInProgress = false;
    }
  }

  const playerHandler: Attachment<HTMLVideoElement> = (ve) => {
    console.log('[dash-player] starting player');
    videoElement = ve;
    const activePlayer = MediaPlayer().create();
    player = activePlayer;

    const syncState = () => syncPlaybackState(ve, activePlayer);
    const videoEvents = [
      'loadedmetadata',
      'durationchange',
      'timeupdate',
      'progress',
      'seeked',
      'play',
      'playing',
      'pause',
      'ended',
    ] as const;
    const dashEvents = [
      MediaPlayer.events.MANIFEST_LOADED,
      MediaPlayer.events.STREAM_UPDATED,
    ] as const;

    for (const eventName of videoEvents) {
      ve.addEventListener(eventName, syncState);
    }

    for (const eventName of dashEvents) {
      activePlayer.on(eventName, syncState);
    }

    activePlayer.extend('URLLoader', CoreLoader as unknown as object, false);
    activePlayer.updateSettings({
      streaming: {
        timeShiftBuffer: {
          calcFromSegmentTimeline: true,
          fallbackToSegmentTimeline: true,
        },
        delay: {
          liveDelayFragmentCount: LIVE_DELAY_FRAGMENT_COUNT,
        },
        // Keep watched moments at 1x instead of catching up to live.
        liveCatchup: {
          enabled: false,
        },
        // Without this, the live window doesn't refresh until playback starts.
        scheduling: {
          scheduleWhilePaused: true,
        },
      },
    });
    activePlayer.on('error', (e) => {
      console.log('player.error');
      console.error(e);
    });
    activePlayer.on('playbackError', (e) => {
      console.log('player.playbackError');
      console.error(e);
    });
    activePlayer.on('playbackNotAllowed', (e) => {
      console.warn('[dash-player] playback was not allowed', e);
    });
    activePlayer.on('log', console.log);
    activePlayer.initialize(ve, MANIFEST_URL, false);
    syncState();
    const syncTimer = window.setInterval(syncState, LIVE_SYNC_INTERVAL_MS);

    return () => {
      window.clearInterval(syncTimer);

      for (const eventName of videoEvents) {
        ve.removeEventListener(eventName, syncState);
      }

      for (const eventName of dashEvents) {
        activePlayer.off(eventName, syncState);
      }

      activePlayer.destroy();
      if (player === activePlayer) player = undefined;
      if (videoElement === ve) videoElement = undefined;
    };
  };

  async function manifestReadyCheck() {
    const resp = await areq(playbackManifestReq);
    const manifest = resp.unwrap('Invalid service response!');
    if (!manifest.includes('<MPD')) throw new Error('MPD is not ready yet');

    manifestReady = true;
  }

  onMount(() => {
    const controller = new AbortController();
    const cleanup = () => {
      controller.abort();
      previewRequestId += 1;
      if (previewTimer !== undefined) {
        window.clearTimeout(previewTimer);
        previewTimer = undefined;
      }
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = undefined;
      }
    };

    const savedVolume = localStorage.getItem('volume');
    if (savedVolume !== null) {
      const parsedVolume = Number.parseFloat(savedVolume);
      if (Number.isFinite(parsedVolume)) vol = clamp(parsedVolume, 0, 1);
    }

    // if (import.meta.env.DEV && DEMO_PLAYER) {
    //   demoMode = true;
    //   manifestReady = true;
    //   const demoStartAsUtc = Date.now() / 1000 - PLAYER_DEMO_WINDOW_SECONDS;
    //   pWindow = {
    //     start: 0,
    //     end: PLAYER_DEMO_WINDOW_SECONDS,
    //     startAsUtc: demoStartAsUtc,
    //     endAsUtc: demoStartAsUtc + PLAYER_DEMO_WINDOW_SECONDS,
    //     size: PLAYER_DEMO_WINDOW_SECONDS,
    //   };
    //   thumb = PLAYER_DEMO_WINDOW_SECONDS - 6;
    //   isPlaying = true;
    //
    //   const demoTimer = window.setInterval(() => {
    //     if (!isPlaying || seeking || trimming || windowDuration <= 0) return;
    //
    //     if (!showVideo) {
    //       thumb = Math.max(0, windowDuration - 6);
    //       return;
    //     }
    //
    //     thumb = thumb + 0.25 >= windowDuration ? 0 : thumb + 0.25;
    //   }, 250);
    //
    //   return () => {
    //     cleanup();
    //     window.clearInterval(demoTimer);
    //   };
    // }

    retry(
      { times: Infinity, delay: 500, signal: controller.signal },
      manifestReadyCheck,
    ).catch((error: unknown) => {
      if (!controller.signal.aborted) console.error(error);
    });

    return cleanup;
  });
</script>

<div class="size-full @container flex flex-col self-center px-4 pt-2">
  <div class="w-full h-auto min-h-64">
    <div class="w-full px-20 max-w-[100cqw]">
      {#if windowDuration > 0}
        <Slider.Root
          onValueChange={handleValueChange}
          onValueChangeEnd={handleValueChangeEnd}
          min={0}
          max={windowDuration}
          step={0.1}
          value={sliderValue}
          disabled={trimInProgress}
          class="w-full flex flex-col pix-bg-accent pt-2 pb-1 mt-8 mb-4"
          thumbAlignment="center"
          thumbCollisionBehavior={trimming ? 'push' : 'none'}
        >
          {#if trimming && pWindow}
            <div class="flex justify-between mt-2 mb-4 bt-md tabular-nums">
              <Slider.Label>
                {formatSeconds(pWindow.start + trimStart)}
              </Slider.Label>
              <span>{formatSeconds(trimDuration)} selected</span>
              <Slider.Label>
                {formatSeconds(pWindow.start + trimEnd)}
              </Slider.Label>
            </div>
          {:else}
            <Slider.Label class="sr-only">Playback position</Slider.Label>
          {/if}
          <div
            class="relative w-full"
            role="group"
            aria-label="Playback seekbar"
            onpointermove={handleSliderPointerMove}
            onpointerleave={clearSliderPreview}
          >
            {#if sliderPreview}
              <div
                class="pointer-events-none absolute top-full z-20 mt-2 -translate-x-1/2"
                style:left={`${sliderPreview.left}px`}
                aria-hidden="true"
              >
                <div
                  class="w-40 aspect-video overflow-hidden border-2 border-accent-dark bg-black"
                >
                  {#if sliderPreview.src}
                    <img
                      src={sliderPreview.src}
                      alt=""
                      class="size-full object-cover"
                    />
                  {:else}
                    <div
                      class="flex size-full items-center justify-center text-xs text-primary"
                    >
                      {demoMode
                        ? 'Preview unavailable in demo'
                        : sliderPreview.loading
                          ? 'Loading preview…'
                          : 'No preview available'}
                    </div>
                  {/if}
                </div>
                <div
                  class="border-x-2 border-b-2 border-accent-dark bg-neutral px-2 py-1 text-center text-xs"
                >
                  <Format.RelativeTime value={sliderPreview.date} />
                </div>
              </div>
            {/if}
            <Slider.Control class="relative flex items-center h-5">
              <Slider.Track
                class="flex-1 bg-primary-dark rounded-full h-2.5 overflow-hidden"
              >
                <Slider.Range class="h-full bg-primary rounded-full" />
              </Slider.Track>
              <Slider.Thumb
                index={0}
                class="flex **:stroke-accent {trimming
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
                <Slider.Thumb
                  index={1}
                  class="flex **:stroke-accent *:size-full items-center justify-center size-6 active:scale-150 transition-transform duration-250 ease-in-out outline-none -ml-1 translate-x-1/2"
                >
                  <Slider.HiddenInput />
                  <ArrowLeftToLine strokeWidth={2} />
                </Slider.Thumb>
              {/if}
            </Slider.Control>
            <Slider.MarkerGroup class="h-8 *:text-primary/90">
              {#each markers as mark (mark.value)}
                <Slider.Marker value={mark.value}>
                  {#if mark.major}
                    <span class="flex flex-col items-center">
                      |
                      <span class="bt tabular-nums">
                        {formatSeconds(mark.value)}
                      </span>
                    </span>
                  {:else}
                    <span>•</span>
                  {/if}
                </Slider.Marker>
              {/each}
            </Slider.MarkerGroup>
          </div>
        </Slider.Root>
      {/if}
    </div>

    {#if demoMode}
      <div
        class="w-full aspect-video flex flex-col items-center justify-center border-2 border-primary-dark bg-black text-primary"
      >
        <div class="bt-md">Player demo mode</div>
        <div class="text-sm">No recording or video source is loaded.</div>
      </div>
    {:else if manifestReady}
      <video
        {@attach playerHandler}
        width="1280"
        height="720"
        volume={vol}
        class={['border-2 border-primary-dark', !showVideo && 'hidden']}
      ></video>
    {:else}
      <div
        class="w-full aspect-video flex flex-col items-center justify-center gap-3 border-2 border-primary-dark bg-black text-primary"
        role="status"
        aria-live="polite"
      >
        <VideoOff class="size-12 text-primary/60" strokeWidth={1.5} />
        <div class="text-center">
          <div class="bt-md">No recording in progress</div>
          <div class="mt-1 text-sm text-primary/70">
            Live video will be viewable here once recording starts.
          </div>
        </div>
      </div>
    {/if}

    <div class="w-full px-20 max-w-[100cqw]">
      <div
        class="w-full flex flex-row justify-start items-center space-x-4 mb-6 mt-4"
      >
        <div class="bt-md tabular-nums">
          {formatSeconds(thumb)} / {formatSeconds(windowDuration)}
        </div>
        {#if manifestReady}
          <PlayPause click={togglePlayback} playing={isPlaying} />
          <Volume bind:vol />
        {/if}
        <Tooltip.Root closeDelay={0} openDelay={0}>
          <Tooltip.Trigger>
            <button
              disabled={!pWindow || !showVideo || trimInProgress}
              aria-label={trimming
                ? 'Cancel clip selection'
                : 'Select clip range'}
              onclick={toggleTrimming}
              class="disabled:cursor-not-allowed disabled:grayscale"
            >
              <AnimIcon icon="chop" />
            </button>
          </Tooltip.Trigger>
          <Portal>
            <Tooltip.Positioner>
              <Tooltip.Content
                class="bg-stone-700 p-2 border-2 border-accent-dark"
              >
                {trimming
                  ? 'Cancel clip selection'
                  : 'Cut a clip from the recording'}
              </Tooltip.Content>
            </Tooltip.Positioner>
          </Portal>
        </Tooltip.Root>
        {#if trimming}
          <Button disabled={!canExportTrim} onclick={exportTrim}>
            {trimInProgress ? 'Exporting…' : 'Export selection'}
          </Button>
        {/if}
        {#if showVideo}
          <Button
            class="ml-auto"
            disabled={trimInProgress}
            onclick={resumeLive}
          >
            Resume live
          </Button>
        {/if}
      </div>
    </div>
  </div>
</div>
