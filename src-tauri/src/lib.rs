mod commands;
mod core_client;
use tauri::Manager;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(commands::CoreState::new())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let state = app.state::<commands::CoreState>();
            tauri::async_runtime::block_on(state.ensure_running(app.handle()))
                .map_err(|error| std::io::Error::other(error.to_string()))?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            commands::core_health,
            commands::core_status,
            commands::core_stop_for_update,
            commands::core_ensure_running,
            commands::record_start,
            commands::record_stop,
            commands::copy_clip_to_clipboard,
            commands::record_mark,
            commands::settings_get,
            commands::settings_update,
            commands::playback_status,
            commands::playback_manifest,
            commands::playback_video_init,
            commands::playback_video_segment,
            commands::playback_thumbnail,
            commands::playback_audio_init,
            commands::playback_audio_segment,
            commands::clip_export,
            commands::clip_rename,
            commands::clip_delete,
            commands::clip_trim,
            commands::recordings_list,
            commands::recording_markers_list,
            commands::clips_list
        ])
        .build(tauri::generate_context!())
        .expect("error while running tauri application");

    app.run(|app_handle, event| {
        if let tauri::RunEvent::ExitRequested { api, .. } = event {
            let state = app_handle.state::<commands::CoreState>();
            if state.shutdown_complete() {
                return;
            }

            api.prevent_exit();
            if state.begin_shutdown() {
                let app_handle = app_handle.clone();
                tauri::async_runtime::spawn(async move {
                    app_handle.state::<commands::CoreState>().shutdown().await;
                    app_handle
                        .state::<commands::CoreState>()
                        .mark_shutdown_complete();
                    app_handle.exit(0);
                });
            }
        }
    });
}
