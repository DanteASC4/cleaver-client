export const apiPaths = {
  system: {
    health: '/v1/health',
    status: '/v1/status',
    settings: '/v1/settings',
    clips: '/v1/clips',
  },

  recording: {
    mark: '/v1/rec/mark',
    stop: '/v1/rec/stop',
    clip: '/v1/playback/clip',
  },

  playback: {
    manifest: '/v1/playback/manifest.mpd',
    init: '/v1/playback/init.mp4',
    status: '/v1/playback/status',
    segment: (id: string) => `/v1/playback/segment/${encodeURIComponent(id)}`,
    audioInit: '/v1/playback/audio/init.mp4',
    audioSegment: (id: string) =>
      `/v1/playback/audio/segment/${encodeURIComponent(id)}`,
  },
} as const;
