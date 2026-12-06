import { isObject } from 'radashi';
import { Result, type Result as ResultType } from 'better-result';
import {
  isPastClips,
  type ClipPayload,
  type CoreStatusPayload,
  type RunInfoPayload,
} from '#lib/types.ts';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const allowedCommands = [
  'core_health',
  'core_status',
  'record_start',
  'record_stop',
  'copy_clip_to_clipboard',
  'record_mark',
  'settings_get',
  'settings_update',
  'playback_status',
  'playback_manifest',
  'playback_video_init',
  'playback_video_segment',
  'playback_thumbnail',
  'playback_audio_init',
  'playback_audio_segment',
  'recordings_list',
  'recording_markers_list',
  'clip_export',
  'clip_rename',
  'clip_delete',
  'clip_trim',
  'clips_list',
] as const;

type ValidCommand = (typeof allowedCommands)[number];

export type AppCommand<TResponse> = {
  command: ValidCommand;
  decode: (input: unknown) => ResultType<TResponse, string>;
};

export type ClipExportArgs =
  | {
      /** Export this many trailing seconds. */
      durationSeconds: number;
      startSeconds?: never;
      endSeconds?: never;
    }
  | {
      /** Range endpoints in seconds from the active recording's start. */
      durationSeconds?: never;
      startSeconds: number;
      endSeconds: number;
    };

export type ClipRenameArgs = {
  id: string;
  title: string;
};

export type ClipDeleteArgs = {
  id: string;
};

export type CoreRecordingSettingsPayload = {
  encoder: 'libx264' | 'nvenc' | 'amf' | 'qsv';
  quality: 'Low' | 'Medium' | 'High';
  framerate: 30 | 60;
  record_duration: number;
  generate_thumbnails: boolean;
  clip_duration: {
    secs: number;
    nanos: number;
  };
};

function decodeObject<T>(
  value: unknown,
  message: string,
): ResultType<T, string> {
  if (isObject(value)) return Result.ok(value as T);
  return Result.err(message);
}

function decodeString(
  value: unknown,
  message: string,
): ResultType<string, string> {
  if (typeof value === 'string') return Result.ok(value);
  return Result.err(message);
}

function decodeUnit(value: unknown, message: string): ResultType<void, string> {
  if (value === null || value === undefined) return Result.ok();
  return Result.err(message);
}

export const statusReq: AppCommand<CoreStatusPayload | null> = {
  command: 'core_status',
  decode(value) {
    if (value === null) return Result.ok(null);
    return decodeObject(value, 'Expected core status payload');
  },
};

export const stopRecordingReq: AppCommand<void> = {
  command: 'record_stop',
  decode(value) {
    return decodeUnit(value, 'Expected an empty stop response');
  },
};

export const copyClipToClipboardReq: AppCommand<void> = {
  command: 'copy_clip_to_clipboard',
  decode(value) {
    return decodeUnit(value, 'Expected an empty clipboard response');
  },
};

export const startRecordingReq: AppCommand<RunInfoPayload> = {
  command: 'record_start',
  decode(value) {
    return decodeObject(value, 'Expected run info payload');
  },
};

export const healthReq: AppCommand<string> = {
  command: 'core_health',
  decode(value) {
    return decodeString(value, 'Expected string response');
  },
};

export const playbackStatusReq: AppCommand<CoreStatusPayload> = {
  command: 'playback_status',
  decode(value) {
    return decodeObject(value, 'Expected core status payload');
  },
};

export const playbackManifestReq: AppCommand<string> = {
  command: 'playback_manifest',
  decode(value) {
    return decodeString(value, 'Expected string response');
  },
};

export const putSettingsReq: AppCommand<CoreRecordingSettingsPayload> = {
  command: 'settings_update',
  decode(value) {
    return decodeObject(value, 'Expected recording settings payload');
  },
};

export const getSettingsReq: AppCommand<CoreRecordingSettingsPayload> = {
  command: 'settings_get',
  decode(value) {
    return decodeObject(value, 'Expected recording settings payload');
  },
};

export const getClipsReq: AppCommand<ClipPayload[]> = {
  command: 'clips_list',
  decode(value) {
    if (isPastClips(value)) return Result.ok(value);
    return Result.err('Expected clips payload');
  },
};

export const clipReq: AppCommand<ClipPayload> = {
  command: 'clip_export',
  decode(value) {
    return decodeObject(value, 'Expected clip payload');
  },
};

export const clipTrimReq: AppCommand<void> = {
  command: 'clip_trim',
  decode(value) {
    return decodeUnit(value, 'Expected an empty clip trim response');
  },
};

export const clipRenameReq: AppCommand<ClipPayload> = {
  command: 'clip_rename',
  decode(value) {
    return decodeObject(value, 'Expected renamed clip payload');
  },
};

export const clipDeleteReq: AppCommand<void> = {
  command: 'clip_delete',
  decode(value) {
    return decodeUnit(value, 'Expected an empty clip delete response');
  },
};
