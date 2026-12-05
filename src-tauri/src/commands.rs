use crate::deck::{self, Deck, Manifest, PageEntry};
use crate::server::DeckServer;
use crate::watch::{self, WatchShared};
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::SystemTime;
use tauri::{AppHandle, State};

pub struct AppState {
    pub server: DeckServer,
    pub deck_root: Mutex<PathBuf>,
    pub watch: Arc<WatchShared>,
}

impl AppState {
    pub fn new(server: DeckServer) -> Self {
        AppState {
            server,
            deck_root: Mutex::new(PathBuf::new()),
            watch: Arc::new(WatchShared::default()),
        }
    }

    pub fn root(&self) -> Result<PathBuf, String> {
        let r = self.deck_root.lock().unwrap().clone();
        if r.as_os_str().is_empty() {
            Err("尚未打开演示文稿".into())
        } else if !r.is_dir() {
            Err("演示文稿文件夹不存在".into())
        } else {
            Ok(r)
        }
    }
}

fn mtime_ms(p: &Path) -> u64 {
    fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn resolve(root: &Path, rel: &str) -> Result<PathBuf, String> {
    if !deck::is_safe_relative(rel) {
        return Err("非法的文件路径".into());
    }
    Ok(root.join(rel))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerInfo {
    pub port: u16,
    pub base: String,
}

#[tauri::command]
pub fn server_info(state: State<'_, AppState>) -> ServerInfo {
    ServerInfo {
        port: state.server.port,
        base: state.server.base_url(),
    }
}

/// URL of the print/PDF view (opened in the system browser).
#[tauri::command]
pub fn print_view_url(state: State<'_, AppState>) -> String {
    state.server.print_url()
}

#[tauri::command]
pub fn open_deck(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<Deck, String> {
    let root = PathBuf::from(path.trim());
    if !root.is_dir() {
        return Err(format!("文件夹不存在: {}", root.display()));
    }
    let root = if let Ok(c) = fs::canonicalize(&root) {
        // strip the Windows UNC prefix so URLs/paths stay readable
        let s = c.to_string_lossy().replace("\\\\?\\", "");
        PathBuf::from(s)
    } else {
        root
    };

    let (manifest, existed) = deck::load_manifest(&root).map_err(|e| format!("读取失败: {e}"))?;
    if !existed && !manifest.pages.is_empty() {
        let _ = deck::save_manifest(&root, &manifest);
    }

    state.server.set_root(root.clone());
    *state.deck_root.lock().unwrap() = root.clone();
    let _ = watch::start_watch(app, &state.watch, &root);

    Ok(Deck {
        root: root.to_string_lossy().replace('\\', "/"),
        manifest,
        manifest_mtime_ms: deck::manifest_mtime(&root),
    })
}

#[tauri::command]
pub fn close_deck(state: State<'_, AppState>) -> Result<(), String> {
    watch::stop_watch(&state.watch);
    state.server.set_root(PathBuf::new());
    *state.deck_root.lock().unwrap() = PathBuf::new();
    Ok(())
}

#[tauri::command]
pub fn save_manifest_cmd(
    state: State<'_, AppState>,
    manifest: Manifest,
) -> Result<u64, String> {
    let root = state.root()?;
    deck::save_manifest(&root, &manifest).map_err(|e| format!("保存目录失败: {e}"))?;
    let p = root.join(deck::MANIFEST_FILE);
    state.watch.mark_write(&p);
    Ok(mtime_ms(&p))
}

/// Re-read manifest + mtimes without restarting the watcher.
#[tauri::command]
pub fn reload_deck(state: State<'_, AppState>) -> Result<Deck, String> {
    let root = state.root()?;
    let (manifest, _) = deck::load_manifest(&root).map_err(|e| format!("读取失败: {e}"))?;
    Ok(Deck {
        root: root.to_string_lossy().replace('\\', "/"),
        manifest,
        manifest_mtime_ms: deck::manifest_mtime(&root),
    })
}

/// Locate a bundled demo deck: first the app's resource directory (installer
/// builds), then the repo / portable-zip layout around the executable.
#[tauri::command]
pub fn find_example_deck(app: AppHandle, lang: String) -> Option<String> {
    use tauri::Manager;

    // English UI opens the English showcase first; Chinese opens the
    // original Chinese walkthrough.
    let names: [&str; 2] = if lang == "zh" {
        ["example-deck", "showcase"]
    } else {
        ["showcase", "example-deck"]
    };

    let is_deck = |dir: &Path| dir.join(deck::MANIFEST_FILE).is_file();

    if let Ok(resources) = app.path().resource_dir() {
        for name in names {
            let cand = resources.join(name);
            if is_deck(&cand) {
                return Some(cand.to_string_lossy().replace('\\', "/"));
            }
        }
    }

    let mut roots: Vec<PathBuf> = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        roots.push(cwd);
    }
    if let Some(p) = std::env::current_exe()
        .ok()
        .and_then(|e| e.parent().map(|x| x.to_path_buf()))
    {
        roots.push(p);
    }
    for start in roots {
        let mut dir: Option<PathBuf> = Some(start);
        for _ in 0..7 {
            let Some(d) = dir else { break };
            for name in names {
                let cand = d.join(name);
                if is_deck(&cand) {
                    return Some(cand.to_string_lossy().replace('\\', "/"));
                }
            }
            dir = d.parent().map(|p| p.to_path_buf());
        }
    }
    None
}

#[tauri::command]
pub fn read_page(state: State<'_, AppState>, file: String) -> Result<String, String> {
    let root = state.root()?;
    let abs = resolve(&root, &file)?;
    fs::read_to_string(&abs).map_err(|e| format!("读取失败: {e}"))
}

#[tauri::command]
pub fn write_page(
    state: State<'_, AppState>,
    file: String,
    content: String,
) -> Result<u64, String> {
    let root = state.root()?;
    let abs = resolve(&root, &file)?;
    state.watch.mark_write(&abs);
    fs::write(&abs, content).map_err(|e| format!("写入失败: {e}"))?;
    Ok(mtime_ms(&abs))
}

/// Create a page file + manifest entry. Returns the updated manifest.
#[tauri::command]
pub fn create_page(
    state: State<'_, AppState>,
    title: String,
    template: String,
    after: i32,
) -> Result<(Manifest, String), String> {
    let root = state.root()?;
    let (mut manifest, _) = deck::load_manifest(&root).map_err(|e| e.to_string())?;

    let title = title.trim().to_string();
    let title = if title.is_empty() { "未命名页面".into() } else { title };

    let pages_dir_exists = root.join("pages").is_dir();
    let has_root_html = fs::read_dir(&root)
        .map(|rd| {
            rd.flatten().any(|e| {
                let ext = e
                    .path()
                    .extension()
                    .map(|x| x.to_string_lossy().to_lowercase())
                    .unwrap_or_default();
                ext == "html" || ext == "htm"
            })
        })
        .unwrap_or(false);
    let dir = if pages_dir_exists || !has_root_html {
        root.join("pages")
    } else {
        root.clone()
    };
    fs::create_dir_all(&dir).map_err(|e| format!("创建目录失败: {e}"))?;

    let abs = deck::unique_page_path(&dir, &title);

    let rel = deck::relativize(&root, &abs).ok_or("路径计算失败")?;
    let body = deck::render_template(&template, &title);
    fs::write(&abs, body).map_err(|e| format!("写入失败: {e}"))?;
    state.watch.mark_write(&abs);

    let entry = PageEntry {
        id: deck::new_id(),
        file: rel.clone(),
        title,
        section: manifest.sections.last().map(|s| s.id.clone()),
        notes: None,
    };
    if after >= 0 && (after as usize) <= manifest.pages.len() {
        manifest.pages.insert(after as usize, entry);
    } else {
        manifest.pages.push(entry);
    }
    deck::save_manifest(&root, &manifest).map_err(|e| format!("保存目录失败: {e}"))?;
    state
        .watch
        .mark_write(&root.join(deck::MANIFEST_FILE));

    Ok((manifest, rel))
}

#[tauri::command]
pub fn delete_page(state: State<'_, AppState>, file: String) -> Result<Manifest, String> {
    let root = state.root()?;
    let abs = resolve(&root, &file)?;
    let (mut manifest, _) = deck::load_manifest(&root).map_err(|e| e.to_string())?;
    manifest.pages.retain(|p| p.file != file);
    if abs.exists() {
        state.watch.mark_write(&abs);
        let _ = fs::remove_file(&abs);
    }
    deck::save_manifest(&root, &manifest).map_err(|e| format!("保存目录失败: {e}"))?;
    state
        .watch
        .mark_write(&root.join(deck::MANIFEST_FILE));
    Ok(manifest)
}

/// Copy an external html file over one of the deck's pages.
#[tauri::command]
pub fn replace_page(
    state: State<'_, AppState>,
    source: String,
    file: String,
) -> Result<String, String> {
    let root = state.root()?;
    let src = PathBuf::from(&source);
    let ext = src
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    if ext != "html" && ext != "htm" {
        return Err("只能替换为 .html 文件".into());
    }
    if !src.is_file() {
        return Err(format!("文件不存在: {source}"));
    }
    let abs = resolve(&root, &file)?;
    let data = fs::read(&src).map_err(|e| format!("读取失败: {e}"))?;
    state.watch.mark_write(&abs);
    fs::write(&abs, data).map_err(|e| format!("写入失败: {e}"))?;
    Ok(file)
}

#[tauri::command]
pub fn page_mtimes(state: State<'_, AppState>) -> Result<HashMap<String, u64>, String> {
    let root = state.root()?;
    let manifest = deck::load_manifest(&root).map(|(m, _)| m).map_err(|e| e.to_string())?;
    let mut out = HashMap::new();
    for p in &manifest.pages {
        if let Some(rel) = deck::relativize(&root, &root.join(&p.file)) {
            out.insert(rel, mtime_ms(&root.join(&p.file)));
        }
    }
    Ok(out)
}

/// Import dragged files/folders (html pages + companion assets + folder
/// hierarchies) into the current deck. Returns `(manifest, pagesAdded)`.
#[tauri::command]
pub fn import_pages(
    state: State<'_, AppState>,
    sources: Vec<String>,
) -> Result<(Manifest, usize), String> {
    let root = state.root()?;
    let (manifest, added) =
        deck::import_sources(&root, &sources).map_err(|e| format!("导入失败: {e}"))?;
    state
        .watch
        .mark_write(&root.join(deck::MANIFEST_FILE));
    Ok((manifest, added))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathInfo {
    pub path: String,
    pub is_dir: bool,
    pub has_deck: bool,
    pub is_html: bool,
}

/// Classify dropped paths (the webview cannot stat them without the fs plugin).
#[tauri::command]
pub fn inspect_paths(paths: Vec<String>) -> Vec<PathInfo> {
    paths
        .into_iter()
        .map(|p| {
            let path = PathBuf::from(&p);
            let is_dir = path.is_dir();
            let ext = path
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            PathInfo {
                path: p,
                is_dir,
                has_deck: is_dir && path.join(deck::MANIFEST_FILE).is_file(),
                is_html: ext == "html" || ext == "htm" || ext == "xhtml",
            }
        })
        .collect()
}

/// Zip the current deck folder into the user-chosen path.
#[tauri::command]
pub fn export_zip(state: State<'_, AppState>, dest: String) -> Result<usize, String> {
    let root = state.root()?;
    let target = PathBuf::from(&dest);
    if target.is_dir() {
        return Err("目标路径是文件夹，请选择 .zip 文件".into());
    }
    if let Some(parent) = target.parent()
        && !parent.as_os_str().is_empty()
        && !parent.is_dir()
    {
        return Err("目标文件夹不存在".into());
    }
    crate::ziputil::write_zip(&root, &target).map_err(|e| format!("导出失败: {e}"))
}

/// Files written into a freshly created deck folder.
const STARTER_THEME: &str = r#"/* Starter deck — shared theme */
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body {
  background: #f6f7fb;
  color: #1b2233;
  font-family: "Segoe UI", Inter, "Helvetica Neue", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  overflow: hidden;
}
.slide {
  position: relative; height: 100%;
  padding: 6vh 6vw 5vh;
  display: flex; flex-direction: column; justify-content: center;
  overflow: hidden;
}
.kicker {
  font-size: clamp(11px, .82vw, 15px);
  font-weight: 700; letter-spacing: .22em; text-transform: uppercase;
  color: #4f6ef7; margin-bottom: 2.4vh;
}
h1 {
  margin: 0 0 3vh;
  font-size: clamp(32px, 4.6vw, 74px);
  line-height: 1.06; letter-spacing: -.02em; font-weight: 720;
}
.lead {
  margin: 0; max-width: 56ch;
  font-size: clamp(14px, 1.35vw, 23px); line-height: 1.6; color: #4a5468;
}
.grid { display: grid; gap: 1.4vw; }
.g3 { grid-template-columns: repeat(3, 1fr); }
.card {
  border: 1px solid #e3e7f0; border-radius: 16px; background: #fff;
  padding: 1.7vw; box-shadow: 0 14px 34px rgba(20, 30, 60, .06);
}
.card h3 { margin: 0 0 .6em; font-size: clamp(15px, 1.2vw, 22px); letter-spacing: -.01em; }
.card p { margin: 0; color: #5a6478; line-height: 1.55; font-size: clamp(13px, .98vw, 18px); }
.rows { display: flex; flex-direction: column; gap: 2.2vh; }
.row { display: flex; gap: 1vw; align-items: flex-start; font-size: clamp(15px, 1.3vw, 24px); color: #2a3346; }
.row .n {
  flex: none; width: 1.9em; height: 1.9em; display: grid; place-items: center;
  border-radius: 50%; background: #4f6ef7; color: #fff; font-weight: 700; font-size: .78em;
}
.chips { display: flex; flex-wrap: wrap; gap: .6em; margin-top: 3.4vh; }
.chip {
  padding: .5em .95em; border-radius: 999px;
  font-size: clamp(11px, .82vw, 15px); font-weight: 600; color: #4f5b75;
  border: 1px solid #dfe4ef; background: #fff;
}
.foot {
  position: absolute; left: 6vw; right: 6vw; bottom: 3.6vh;
  display: flex; justify-content: space-between; color: #9aa2b4;
  font-size: clamp(10px, .74vw, 13px); letter-spacing: .03em;
}
"#;

const STARTER_PAGES: [(&str, &str); 3] = [
    (
        "pages/01-cover.html",
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="stylesheet" href="../theme.css" />
</head>
<body>
<section class="slide">
  <div class="kicker">Your title</div>
  <h1>Say something<br>worth remembering.</h1>
  <p class="lead">Replace this text with your opening. Keep it short, concrete, and about the audience.</p>
  <div class="chips">
    <span class="chip">One idea</span>
    <span class="chip">Per slide</span>
    <span class="chip">No paragraphs</span>
  </div>
  <div class="foot"><span><b>Your deck</b></span><span>01 / 03</span></div>
</section>
</body>
</html>
"#,
    ),
    (
        "pages/02-ideas.html",
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="stylesheet" href="../theme.css" />
</head>
<body>
<section class="slide">
  <div class="kicker">Ideas</div>
  <h1>Three things to say.</h1>
  <div class="grid g3">
    <div class="card"><h3>First</h3><p>The strongest point goes first. Make it bold and self-contained.</p></div>
    <div class="card"><h3>Second</h3><p>Back it up with a number, a story, or a before-and-after.</p></div>
    <div class="card"><h3>Third</h3><p>Close the loop and point to what happens next.</p></div>
  </div>
  <div class="foot"><span><b>Your deck</b></span><span>02 / 03</span></div>
</section>
</body>
</html>
"#,
    ),
    (
        "pages/03-next.html",
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="stylesheet" href="../theme.css" />
</head>
<body>
<section class="slide">
  <div class="kicker">Next steps</div>
  <h1>What happens next.</h1>
  <div class="rows">
    <div class="row"><span class="n">1</span><span>Pick the one action you want the audience to take.</span></div>
    <div class="row"><span class="n">2</span><span>Write it down here, then trim it until it fits in one line.</span></div>
    <div class="row"><span class="n">3</span><span>Add your name, a link, or where to find you.</span></div>
  </div>
  <div class="foot"><span><b>Your deck</b></span><span>03 / 03</span></div>
</section>
</body>
</html>
"#,
    ),
];

const STARTER_MANIFEST: &str = r#"{
  "version": 2,
  "title": "My Deck",
  "description": "",
  "sections": [
    { "id": "main", "title": "Main" }
  ],
  "pages": [
    { "id": "p1", "file": "pages/01-cover.html", "title": "Cover", "section": "main" },
    { "id": "p2", "file": "pages/02-ideas.html", "title": "Ideas", "section": "main" },
    { "id": "p3", "file": "pages/03-next.html", "title": "Next steps", "section": "main" }
  ]
}
"#;

/// Create a starter deck inside `parent` and return its folder path.
#[tauri::command]
pub fn create_deck(parent: String) -> Result<String, String> {
    let parent = PathBuf::from(parent.trim());
    if !parent.is_dir() {
        return Err("目标文件夹不存在".into());
    }
    let mut root = parent.join("My Deck");
    let mut n = 1;
    while root.exists() {
        root = parent.join(format!("My Deck {n}"));
        n += 1;
    }
    fs::create_dir_all(root.join("pages")).map_err(|e| format!("创建文件夹失败: {e}"))?;
    fs::write(root.join("theme.css"), STARTER_THEME).map_err(|e| format!("写入失败: {e}"))?;
    for (rel, content) in STARTER_PAGES {
        fs::write(root.join(rel), content).map_err(|e| format!("写入失败: {e}"))?;
    }
    fs::write(root.join(deck::MANIFEST_FILE), STARTER_MANIFEST).map_err(|e| format!("写入失败: {e}"))?;
    Ok(root.to_string_lossy().replace('\\', "/"))
}

/// Save a pasted image into `<deck>/assets/` and return its deck-relative path.
#[tauri::command]
pub fn save_asset(
    state: State<'_, AppState>,
    name: String,
    data: String,
) -> Result<String, String> {
    use base64::{Engine as _, engine::general_purpose::STANDARD};

    let root = state.root()?;
    let bytes = STANDARD
        .decode(data.as_bytes())
        .map_err(|e| format!("图片解码失败: {e}"))?;

    let ext = Path::new(&name)
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .filter(|e| matches!(e.as_str(), "png" | "jpg" | "jpeg" | "gif" | "webp" | "svg" | "avif"))
        .unwrap_or_else(|| "png".into());
    let stem: String = Path::new(&name)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "image".into())
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '-'
            }
        })
        .take(60)
        .collect();
    let stem = if stem.is_empty() { "image".into() } else { stem };

    let dir = root.join("assets");
    fs::create_dir_all(&dir).map_err(|e| format!("创建 assets 目录失败: {e}"))?;
    let mut abs = dir.join(format!("{stem}.{ext}"));
    let mut n = 1;
    while abs.exists() {
        abs = dir.join(format!("{stem}-{n}.{ext}"));
        n += 1;
    }
    fs::write(&abs, bytes).map_err(|e| format!("写入图片失败: {e}"))?;
    state.watch.mark_write(&abs);
    deck::relativize(&root, &abs).ok_or_else(|| "路径计算失败".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_starter_deck() {
        let dir = std::env::temp_dir().join(format!("folio-newdeck-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let root = create_deck(dir.to_string_lossy().to_string()).unwrap();
        let root = PathBuf::from(&root);
        assert!(root.join("deck.json").is_file());
        assert!(root.join("theme.css").is_file());
        assert!(root.join("pages/01-cover.html").is_file());
        assert!(root.join("pages/02-ideas.html").is_file());
        assert!(root.join("pages/03-next.html").is_file());
        let raw = fs::read_to_string(root.join("deck.json")).unwrap();
        assert!(raw.contains("My Deck"));
        let (m, existed) = crate::deck::load_manifest(&root).unwrap();
        assert!(existed);
        assert_eq!(m.pages.len(), 3);
        let _ = fs::remove_dir_all(&root);
        let _ = fs::remove_dir_all(&dir);
    }
}
