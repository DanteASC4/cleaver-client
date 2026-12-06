import { Result, type Result as ResultType } from 'better-result';
import {
  ActionsWithGlobalShortcutsSchema,
  createConflictCheckSchema,
  GlobalShortcutsWithActionsSchema,
  HotkeyRegisterError,
  HotkeyUnregisterError,
  InitHotkeyError,
  isShortcutAction,
  LocalSettingsSchema,
  RecordingSettingsApplyError,
  RecordingSettingsSchema,
  SettingsLoadError,
  SettingsSaveError,
  ShortcutActionsSchema,
  validate,
  ValidShortcutSchema,
  type AppState,
  type ClipSfx,
  type InitError,
  type LocalSettings,
  type RecordingSettingsPayload,
  type ValidAction,
  type ValidShortcut,
} from './types';
import {
  register,
  unregister,
  isRegistered,
} from '@tauri-apps/plugin-global-shortcut';
import { convertFileSrc } from '@tauri-apps/api/core';
import { get, set } from 'idb-keyval';
import { getFallbacks, safeParse, flatten, getFallback } from 'valibot';
import {
  clipReq,
  playbackStatusReq,
  putSettingsReq,
  startRecordingReq,
  stopRecordingReq,
  type CoreRecordingSettingsPayload,
} from '#r/reqs.ts';
import { areq } from '#r/client.ts';
import { toaster } from './toaster.svelte';

/*
Relevant hotkey docs:

js package ref
https://v2.tauri.app/reference/javascript/global-shortcut/

`register` accepted keys
https://github.com/tauri-apps/global-hotkey/blob/c9913a97667b3e44cb000de384cd8937d5a0050a/src/hotkey.rs#L168
*/

const fallbackSettings = () =>
  ({
    recordingSettings: getFallbacks(RecordingSettingsSchema),
    appSettings: {
      shortcutsActions: getFallback(GlobalShortcutsWithActionsSchema),
      actionsShortcuts: getFallback(ActionsWithGlobalShortcutsSchema),
      clipSfx: 'bonk',
      customClipSfxPath: null,
    },
  }) satisfies LocalSettings;

const coreQualityPresets = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
} satisfies Record<
  RecordingSettingsPayload['quality'],
  CoreRecordingSettingsPayload['quality']
>;

function toCoreRecordingSettings(
  settings: RecordingSettingsPayload,
): CoreRecordingSettingsPayload {
  return {
    encoder: settings.encoder,
    quality: coreQualityPresets[settings.quality],
    framerate: settings.framerate,
    record_duration: settings.record_duration,
    generate_thumbnails: settings.generate_thumbnails,
    clip_duration: { secs: settings.clip_duration, nanos: 0 },
  };
}

async function applyRecordingSettingsToCore(
  settings: RecordingSettingsPayload,
): Promise<ResultType<void, RecordingSettingsApplyError>> {
  const applied = await areq(putSettingsReq, {
    body: { settings: toCoreRecordingSettings(settings) },
  });

  if (applied.isErr()) {
    return Result.err(
      new RecordingSettingsApplyError({
        cause: applied.error,
        message: 'Failed to apply recording settings to the recording core',
      }),
    );
  }

  return Result.ok();
}

export const Appstate = $state<AppState<InitError>>({
  isLive: false,
  clipsRevision: 0,
  themeSheet: new CSSStyleSheet(),
  settings: fallbackSettings(),
  liveInterval: 0,
  async init() {
    const themeSheet = this.themeSheet;
    const initialized = await Result.gen(async function* () {
      const settings = yield* Result.await(loadLocalSettings());
      // console.log('settings', settings);
      yield* Result.await(
        applyRecordingSettingsToCore(settings.recordingSettings),
      );
      console.log('Applied recording settings');
      const shortcuts = Object.values(settings.appSettings.actionsShortcuts);
      yield* Result.await(setHotkeys(shortcuts));
      document.adoptedStyleSheets = [
        ...document.adoptedStyleSheets,
        themeSheet,
      ];
      return Result.ok(settings);
    });

    if (this.liveInterval !== 0) window.clearInterval(this.liveInterval);

    initialized.tapBoth({
      ok: (v) => {
        console.log('init workflow success');
        console.log(v);
      },
      err: (e) => {
        console.log('init workflow failed!!');
        console.error(e);
      },
    });

    this.liveInterval = window.setInterval(async () => {
      const playbackStatus = await checkStatus();
      this.isLive = playbackStatus?.active_run != null;
    }, 1500);

    return initialized.map((settings) => {
      this.settings = settings;
      return {
        ready: true,
      };
    });
  },
  async applyRecordingSettings(recordingSettings) {
    const applied = await applyRecordingSettingsToCore(recordingSettings);
    if (applied.isErr()) return Result.err(applied.error);

    const nextSettings = {
      ...$state.snapshot(this.settings),
      recordingSettings,
    };
    const saved = await saveLocalSettings(nextSettings);
    if (saved.isErr()) return Result.err(saved.error);

    this.settings.recordingSettings = recordingSettings;
    return Result.ok(recordingSettings);
  },
  updateShortcutSettings(shortcut, action, old) {
    this.settings.appSettings.actionsShortcuts[action] = shortcut;
    delete this.settings.appSettings.shortcutsActions[old];
    this.settings.appSettings.shortcutsActions[shortcut] = action;
  },
  async setClipSfx(clipSfx: ClipSfx, customClipSfxPath: string | null) {
    const nextSettings = {
      ...$state.snapshot(this.settings),
      appSettings: {
        ...$state.snapshot(this.settings.appSettings),
        clipSfx,
        customClipSfxPath,
      },
    };
    const saved = await saveLocalSettings(nextSettings);
    if (saved.isErr()) return Result.err(saved.error);

    this.settings.appSettings.clipSfx = clipSfx;
    this.settings.appSettings.customClipSfxPath = customClipSfxPath;
    return Result.ok();
  },
  async registerHotkey(shortcut: string, action: string) {
    const checkConflict = createConflictCheckSchema(
      this.settings.appSettings.shortcutsActions,
    );
    const getCurrent = (a: ValidAction) =>
      this.settings.appSettings.actionsShortcuts[a];
    const setSelf = (s: ValidShortcut, a: ValidAction, o: ValidShortcut) =>
      this.updateShortcutSettings(s, a, o);

    const wentThrough = await Result.gen(async function* () {
      const goodAction = yield* validate(ShortcutActionsSchema, action);
      const goodShortcut = yield* validate(ValidShortcutSchema, shortcut);
      const availableHotkey = yield* validate(checkConflict, goodShortcut);
      const current = getCurrent(goodAction);
      yield* await remHotkey(current);
      const hotkeySet = yield* await setHotkey(availableHotkey);
      setSelf(goodShortcut, goodAction, current);
      return Result.ok([hotkeySet, goodAction]);
    });

    return wentThrough.match({
      ok: (binding) => ({
        bound: true,
        message: `"${binding[0]}" successfully bound to "${binding[1]}"`,
      }),
      err: (error) =>
        error.match({
          ValidationError: (valErr) => {
            console.error(valErr);
            return {
              bound: false,
              message: valErr.firstErrorFor('') ?? valErr.issues[0]?.message,
            };
          },
          HotkeyUnregisterError: (unRegErr) => {
            console.error('Failed to register shortcut:', {
              tag: unRegErr._tag,
              message: unRegErr.message,
              stack: unRegErr.stack,
              cause: unRegErr.cause, // The original low-level exception/rejection
              full: JSON.stringify(unRegErr),
            });
            return {
              bound: false,
              message:
                'Could not remove current global shortcut! Check logs if this continues.',
            };
          },
          HotkeyRegisterError: (regErr) => {
            console.error('Failed to register shortcut:', {
              tag: regErr._tag,
              message: regErr.message,
              stack: regErr.stack,
              cause: regErr.cause, // The original low-level exception/rejection
              full: JSON.stringify(regErr),
            });
            return {
              bound: false,
              message:
                'Failed to bind global shortcut! Check logs if this continues.',
            };
          },
        }),
    });
  },
  async saveCurrentSettings() {
    console.log('Saving new settings locally!');
    const saveRes = await saveLocalSettings(this.settings);
    return saveRes.match({
      ok: () => true,
      err: (error) => {
        console.error(error);
        return false;
      },
    });
  },
});

async function remHotkey(
  shortcut: string,
): Promise<ResultType<ValidShortcut, HotkeyUnregisterError>> {
  return Result.tryPromise({
    try: async () => {
      await unregister(shortcut);
      return shortcut;
    },
    catch: (cause) =>
      new HotkeyUnregisterError({
        message: 'unable to un-register hotkey!',
        cause,
      }),
  });
}

async function setHotkey(
  shortcut: ValidShortcut,
): Promise<ResultType<ValidShortcut, HotkeyRegisterError>> {
  return Result.tryPromise({
    try: async () => {
      await register(shortcut, handleHotkeyPress);
      return shortcut;
    },
    catch: (cause) =>
      new HotkeyRegisterError({
        message: 'unable to register hotkey!',
        cause,
      }),
  });
}

async function checkStatus() {
  return (await areq(playbackStatusReq)).unwrapOr(null);
}

function playClipSfx() {
  const { clipSfx, customClipSfxPath } = Appstate.settings.appSettings;
  if (clipSfx === 'none') return;

  const source =
    clipSfx === 'custom'
      ? customClipSfxPath
        ? convertFileSrc(customClipSfxPath)
        : null
      : `/clip-sfx/${clipSfx}.mp3`;
  if (!source) return;

  const savedVolume = window.localStorage.getItem('clip-sfx-volume');
  const volume = savedVolume === null ? 0 : Number.parseFloat(savedVolume);
  const sound = new Audio(source);
  sound.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
  void sound.play().catch((error: unknown) => {
    console.error('Failed to play clip SFX', error);
  });
}

// const capitalizeFirstLetter = s => /^[A-Z]

async function handleHotkeyPress({
  id,
  state,
  shortcut,
}: {
  state: string;
  shortcut: string;
  id: number;
}) {
  const action = Appstate.settings.appSettings.shortcutsActions[shortcut];
  // const action = Appstate.shortcutActions[shortcut];
  console.group('Shortcut Press');
  console.log('id', id);
  console.log('state', state);
  console.log('shortcut', shortcut);
  console.log('action', action);
  console.groupEnd();

  if (state === 'Pressed') {
    console.group('Shortcut handler');
    console.log(id, state, shortcut);
    if (isShortcutAction(action)) {
      console.log(action);
      console.log('shortcut', shortcut, 'should', action);
      if (action === 'clip') {
        if (!Appstate.isLive) {
          toaster.warn('No recording to clip from!', {});
          return;
        }

        playClipSfx();
        toaster.info('Clipping...', {});
        const clipRes = (await areq(clipReq)).unwrapOr(null);
        if (clipRes) {
          Appstate.clipsRevision += 1;
          toaster.success('Clip success!', {});
        } else {
          toaster.error('Clip failed!', {});
        }

        console.log(clipRes);
      } else if (action === 'recording') {
        if (Appstate.isLive) {
          console.log('Stopping rec...');
          const result = (await areq(stopRecordingReq)).unwrap();
          console.log(result);
        } else {
          console.log('Starting rec...');
          const result = (await areq(startRecordingReq)).unwrap();
          console.log(result);
        }
      }
    } else {
      console.log('unknown shortcut action - ', action);
    }
    console.groupEnd();
  }
}

async function saveLocalSettings(
  settings: LocalSettings,
): Promise<ResultType<void, SettingsSaveError>> {
  return Result.tryPromise({
    try: async () => {
      await set('settings', $state.snapshot(settings));
    },
    catch: (cause) =>
      new SettingsSaveError({
        cause,
        message: 'Failed to save settings locally!',
      }),
  });
}

async function loadLocalSettings(): Promise<
  ResultType<LocalSettings, SettingsLoadError>
> {
  return Result.tryPromise({
    try: async () => {
      const maybeSettings = await get('settings');

      const valid = safeParse(LocalSettingsSchema, maybeSettings, {
        abortEarly: true,
      });

      // TODO: Do partial fallbacks for bad settings instead of resetting all user settings.
      if (valid.success) {
        const settings = valid.output;
        return settings;
      } else {
        console.error(flatten<typeof LocalSettingsSchema>(valid.issues));
        const fallbacks = fallbackSettings();
        await saveLocalSettings(fallbacks);
        return fallbacks;
      }
    },
    catch: (cause) =>
      new SettingsLoadError({
        cause,
        message: 'Failed to load local settings',
      }),
  });
}

// Set all user hotkeys on app startup
async function setHotkeys(
  shortcuts: ValidShortcut[],
): Promise<ResultType<void, InitHotkeyError>> {
  return Result.tryPromise({
    try: async () => {
      console.log('Registering hotkeys:', shortcuts);

      for (const shortcut of shortcuts) {
        const alreadyRegistered = await isRegistered(shortcut);
        if (alreadyRegistered) await unregister(shortcut);
      }

      await register(shortcuts, handleHotkeyPress);
    },
    catch: (cause) =>
      new InitHotkeyError({
        cause,
        message: 'Failed to register global hotkeys',
      }),
  });
}
