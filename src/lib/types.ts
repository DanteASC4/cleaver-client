import { ShortcutRegex } from '#u/register-keycodes.ts';
import { Result as ResultType, TaggedError } from 'better-result';
import type { Snippet } from 'svelte';
import * as v from 'valibot';

export class ValidationError extends TaggedError('ValidationError')<{
  message: string;
  issues: [v.BaseIssue<unknown>, ...v.BaseIssue<unknown>[]];
  // flattened: ReturnType<typeof v.flatten>;
}> {
  #_flat?: ReturnType<typeof v.flatten>;
  private get flat() {
    if (!this.#_flat) {
      this.#_flat = v.flatten(this.issues);
    }
    return this.#_flat;
  }

  get dataErrors(): Record<string, string[] | undefined> {
    return this.flat.nested ?? {};
  }

  get rootErrors(): string[] {
    return this.flat.root ?? [];
  }

  firstErrorFor(part: string): string | undefined {
    return this.dataErrors[part]?.[0];
  }
}

type BaseErrorParts = {
  message: string;
  cause: unknown;
};

export class InitHotkeyError extends TaggedError(
  'InitHotkeyError',
)<BaseErrorParts> {}

export class BadHotkeyShortcut extends TaggedError(
  'BadHotkeyShortcut',
)<BaseErrorParts> {}

export class HotkeyRegisterError extends TaggedError(
  'HotkeyRegisterError',
)<BaseErrorParts> {}

export class HotkeyUnregisterError extends TaggedError(
  'HotkeyUnregisterError',
)<BaseErrorParts> {}

export class HotkeyConflictError extends TaggedError(
  'HotkeyConflictError',
)<BaseErrorParts> {}

export class SettingsLoadError extends TaggedError(
  'SettingsLoadError',
)<BaseErrorParts> {}

export class SettingsSaveError extends TaggedError(
  'SettingsSaveError',
)<BaseErrorParts> {}

export class RecordingSettingsApplyError extends TaggedError(
  'RecordingSettingsApplyError',
)<BaseErrorParts> {}

export type InitError =
  InitHotkeyError | RecordingSettingsApplyError | SettingsLoadError;

export const AllMessageLevels = v.picklist([
  'info',
  'warning',
  'error',
  'success',
  'neutral',
]);

type ToastInternals = {
  id: string;
  title: string;
  remover: number;
  started: number;
};
export type ToastSlice = {
  level?: MessageLevels;
  lifetime?: number;
  body?: string;
  actions?: Snippet;
};

export type ToastPromiseSlice = {
  loading?: string;
  success?: string;
  error?: string;
};

export type ToasterState = {
  // slices: (ToastSlice & ToastInternals)[];
  slices: Map<string, ToastSlice & ToastInternals>;
  init(lifetime: number): { id: string; now: number; remover: number };
  toast(title: string, parts: ToastSlice): void;
  info(title: string, parts: ToastSlice): void;
  warn(title: string, parts: ToastSlice): void;
  error(title: string, parts: ToastSlice): void;
  success(title: string, parts: ToastSlice): void;
  promise<T>(fn: Promise<T>, parts: ToastPromiseSlice): Promise<void>;
};

/*
export type ToasterState = {
  slices: (ToastSlice & ToastInternals)[];
  toast({ level, title, lifetime, body, actions }: ToastSlice): void;
};
*/

export type AppInitState = {
  ready: boolean;
};

export type AppState<TError = unknown> = {
  isLive: boolean;
  themeSheet: CSSStyleSheet;
  liveInterval: number;
  settings: LocalSettings;
  init: () => Promise<ResultType<AppInitState, TError>>;
  applyRecordingSettings: (
    settings: RecordingSettingsPayload,
  ) => Promise<
    ResultType<
      RecordingSettingsPayload,
      RecordingSettingsApplyError | SettingsSaveError
    >
  >;
  registerHotkey: (
    shortcut: string,
    action: string,
  ) => Promise<{ bound: boolean; message: string }>;
  // registerHotkey: () => Promise<
  //   ResultType<
  //     [ValidShortcut, ValidAction],
  //     ValidationError | HotkeyRegisterError
  //   >
  // >;
  // registerHotkey: <T>() => Promise<ResultType<[ValidShortcut, ValidAction], T>>;
  updateShortcutSettings: (
    shortcut: ValidShortcut,
    action: ValidAction,
    old: ValidShortcut,
  ) => void;
  setClipSfx: (
    clipSfx: ClipSfx,
    customClipSfxPath: string | null,
  ) => Promise<ResultType<void, SettingsSaveError>>;
  saveCurrentSettings: () => Promise<boolean>;
};

const UuidSchema = v.pipe(v.string(), v.uuid());

export const StatusSchema = v.object({
  uptime: v.number(),
  started: v.number(),
});

export const RecordingSchema = v.object({
  id: UuidSchema,
  app_session_id: UuidSchema,
  started_at_ms: v.number(),
  ended_at_ms: v.number(),
  status: v.string(),
});

export const PastRecordingsSchema = v.array(RecordingSchema);

export const MarkerSchema = v.object({
  id: UuidSchema,
  recording_id: UuidSchema,
  label: v.optional(v.string()),
  position_ms: v.number(),
  created_at_ms: v.number(),
});

export const CreateMarkerSchema = v.object({
  label: v.optional(v.string()),
});

export const PastMarkersSchema = v.array(MarkerSchema);

export const ClipSchema = v.object({
  id: UuidSchema,
  recording_id: UuidSchema,
  title: v.string(),
  path: v.string(),
  created_at_ms: v.number(),
  status: v.string(),
  preview_thumbnail_count: v.number(),
});

export const PastClipsSchema = v.array(ClipSchema);

export const VideoProfileSchema = v.object({
  width: v.number(),
  height: v.number(),
  framerate: v.number(),
});

export const RunInfoSchema = v.object({
  id: UuidSchema,
  started_at: v.number(),
  profile: VideoProfileSchema,
});

export const CoreStatusSchema = v.object({
  app_session_id: UuidSchema,
  active_run: v.optional(RunInfoSchema),
});

export const QualityOpts = ['low', 'medium', 'high'] as const;
export const QualityOptionsSchema = v.picklist(QualityOpts);

export const EncoderOpts = ['libx264', 'nvenc', 'amf', 'qsv'] as const;
export const EncoderOptionsSchema = v.picklist(EncoderOpts);

export const AllowedFramerates = v.union([v.literal(30), v.literal(60)]);

export const RecordingSettingsSchema = v.object({
  encoder: v.fallback(EncoderOptionsSchema, 'libx264'),
  quality: v.fallback(QualityOptionsSchema, 'high'),
  framerate: v.fallback(AllowedFramerates, 60),
  record_duration: v.fallback(
    v.pipe(v.number(), v.integer(), v.minValue(1)),
    1_800,
  ),
  generate_thumbnails: v.fallback(v.boolean(), true),
  clip_duration: v.fallback(v.pipe(v.number(), v.integer(), v.minValue(1)), 60),
});

//^(((Alt|Control|Shift|Meta)\+)){0,3}
// export const ModifierKeyStartSchema = v.pipe(v.string(), v.regex(/^(([\q{Alt}\q{Control}\q{Shift}\q{Meta}]\+)){0,3}/gv))

// export const AllowedKeyEndSchema = v.pipe(
//   v.string(),
//   v.regex(AllowedJSKeysRegex),
// );

// export const RecognizedKeysSchema = v.picklist([
//   ...AllowedJSKeys,
//   ...StandardModifiers,
// ]);

export const ShortcutActions = ['clip', 'mark', 'health'] as const;
export const ShortcutActionsSchema = v.picklist(
  ShortcutActions,
  'Unknown Action',
);

export const ValidShortcutSchema = v.pipe(
  v.string(),
  v.regex(ShortcutRegex, 'Invalid shortcut format!'),
  v.transform((str) => str as string),
);

export const ActionWithShortcutSchema = v.object(
  v.entriesFromList(ShortcutActions, ValidShortcutSchema),
);

export const ShortcutWithActionSchema = v.record(
  ValidShortcutSchema,
  ShortcutActionsSchema,
);

export const ActionsWithGlobalShortcutsSchema = v.fallback(
  ActionWithShortcutSchema,
  {
    clip: 'F2',
    mark: 'F3',
    health: 'F4',
  },
);

export const GlobalShortcutsWithActionsSchema = v.fallback(
  ShortcutWithActionSchema,
  {
    F2: 'clip',
    F3: 'mark',
    F4: 'health',
  },
);

// export const ActionsWithGlobalShortcutsSchema = v.object({
//   clip: v.fallback(ValidShortcutSchema, 'F2'),
//   mark: v.fallback(ValidShortcutSchema, 'F3'),
//   health: v.fallback(ValidShortcutSchema, 'F4'),
// });

export const ClipSfxChoices = [
  'bonk',
  'fahhh',
  'fart-reverb',
  'pluh',
  'huh',
  'vine-boom',
  'bruh',
  'correct',
  'cha-ching',
  'cam-flash',
] as const;
export const ClipSfxChoicesSchema = v.fallback(
  v.union(
    [v.picklist(ClipSfxChoices), v.literal('custom'), v.literal('none')],
    'Unknown Clip SFX',
  ),
  'bonk',
);

export const AppSettingsSchema = v.object({
  shortcutsActions: GlobalShortcutsWithActionsSchema,
  actionsShortcuts: ActionsWithGlobalShortcutsSchema,
  clipSfx: ClipSfxChoicesSchema,
  customClipSfxPath: v.fallback(v.nullable(v.string()), null),
});

// export const AppSettingsSchema = v.object({
//   hotkeySettings: ActionsWithGlobalShortcutsSchema,
// });

export const LocalSettingsSchema = v.object({
  recordingSettings: RecordingSettingsSchema,
  appSettings: AppSettingsSchema,
});

//     ███     ▄██   ▄      ▄███████▄    ▄████████         ▄████████ ▀████    ▐████▀    ▄███████▄  ▄██████▄     ▄████████     ███        ▄████████
// ▀█████████▄ ███   ██▄   ███    ███   ███    ███        ███    ███   ███▌   ████▀    ███    ███ ███    ███   ███    ███ ▀█████████▄   ███    ███
//    ▀███▀▀██ ███▄▄▄███   ███    ███   ███    █▀         ███    █▀     ███  ▐███      ███    ███ ███    ███   ███    ███    ▀███▀▀██   ███    █▀
//     ███   ▀ ▀▀▀▀▀▀███   ███    ███  ▄███▄▄▄           ▄███▄▄▄        ▀███▄███▀      ███    ███ ███    ███  ▄███▄▄▄▄██▀     ███   ▀   ███
//     ███     ▄██   ███ ▀█████████▀  ▀▀███▀▀▀          ▀▀███▀▀▀        ████▀██▄     ▀█████████▀  ███    ███ ▀▀███▀▀▀▀▀       ███     ▀███████████
//     ███     ███   ███   ███          ███    █▄         ███    █▄    ▐███  ▀███      ███        ███    ███ ▀███████████     ███              ███
//     ███     ███   ███   ███          ███    ███        ███    ███  ▄███     ███▄    ███        ███    ███   ███    ███     ███        ▄█    ███
//    ▄████▀    ▀█████▀   ▄████▀        ██████████        ██████████ ████       ███▄  ▄████▀       ▀██████▀    ███    ███    ▄████▀    ▄████████▀
//                                                                                                             ███    ███

// * App Stuff
export type ValidShortcut = v.InferOutput<typeof ValidShortcutSchema>;
export type ValidAction = v.InferOutput<typeof ShortcutActionsSchema>;

export type ActionWithShortcut = v.InferInput<typeof ActionWithShortcutSchema>;
export type ShortcutWithAction = v.InferInput<typeof ShortcutWithActionSchema>;
export type ActionsWithGlobalShortcuts = v.InferInput<
  typeof ActionsWithGlobalShortcutsSchema
>;
export type GlobalShortcutsWithActions = v.InferInput<
  typeof GlobalShortcutsWithActionsSchema
>;

export type MessageLevels = v.InferOutput<typeof AllMessageLevels>;
export type LocalSettings = v.InferOutput<typeof LocalSettingsSchema>;
export type ClipSfx = v.InferOutput<typeof ClipSfxChoicesSchema>;

// * Payloads & Recording related
export type StatusPayload = v.InferOutput<typeof StatusSchema>;

export type RecordingPayload = v.InferOutput<typeof RecordingSchema>;
export type PastRecordingsPayload = v.InferOutput<typeof PastRecordingsSchema>;

export type CreateMarkerPayload = v.InferOutput<typeof CreateMarkerSchema>;
export type MarkerPayload = v.InferOutput<typeof MarkerSchema>;
export type PastMarkersPayload = v.InferOutput<typeof PastMarkersSchema>;

export type ClipPayload = v.InferOutput<typeof ClipSchema>;
export type PastClipsPayload = v.InferOutput<typeof PastClipsSchema>;

export type VideoProfilePayload = v.InferOutput<typeof VideoProfileSchema>;

export type RunInfoPayload = v.InferOutput<typeof RunInfoSchema>;

export type CoreStatusPayload = v.InferOutput<typeof CoreStatusSchema>;

export type RecordingSettingsPayload = v.InferOutput<
  typeof RecordingSettingsSchema
>;

export type QualityOptions = v.InferOutput<typeof QualityOptionsSchema>;

// * Guard Factory

function createGuard<TSchema extends v.BaseSchema<any, any, any>>(
  schema: TSchema,
) {
  return (payload: unknown): payload is v.InferOutput<TSchema> => {
    return v.is(schema, payload);
  };
}

export function validate<
  const TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
>(
  schema: TSchema,
  target: unknown,
): ResultType<v.InferOutput<TSchema>, ValidationError> {
  const parsed = v.safeParse(schema, target);
  if (parsed.success) return ResultType.ok(parsed.output);
  return ResultType.err(
    new ValidationError({
      message: v.summarize(parsed.issues),
      issues: parsed.issues,
    }),
  );
}

export function createConflictCheckSchema(
  currentlySet: GlobalShortcutsWithActions,
) {
  return v.pipe(
    v.string(),
    v.rawCheck<string>(({ dataset, addIssue }) => {
      const sc = dataset.value as string;
      if (sc in currentlySet) {
        addIssue({
          message: `"${sc}" is already bound to "${currentlySet[sc]}"`,
        });
      }
    }),
  );
}

export const isValidShortcut = createGuard(ValidShortcutSchema);
export const isPastClips = createGuard(PastClipsSchema);
export const isShortcutAction = createGuard(ShortcutActionsSchema);
export const isValidClipSfx = createGuard(ClipSfxChoicesSchema);

// export const isShortcutAction = (s: string) => v.is(ShortcutActionsSchema, s);
// export const isPastClips = (a: unknown) => v.is(PastClipsSchema, a);

// export const isValidShortcut =
//   (s: string): s is ValidShortcut =>
//   v.is(ValidShortcutSchema, s);

//? Too many combinations lol

// type ToModStart<T extends readonly string[]> = `${T[number]}+`;
// type ModStarts = ToModStart<typeof StandardModifiers>;
// type AsModStarts = `${(typeof StandardModifiers)[number]}+`;

// type Repeat<
//   T extends string,
//   Max extends number,
//   Current extends string = '',
//   Count extends unknown[] = [],
// > = Count['length'] extends Max
//   ? Current
//   : | Current
//     | {
//         [K in T]: Repeat<
//           Exclude<T, K>,
//           Max,
//           `${Current}${K}`,
//           [...Count, unknown]
//         >;
//       }[T];

// type ModStarts = Repeat<AsModStarts, 3>;

// export type TrueShortcut = `${ModStarts}${(typeof AllowedJSKeys)[number]}`;
