import { invoke } from '@tauri-apps/api/core';

const PLAYER_LOADER_DEBUG = false;

type DashRequest = {
  url: string;
};

type LoaderConfig = {
  request: DashRequest;
  success?: (data: string | ArrayBuffer, status: string, url: string) => void;
  error?: (
    request: DashRequest,
    type: string,
    message?: string,
    response?: unknown,
  ) => void;
  complete?: (request: DashRequest, status: string) => void;
  abort?: (request: DashRequest) => void;
};

type PendingRequest = {
  id: number;
  cancelled: boolean;
  config: LoaderConfig;
};

async function loadResource(url: string): Promise<string | ArrayBuffer> {
  const path = new URL(url).pathname;

  if (path === '/manifest.mpd') {
    return invoke<string>('playback_manifest');
  }

  if (path === '/v1/playback/init.mp4') {
    return invoke<ArrayBuffer>('playback_video_init');
  }

  if (path.startsWith('/v1/playback/segment/')) {
    const id = decodeURIComponent(path.slice('/v1/playback/segment/'.length));

    return invoke<ArrayBuffer>('playback_video_segment', { id });
  }

  if (path.startsWith('/v1/playback/thumbnail/')) {
    const id = decodeURIComponent(path.slice('/v1/playback/thumbnail/'.length));

    return invoke<ArrayBuffer>('playback_thumbnail', { id });
  }

  if (path === '/v1/playback/audio/init.mp4') {
    return invoke<ArrayBuffer>('playback_audio_init');
  }

  if (path.startsWith('/v1/playback/audio/segment/')) {
    const id = decodeURIComponent(
      path.slice('/v1/playback/audio/segment/'.length),
    );

    return invoke<ArrayBuffer>('playback_audio_segment', { id });
  }

  throw new Error(`Unsupported DASH resource: ${path}`);
}

function describeResponse(data: unknown) {
  if (typeof data === 'string') {
    return { kind: 'text', characters: data.length };
  }

  if (data instanceof ArrayBuffer) {
    return { kind: 'ArrayBuffer', bytes: data.byteLength };
  }

  if (ArrayBuffer.isView(data)) {
    return {
      kind: Object.prototype.toString.call(data),
      bytes: data.byteLength,
    };
  }

  if (Array.isArray(data)) {
    return {
      kind: 'Array',
      length: data.length,
      elementType: typeof data[0],
    };
  }

  return { kind: data === null ? 'null' : typeof data };
}

export function CoreLoader() {
  const pending = new Set<PendingRequest>();
  let nextRequestId = 0;

  function load(config: LoaderConfig): void {
    const id = ++nextRequestId;
    const startedAt = Date.now();
    const url = config.request.url;
    const request: PendingRequest = {
      id,
      cancelled: false,
      config,
    };

    pending.add(request);
    if (PLAYER_LOADER_DEBUG)
      console.info('[CoreLoader] request started', {
        id,
        url,
        pendingRequests: pending.size,
      });

    loadResource(url)
      .then((data) => {
        if (request.cancelled) {
          if (PLAYER_LOADER_DEBUG)
            console.debug('[CoreLoader] ignoring cancelled response', {
              id,
              url,
            });
          return;
        }

        if (PLAYER_LOADER_DEBUG)
          console.info('[CoreLoader] request succeeded', {
            id,
            url,
            elapsedMs: Date.now() - startedAt,
            response: describeResponse(data),
          });

        config.success?.(data, 'OK', url);
        config.complete?.(config.request, 'OK');
      })
      .catch((error: unknown) => {
        if (request.cancelled) {
          if (PLAYER_LOADER_DEBUG)
            console.debug('[CoreLoader] ignoring cancelled error', {
              id,
              url,
              error,
            });
          return;
        }

        const message = error instanceof Error ? error.message : String(error);

        if (PLAYER_LOADER_DEBUG)
          console.error('[CoreLoader] request failed', {
            id,
            url,
            elapsedMs: Date.now() - startedAt,
            error,
          });
        config.error?.(config.request, 'error', message);
        config.complete?.(config.request, 'error');
      })
      .finally(() => {
        pending.delete(request);
        if (PLAYER_LOADER_DEBUG)
          console.debug('[CoreLoader] request settled', {
            id,
            url,
            pendingRequests: pending.size,
          });
      });
  }

  function abort() {
    for (const request of pending) {
      if (PLAYER_LOADER_DEBUG)
        console.warn('[CoreLoader] aborting request', {
          id: request.id,
          url: request.config.request.url,
        });
      request.cancelled = true;
      request.config.abort?.(request.config.request);
    }
  }

  function reset() {
    if (PLAYER_LOADER_DEBUG)
      console.info('[CoreLoader] reset', { pendingRequests: pending.size });
    abort();
    pending.clear();
  }

  function resetInitialSettings(): void {
    // Required by dash.js's loader interface.
  }

  return {
    load,
    abort,
    reset,
    resetInitialSettings,
  };
}
