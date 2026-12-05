mod commands;
mod core_client;
use tauri::Manager;

#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg(desktop)]
fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(commands::CoreState::new())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(desktop)]
    let builder = builder.on_window_event(|window, event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = window.hide();
        }
    });

    let app = builder
        .setup(|app| {
            let state = app.state::<commands::CoreState>();
            tauri::async_runtime::block_on(state.ensure_running(app.handle()))
                .map_err(|error| std::io::Error::other(error.to_string()))?;

            #[cfg(desktop)]
            {
                let show = MenuItem::with_id(app, "show", "Show Cleaver", true, None::<&str>)?;
                let quit = MenuItem::with_id(app, "quit", "Quit Cleaver", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&show, &quit])?;

                TrayIconBuilder::new()
                    .icon(
                        app.default_window_icon()
                            .expect("default window icon is configured")
                            .clone(),
                    )
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id().as_ref() {
                        "show" => show_main_window(app),
                        "quit" => app.exit(0),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            show_main_window(tray.app_handle());
                        }
                    })
                    .build(app)?;
            }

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
