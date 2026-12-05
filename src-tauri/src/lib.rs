mod agent;
mod commands;
mod deck;
mod mcp;
mod server;
mod watch;
mod ziputil;

use std::path::PathBuf;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let server = server::DeckServer::start(PathBuf::new())
                .map_err(std::io::Error::other)?;
            app.manage(commands::AppState::new(server));
            app.manage(agent::OcState::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::server_info,
            commands::print_view_url,
            commands::open_deck,
            commands::close_deck,
            commands::reload_deck,
            commands::find_example_deck,
            commands::save_manifest_cmd,
            commands::read_page,
            commands::write_page,
            commands::create_page,
            commands::delete_page,
            commands::replace_page,
            commands::import_pages,
            commands::inspect_paths,
            commands::page_mtimes,
            commands::export_zip,
            commands::save_asset,
            commands::create_deck,
            agent::agent_http,
            agent::agent_opencode_start,
            agent::agent_opencode_status,
            agent::agent_opencode_stop
        ])
        .build(tauri::generate_context!())
        .expect("error while running tauri application");

    app.run(|handle, event| {
        if let tauri::RunEvent::Exit = event
            && let Some(oc) = handle.try_state::<agent::OcState>()
        {
            oc.stop();
        }
    });
}
