use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde_json::json;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

#[derive(Default)]
pub struct WatchShared {
    watcher: Mutex<Option<RecommendedWatcher>>,
    recent: Mutex<HashMap<PathBuf, Instant>>,
    pending: Mutex<HashSet<PathBuf>>,
    flushing: AtomicBool,
}

impl WatchShared {
    /// Ignore events for paths we just wrote ourselves.
    pub fn mark_write(&self, path: &Path) {
        let mut g = self.recent.lock().unwrap();
        let now = Instant::now();
        g.retain(|_, t| now.duration_since(*t) < Duration::from_secs(3));
        g.insert(path.to_path_buf(), now);
    }

    fn is_self_write(&self, path: &Path) -> bool {
        let now = Instant::now();
        let mut g = self.recent.lock().unwrap();
        g.retain(|_, t| now.duration_since(*t) < Duration::from_secs(3));
        g.contains_key(path)
    }
}

pub fn start_watch(app: AppHandle, shared: &Arc<WatchShared>, root: &Path) -> notify::Result<()> {
    let root_owned = root.to_path_buf();
    let shared_for_cb = Arc::clone(shared);

    let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(ev) = res else { return };
        match ev.kind {
            EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_) | EventKind::Any => {}
            _ => return,
        }
        let mut to_push: Vec<PathBuf> = Vec::new();
        for p in ev.paths {
            if p.is_dir() {
                continue;
            }
            if shared_for_cb.is_self_write(&p) {
                continue;
            }
            to_push.push(p);
        }
        if to_push.is_empty() {
            return;
        }
        schedule_flush(&app, &shared_for_cb, to_push);
    })?;

    watcher.watch(&root_owned, RecursiveMode::Recursive)?;
    *shared.watcher.lock().unwrap() = Some(watcher);
    Ok(())
}

pub fn stop_watch(shared: &Arc<WatchShared>) {
    *shared.watcher.lock().unwrap() = None;
}

fn schedule_flush(app: &AppHandle, shared: &Arc<WatchShared>, paths: Vec<PathBuf>) {
    {
        let mut pending = shared.pending.lock().unwrap();
        for p in paths {
            pending.insert(p);
        }
    }
    if shared.flushing.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    let shared = Arc::clone(shared);
    let _ = thread::Builder::new()
        .name("folio-watch-flush".into())
        .spawn(move || {
            thread::sleep(Duration::from_millis(250));
            let files: Vec<String> = {
                let mut pending = shared.pending.lock().unwrap();
                shared.flushing.store(false, Ordering::SeqCst);
                pending
                    .drain()
                    .map(|p| p.to_string_lossy().replace('\\', "/"))
                    .collect()
            };
            if files.is_empty() {
                return;
            }
            let _ = app.emit("deck-changed", json!({ "files": files }));
        });
}
