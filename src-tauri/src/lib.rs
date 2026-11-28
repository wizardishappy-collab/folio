mod commands;
mod deck;
mod server;
mod watch;

use std::path::PathBuf;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let server = server::DeckServer::start(PathBuf::new())
                .map_err(std::io::Error::other)?;
            app.manage(commands::AppState::new(server));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::server_info,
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
            commands::page_mtimes
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
