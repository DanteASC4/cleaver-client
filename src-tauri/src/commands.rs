use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};

use clipboard_rs::{Clipboard, ClipboardContext};
use serde_json::{json, Value};
use tauri::{ipc::Response, AppHandle, Manager, State};
use tauri_plugin_shell::{
    process::{CommandChild, CommandEvent},
    ShellExt,
};
use tokio::sync::watch;

use crate::core_client::{CoreClient, CoreError, IpcOperation};

pub struct CoreState {
    pub client: CoreClient,
    child: Mutex<Option<CommandChild>>,
    child_exited: watch::Sender<bool>,
    shutdown_started: AtomicBool,
    shutdown_complete: AtomicBool,
}

impl CoreState {
    pub fn new() -> Self {
        let (child_exited, _) = watch::channel(true);
        Self {
            client: CoreClient::new(),
            child: Mutex::new(None),
            child_exited,
            shutdown_started: AtomicBool::new(false),
            shutdown_complete: AtomicBool::new(false),
        }
    }

    pub async fn ensure_running(&self, app: &AppHandle) -> Result<(), CoreError> {
        if matches!(self.client.health_once().await, Ok(response) if response == "ok") {
            return Ok(());
        }

        let sidecar = app
            .shell()
            .sidecar("cleaver-core")
            .map_err(|error| CoreError::Sidecar(error.to_string()))?;
        let (events, child) = match sidecar.args(["--daemon"]).env("DEBUG_MODE", "true").spawn() {
            Ok(spawned) => spawned,
            Err(error) => {
                if self.wait_for_core(Duration::from_secs(1)).await.is_ok() {
                    return Ok(());
                }
                return Err(CoreError::Sidecar(error.to_string()));
            }
        };

        let pid = child.pid();
        {
            let mut child_slot = self
                .child
                .lock()
                .map_err(|error| CoreError::Sidecar(error.to_string()))?;
            *child_slot = Some(child);
            self.child_exited.send_replace(false);
        }
        self.monitor_sidecar(app.clone(), pid, events);

        if let Err(error) = self.wait_for_core(Duration::from_secs(8)).await {
            self.kill_child();
            return Err(error);
        }

        Ok(())
    }

    async fn wait_for_core(&self, timeout: Duration) -> Result<(), CoreError> {
        let deadline = tokio::time::Instant::now() + timeout;

        loop {
            let last_error = match self.client.health_once().await {
                Ok(response) if response == "ok" => return Ok(()),
                Ok(response) => format!("unexpected health response: {response}"),
                Err(error) => error.to_string(),
            };

            if tokio::time::Instant::now() >= deadline {
                return Err(CoreError::Startup(last_error));
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }

    fn monitor_sidecar(
        &self,
        app: AppHandle,
        pid: u32,
        mut events: tokio::sync::mpsc::Receiver<CommandEvent>,
    ) {
        let child_exited = self.child_exited.clone();
        tauri::async_runtime::spawn(async move {
            while let Some(event) = events.recv().await {
                match event {
                    CommandEvent::Stdout(line) => {
                        eprintln!(
                            "cleaver-core: {}",
                            String::from_utf8_lossy(&line).trim_end()
                        );
                    }
                    CommandEvent::Stderr(line) => {
                        eprintln!(
                            "cleaver-core stderr: {}",
                            String::from_utf8_lossy(&line).trim_end()
                        );
                    }
                    CommandEvent::Error(error) => {
                        eprintln!("cleaver-core process error: {error}");
                    }
                    CommandEvent::Terminated(payload) => {
                        eprintln!("cleaver-core exited: {payload:?}");
                        if let Ok(mut child_slot) = app.state::<CoreState>().child.lock() {
                            if child_slot.as_ref().is_none_or(|child| child.pid() == pid) {
                                child_slot.take();
                                child_exited.send_replace(true);
                            }
                        }
                        break;
                    }
                    _ => {}
                }
            }
        });
    }

    fn kill_child(&self) {
        let child = self.child.lock().ok().and_then(|mut slot| slot.take());
        if let Some(child) = child {
            let _ = child.kill();
        }
    }

    pub async fn shutdown(&self) {
        let child = self.child.lock().ok().and_then(|mut slot| slot.take());
        let Some(child) = child else {
            return;
        };

        let mut exited = self.child_exited.subscribe();
        let _ = tokio::time::timeout(
            Duration::from_secs(2),
            self.client.empty(IpcOperation::Shutdown, Value::Null),
        )
        .await;

        let exited_cleanly = tokio::time::timeout(Duration::from_secs(10), async {
            while !*exited.borrow() {
                if exited.changed().await.is_err() {
                    break;
                }
            }
        })
        .await
        .is_ok();

        if !exited_cleanly {
            let _ = child.kill();
        }
    }

    pub async fn stop_for_update(&self) -> bool {
        let _ = tokio::time::timeout(
            Duration::from_secs(2),
            self.client.empty(IpcOperation::Shutdown, Value::Null),
        )
        .await;

        if self.wait_until_stopped(Duration::from_secs(10)).await {
            return true;
        }

        self.kill_child();
        self.wait_until_stopped(Duration::from_secs(3)).await
    }

    async fn wait_until_stopped(&self, timeout: Duration) -> bool {
        let deadline = tokio::time::Instant::now() + timeout;

        loop {
            let health = self.client.health_once().await;
            let core_down = !matches!(health, Ok(response) if response == "ok");
            let child_gone = self.child.lock().map_or(true, |slot| slot.is_none());
            if core_down && child_gone {
                return true;
            }

            if tokio::time::Instant::now() >= deadline {
                return false;
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }

    pub fn begin_shutdown(&self) -> bool {
        self.shutdown_started
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_ok()
    }

    pub fn shutdown_complete(&self) -> bool {
        self.shutdown_complete.load(Ordering::Acquire)
    }

    pub fn mark_shutdown_complete(&self) {
        self.shutdown_complete.store(true, Ordering::Release);
    }
}

#[tauri::command]
pub async fn core_health(state: State<'_, CoreState>) -> Result<String, CoreError> {
    state.client.text(IpcOperation::Health, Value::Null).await
}

#[tauri::command]
pub async fn core_status(state: State<'_, CoreState>) -> Result<Value, CoreError> {
    state.client.json(IpcOperation::Status, Value::Null).await
}

#[tauri::command]
pub async fn core_stop_for_update(state: State<'_, CoreState>) -> Result<(), String> {
    if state.stop_for_update().await {
        Ok(())
    } else {
        Err("The recording core did not stop, so the update was not installed.".to_string())
    }
}

#[tauri::command]
pub async fn core_ensure_running(
    app: AppHandle,
    state: State<'_, CoreState>,
) -> Result<(), String> {
    state
        .ensure_running(&app)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn record_start(state: State<'_, CoreState>) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::RecordStart, Value::Null)
        .await
}

#[tauri::command]
pub async fn record_stop(state: State<'_, CoreState>) -> Result<(), CoreError> {
    state
        .client
        .empty(IpcOperation::RecordStop, Value::Null)
        .await
}

#[tauri::command]
pub async fn copy_clip_to_clipboard(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let clip_path = PathBuf::from(path);
        if !clip_path.is_file() {
            return Err("Clip file was not found".to_string());
        }

        let clipboard = ClipboardContext::new()
            .map_err(|error| format!("Could not access the system clipboard: {error}"))?;
        clipboard
            .set_files(vec![clip_path.to_string_lossy().into_owned()])
            .map_err(|error| format!("Could not copy the clip to the clipboard: {error}"))
    })
    .await
    .map_err(|error| format!("Clipboard operation failed: {error}"))?
}

#[tauri::command]
pub async fn record_mark(
    label: Option<String>,
    state: State<'_, CoreState>,
) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::RecordMark, json!({ "label": label }))
        .await
}

#[tauri::command]
pub async fn settings_get(state: State<'_, CoreState>) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::SettingsGet, Value::Null)
        .await
}

#[tauri::command]
pub async fn settings_update(
    settings: Value,
    state: State<'_, CoreState>,
) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::SettingsUpdate, settings)
        .await
}

#[tauri::command]
pub async fn playback_status(state: State<'_, CoreState>) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::PlaybackStatus, Value::Null)
        .await
}

#[tauri::command]
pub async fn playback_manifest(state: State<'_, CoreState>) -> Result<String, CoreError> {
    state
        .client
        .text(IpcOperation::PlaybackManifest, Value::Null)
        .await
}

#[tauri::command]
pub async fn playback_video_init(state: State<'_, CoreState>) -> Result<Response, CoreError> {
    let bytes = state
        .client
        .bytes(IpcOperation::PlaybackVideoInit, Value::Null)
        .await?;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn playback_video_segment(
    id: String,
    state: State<'_, CoreState>,
) -> Result<Response, CoreError> {
    let bytes = state
        .client
        .bytes(IpcOperation::PlaybackVideoSegment, json!({ "id": id }))
        .await?;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn playback_thumbnail(
    id: String,
    state: State<'_, CoreState>,
) -> Result<Response, CoreError> {
    let bytes = state
        .client
        .bytes(IpcOperation::PlaybackThumbnail, json!({ "id": id }))
        .await?;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn playback_audio_init(state: State<'_, CoreState>) -> Result<Response, CoreError> {
    let bytes = state
        .client
        .bytes(IpcOperation::PlaybackAudioInit, Value::Null)
        .await?;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn playback_audio_segment(
    id: String,
    state: State<'_, CoreState>,
) -> Result<Response, CoreError> {
    let bytes = state
        .client
        .bytes(IpcOperation::PlaybackAudioSegment, json!({ "id": id }))
        .await?;
    Ok(Response::new(bytes))
}

#[tauri::command(rename_all = "camelCase")]
pub async fn clip_export(
    duration_seconds: Option<f64>,
    start_seconds: Option<f64>,
    end_seconds: Option<f64>,
    state: State<'_, CoreState>,
) -> Result<Value, CoreError> {
    state
        .client
        .json(
            IpcOperation::ClipExport,
            json!({
                "duration_seconds": duration_seconds,
                "start_seconds": start_seconds,
                "end_seconds": end_seconds,
            }),
        )
        .await
}

#[tauri::command]
pub async fn clip_rename(
    id: String,
    title: String,
    state: State<'_, CoreState>,
) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::ClipRename, json!({ "id": id, "title": title }))
        .await
}

#[tauri::command]
pub async fn clip_delete(id: String, state: State<'_, CoreState>) -> Result<(), CoreError> {
    state
        .client
        .empty(IpcOperation::ClipDelete, json!({ "id": id }))
        .await
}

#[tauri::command]
pub async fn clip_trim(
    path: String,
    from: f64,
    to: f64,
    state: State<'_, CoreState>,
) -> Result<(), CoreError> {
    state
        .client
        .empty(
            IpcOperation::ClipTrim,
            json!({ "path": path, "from": from, "to": to }),
        )
        .await
}

#[tauri::command]
pub async fn recordings_list(state: State<'_, CoreState>) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::RecordingsList, Value::Null)
        .await
}

#[tauri::command(rename_all = "camelCase")]
pub async fn recording_markers_list(
    recording_id: String,
    state: State<'_, CoreState>,
) -> Result<Value, CoreError> {
    state
        .client
        .json(
            IpcOperation::RecordingMarkersList,
            json!({ "id": recording_id }),
        )
        .await
}

#[tauri::command]
pub async fn clips_list(
    limit: Option<u32>,
    state: State<'_, CoreState>,
) -> Result<Value, CoreError> {
    state
        .client
        .json(IpcOperation::ClipsList, json!({ "limit": limit }))
        .await
}
