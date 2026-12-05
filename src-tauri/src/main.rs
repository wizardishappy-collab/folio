// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(target_os = "linux")]
    linux::prepare();

    tauri_app_lib::run()
}

#[cfg(target_os = "linux")]
mod linux {
    /// WebKitGTK's DMA-BUF renderer leaves the window blank on some NVIDIA
    /// driver / compositor combinations (a long-standing WebKit issue).
    /// Fall back to the shared-memory renderer on NVIDIA systems. Set
    /// `WEBKIT_DISABLE_DMABUF_RENDERER` yourself to skip the override.
    pub fn prepare() {
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_some() {
            return;
        }
        if std::path::Path::new("/proc/driver/nvidia/version").exists() {
            // SAFETY: called before any threads are spawned, at the very
            // start of `main`.
            unsafe {
                std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
            }
        }
    }
}
