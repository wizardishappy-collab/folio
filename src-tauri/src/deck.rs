use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

pub const MANIFEST_FILE: &str = "deck.json";
pub const MANIFEST_VERSION: u32 = 2;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub id: String,
    pub title: String,
    /// Parent section id; absent means top level.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parent: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PageEntry {
    pub id: String,
    pub file: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub section: Option<String>,
    /// Speaker notes shown in the presenter drawer.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DeckSettings {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub show_page_numbers: Option<bool>,
}

/// Deck title: a plain string, or bilingual `{zh, en}` for multi-language UIs.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(untagged)]
pub enum DeckTitle {
    Plain(String),
    Bilingual { zh: String, en: String },
}

impl DeckTitle {
    pub fn is_empty(&self) -> bool {
        match self {
            DeckTitle::Plain(s) => s.trim().is_empty(),
            DeckTitle::Bilingual { zh, en } => {
                zh.trim().is_empty() && en.trim().is_empty()
            }
        }
    }

    /// Resolve for display in the given UI language (`"zh"` / `"en"`),
    /// falling back to the other language when the preferred one is blank.
    pub fn resolve(&self, lang: &str) -> String {
        match self {
            DeckTitle::Plain(s) => s.clone(),
            DeckTitle::Bilingual { zh, en } => {
                let (primary, secondary) = if lang == "en" {
                    (en, zh)
                } else {
                    (zh, en)
                };
                if !primary.trim().is_empty() {
                    primary.clone()
                } else {
                    secondary.clone()
                }
            }
        }
    }

    /// Best-effort single-line text for print views and logs (zh first).
    pub fn display(&self) -> String {
        self.resolve("zh")
    }
}

impl Default for DeckTitle {
    fn default() -> Self {
        DeckTitle::Plain(String::new())
    }
}

impl From<String> for DeckTitle {
    fn from(s: String) -> Self {
        DeckTitle::Plain(s)
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub version: u32,
    pub title: DeckTitle,
    #[serde(default)]
    pub description: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub settings: Option<DeckSettings>,
    #[serde(default)]
    pub sections: Vec<Section>,
    #[serde(default)]
    pub pages: Vec<PageEntry>,
}

impl Default for Manifest {
    fn default() -> Self {
        Manifest {
            version: MANIFEST_VERSION,
            title: DeckTitle::default(),
            description: String::new(),
            settings: None,
            sections: Vec::new(),
            pages: Vec::new(),
        }
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Deck {
    pub root: String,
    pub manifest: Manifest,
    #[serde(rename = "mtimeMs")]
    pub manifest_mtime_ms: u64,
}

pub fn new_id() -> String {
    uuid::Uuid::new_v4().simple().to_string()
}

/// Reject anything that could escape the deck root.
pub fn is_safe_relative(rel: &str) -> bool {
    if rel.is_empty() || rel.starts_with('/') || rel.starts_with('\\') {
        return false;
    }
    if rel.contains('\0') {
        return false;
    }
    let p = Path::new(rel);
    if p.has_root() {
        return false;
    }
    for c in p.components() {
        match c {
            Component::Normal(_) | Component::CurDir => {}
            _ => return false,
        }
    }
    true
}

/// `abs` must live inside `root`; returns the relative path (forward slashes).
pub fn relativize(root: &Path, abs: &Path) -> Option<String> {
    let normalize = |p: &Path| -> PathBuf {
        let mut out = PathBuf::new();
        for c in p.components() {
            match c {
                Component::CurDir => {}
                other => out.push(other.as_os_str()),
            }
        }
        out
    };
    let r = normalize(root);
    let a = normalize(abs);
    if a.starts_with(&r) {
        let rel = a.strip_prefix(&r).ok()?;
        Some(rel.to_string_lossy().replace('\\', "/"))
    } else {
        None
    }
}

pub fn mtime_of(p: &Path) -> u64 {
    fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn manifest_mtime(root: &Path) -> u64 {
    mtime_of(&root.join(MANIFEST_FILE))
}

/// Returns `(manifest, existed_before)`.
///
/// When the manifest exists, any html file discovered on disk but missing from
/// `pages[]` is appended (orphan merge) and the manifest is re-saved, so files
/// dropped into the folder appear automatically while config order stays
/// authoritative for everything already listed.
pub fn load_manifest(root: &Path) -> io::Result<(Manifest, bool)> {
    let path = root.join(MANIFEST_FILE);
    match fs::read_to_string(&path) {
        Ok(raw) => match serde_json::from_str::<Manifest>(&raw) {
            Ok(mut m) => {
                if m.title.is_empty() {
                    m.title = DeckTitle::Plain(default_title(root));
                }
                let added = merge_new_files(root, &mut m)?;
                if added > 0 {
                    save_manifest(root, &m)?;
                }
                Ok((m, true))
            }
            Err(_) => Ok((build_manifest(root), false)),
        },
        Err(_) => Ok((build_manifest(root), false)),
    }
}

fn default_title(root: &Path) -> String {
    root.file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "未命名演示".into())
}

/// Scan html files the same way everywhere: `pages/` recursively when it has
/// any, otherwise the deck root recursively. Companion directories (a folder
/// that sits next to an html file with the same stem, e.g. `report.html` +
/// `report/`) hold assets for that page and are never listed as pages.
fn discover_html_files(root: &Path) -> (Vec<PathBuf>, PathBuf) {
    let pages_dir = root.join("pages");
    let mut files: Vec<PathBuf> = Vec::new();
    if pages_dir.is_dir() {
        collect_html(&pages_dir, &mut files);
    }
    let base = if !files.is_empty() {
        pages_dir
    } else {
        collect_html(root, &mut files);
        root.to_path_buf()
    };
    files.sort_by_key(|p| {
        p.strip_prefix(root)
            .map(|s| s.to_string_lossy().to_lowercase())
            .unwrap_or_default()
    });
    (files, base)
}

/// Does `dir` have a sibling html/htm with the same stem? Then it is a
/// companion asset folder (`report/` next to `report.html`).
fn is_companion_dir(dir: &Path) -> bool {
    let (Some(name), Some(parent)) = (dir.file_name(), dir.parent()) else {
        return false;
    };
    let name = name.to_string_lossy();
    let Ok(rd) = fs::read_dir(parent) else {
        return false;
    };
    for e in rd.flatten() {
        let p = e.path();
        if !p.is_file() {
            continue;
        }
        let ext = p
            .extension()
            .map(|x| x.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if (ext == "html" || ext == "htm")
            && p.file_stem().is_some_and(|s| s.to_string_lossy().eq_ignore_ascii_case(&name))
        {
            return true;
        }
    }
    false
}

fn collect_html(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    for entry in rd.flatten() {
        let p = entry.path();
        if p.is_dir() {
            if is_companion_dir(&p) {
                continue;
            }
            collect_html(&p, out);
        } else {
            let ext = p
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            if ext == "html" || ext == "htm" {
                out.push(p);
            }
        }
    }
}

/// Directory segments of `file` relative to the scan base (`pages/` or root),
/// e.g. `["ch1", "ch2"]` for `pages/ch1/ch2/a.html`.
fn dir_segments(base: &Path, file: &Path) -> Vec<String> {
    file.parent()
        .and_then(|p| p.strip_prefix(base).ok())
        .map(|p| {
            p.components()
                .map(|c| c.as_os_str().to_string_lossy().to_string())
                .filter(|s| !s.is_empty() && s != ".")
                .collect()
        })
        .unwrap_or_default()
}

/// Ensure a section chain exists for the given directory segments; returns the
/// leaf section id (or `None` when the file sits at the scan base).
/// Section ids are the joined path (`ch1/ch2`) so they stay stable across scans.
fn ensure_section_chain(m: &mut Manifest, segs: &[String]) -> Option<String> {
    let mut parent: Option<String> = None;
    let mut leaf: Option<String> = None;
    let mut acc: Vec<String> = Vec::new();
    for seg in segs {
        acc.push(seg.clone());
        let id = acc.join("/");
        if !m.sections.iter().any(|s| s.id == id) {
            m.sections.push(Section {
                id: id.clone(),
                title: seg.clone(),
                parent: parent.clone(),
            });
        }
        parent = Some(id.clone());
        leaf = Some(id);
    }
    leaf
}

/// Append html files found on disk but missing from the manifest.
/// Returns how many pages were added.
pub fn merge_new_files(root: &Path, m: &mut Manifest) -> io::Result<usize> {
    let (files, base) = discover_html_files(root);
    let known: HashSet<String> = m.pages.iter().map(|p| p.file.clone()).collect();
    let mut added = 0usize;
    for p in files {
        let Some(rel) = relativize(root, &p) else { continue };
        if known.contains(&rel) {
            continue;
        }
        let title = title_of(&p).unwrap_or_else(|| stem_of(&p));
        let segs = dir_segments(&base, &p);
        let section = ensure_section_chain(m, &segs);
        m.pages.push(PageEntry {
            id: new_id(),
            file: rel,
            title,
            section,
            notes: None,
        });
        added += 1;
    }
    Ok(added)
}

/// Scan html files (recursive, companion-aware) into a fresh manifest, deriving
/// multi-level sections from the directory structure.
pub fn build_manifest(root: &Path) -> Manifest {
    let (files, base) = discover_html_files(root);
    let mut m = Manifest {
        version: MANIFEST_VERSION,
        title: DeckTitle::Plain(default_title(root)),
        description: String::new(),
        settings: None,
        sections: Vec::new(),
        pages: Vec::new(),
    };
    for p in &files {
        let rel = relativize(root, p).unwrap_or_default();
        let title = title_of(p).unwrap_or_else(|| stem_of(p));
        let segs = dir_segments(&base, p);
        let section = ensure_section_chain(&mut m, &segs);
        m.pages.push(PageEntry {
            id: new_id(),
            file: rel,
            title,
            section,
            notes: None,
        });
    }
    m
}

fn stem_of(p: &Path) -> String {
    p.file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "页面".into())
}

/// Pull `<title>` out of a document (cheap, not a full parser).
pub fn title_of(p: &Path) -> Option<String> {
    let raw = fs::read_to_string(p).ok()?;
    extract_title(&raw)
}

pub fn extract_title(html: &str) -> Option<String> {
    let lower = html.to_lowercase();
    let start = lower.find("<title")?;
    let open_rel = lower[start..].find('>')? + 1;
    let open_end = start + open_rel;
    let rest = &lower[open_end..];
    let end = rest.find("</title>")?;
    let raw = &html[open_end..open_end + end];
    let t = raw.trim();
    if t.is_empty() {
        None
    } else {
        Some(t.to_string())
    }
}

/// Turn a human title into a safe file name fragment.
pub fn slugify(title: &str) -> String {
    let mut out = String::new();
    for c in title.chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c.to_ascii_lowercase());
        } else if c == ' ' || c == '-' || c == '_' {
            out.push('-');
        }
    }
    let out = out.trim_matches('-').to_string();
    if out.is_empty() {
        "page".into()
    } else {
        out.chars().take(40).collect()
    }
}

pub const TEMPLATES: &[(&str, &str)] = &[
    (
        "blank",
        r#"<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 9vh 8vw; font-family: "Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; color: #16181d; background: #fff; line-height: 1.6; }
  h1 { font-size: clamp(30px, 5vw, 56px); margin: 0 0 .4em; letter-spacing: -.02em; }
  p  { font-size: 18px; color: #4a4f5a; max-width: 62ch; }
</style>
</head>
<body>
  <h1>{title}</h1>
  <p>在这里书写内容。页面高度不受限制，可以上下、水平滚动。</p>
</body>
</html>
"#,
    ),
    (
        "title",
        r#"<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; text-align: center;
         font-family: "Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
         color: #f4f5f7; background: radial-gradient(120% 120% at 50% 0%, #23262f 0%, #0f1114 60%); }
  h1 { font-size: clamp(40px, 7vw, 84px); margin: 0; letter-spacing: -.03em; font-weight: 650; }
  .sub { margin-top: 18px; font-size: 18px; color: #9aa0ac; letter-spacing: .18em; text-transform: uppercase; }
  .rule { width: 64px; height: 3px; margin: 28px auto 0; background: linear-gradient(90deg, #6d8cff, #a78bfa); border-radius: 3px; }
</style>
</head>
<body>
  <div>
    <h1>{title}</h1>
    <div class="rule"></div>
    <div class="sub">Subtitle</div>
  </div>
</body>
</html>
"#,
    ),
    (
        "columns",
        r#"<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 9vh 7vw; font-family: "Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; color: #16181d; background: #fff; line-height: 1.65; }
  h1 { font-size: clamp(28px, 4.4vw, 48px); margin: 0 0 1em; letter-spacing: -.02em; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 28px; }
  .card { border: 1px solid #e6e8ec; border-radius: 14px; padding: 22px; }
  .card h3 { margin: 0 0 8px; font-size: 18px; }
  .card p { margin: 0; color: #5a606c; font-size: 15px; }
</style>
</head>
<body>
  <h1>{title}</h1>
  <div class="cols">
    <div class="card"><h3>要点一</h3><p>简要说明。</p></div>
    <div class="card"><h3>要点二</h3><p>简要说明。</p></div>
    <div class="card"><h3>要点三</h3><p>简要说明。</p></div>
  </div>
</body>
</html>
"#,
    ),
];

pub fn render_template(key: &str, title: &str) -> String {
    let tpl = TEMPLATES
        .iter()
        .find(|(k, _)| *k == key)
        .map(|(_, v)| *v)
        .unwrap_or(TEMPLATES[0].1);
    tpl.replace("{title}", title)
}

pub fn save_manifest(root: &Path, manifest: &Manifest) -> io::Result<()> {
    let path = root.join(MANIFEST_FILE);
    let mut manifest = manifest.clone();
    manifest.version = MANIFEST_VERSION;
    let json = serde_json::to_string_pretty(&manifest)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    fs::write(path, json + "\n")
}

/// File name for a new page — no numeric prefixes; order lives in the config.
/// Chinese-only titles get a short random stem since `slugify` keeps ASCII only.
pub fn unique_page_path(dir: &Path, title: &str) -> PathBuf {
    let slug = slugify(title);
    let base = if slug == "page" && !title.chars().any(|c| c.is_ascii_alphanumeric()) {
        format!("p{}", &new_id()[..8])
    } else {
        slug
    };
    let mut path = dir.join(format!("{base}.html"));
    let mut k = 2;
    while path.exists() {
        path = dir.join(format!("{base}-{k}.html"));
        k += 1;
    }
    path
}

fn is_html_file(p: &Path) -> bool {
    p.is_file()
        && p.extension()
            .map(|e| {
                let e = e.to_string_lossy().to_lowercase();
                e == "html" || e == "htm"
            })
            .unwrap_or(false)
}

fn same_content(a: &Path, b: &Path) -> bool {
    match (fs::metadata(a), fs::metadata(b)) {
        (Ok(ma), Ok(mb)) => ma.len() == mb.len() && fs::read(a).ok() == fs::read(b).ok(),
        _ => false,
    }
}

/// Copy `src` to `dest`. Non-html assets: identical → skip, different →
/// overwrite (keeps relative refs working). Html: identical → skip, different →
/// never clobber an existing page; pick `name-2.html` etc.
fn copy_into(src: &Path, dest: &Path) -> io::Result<PathBuf> {
    if dest.exists() && same_content(src, dest) {
        return Ok(dest.to_path_buf());
    }
    if dest.exists() && is_html_file(dest) {
        let stem = dest
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_default();
        let ext = dest
            .extension()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "html".into());
        let mut k = 2;
        loop {
            let cand = dest.with_file_name(format!("{stem}-{k}.{ext}"));
            if !cand.exists() {
                fs::copy(src, &cand)?;
                return Ok(cand);
            }
            if same_content(src, &cand) {
                return Ok(cand);
            }
            k += 1;
        }
    }
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::copy(src, dest)?;
    Ok(dest.to_path_buf())
}

fn copy_tree_into(src: &Path, dest: &Path) -> io::Result<()> {
    fs::create_dir_all(dest)?;
    let rd = fs::read_dir(src)?;
    for e in rd.flatten() {
        let from = e.path();
        let to = dest.join(e.file_name());
        if from.is_dir() {
            copy_tree_into(&from, &to)?;
        } else {
            copy_into(&from, &to)?;
        }
    }
    Ok(())
}

fn dir_has_root_html(root: &Path) -> bool {
    fs::read_dir(root)
        .map(|rd| rd.flatten().any(|e| is_html_file(&e.path())))
        .unwrap_or(false)
}

/// Import dragged files/folders into the deck:
///
/// * a single html is copied to the deck's page directory, together with its
///   companion folder (`report.html` + `report/`) if present;
/// * a dropped folder is copied as itself, preserving the whole hierarchy, so
///   `ch1/ch2/a.html` keeps every level and directories become multi-level
///   sections;
/// * after copying, discovered htmls are merged into the manifest.
///
/// Returns `(manifest, pages_added)`.
pub fn import_sources(root: &Path, sources: &[String]) -> io::Result<(Manifest, usize)> {
    // Baseline before copying so we can report how many pages this import
    // contributed (`load_manifest` performs the orphan merge itself).
    let before = load_manifest(root)?.0.pages.len();

    let pages_dir = root.join("pages");
    let dest = if pages_dir.is_dir() || !dir_has_root_html(root) {
        pages_dir
    } else {
        root.to_path_buf()
    };
    fs::create_dir_all(&dest)?;

    for src in sources {
        let src = Path::new(src);
        if src.is_file() {
            let name = src
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            copy_into(src, &dest.join(&name))?;
            // A page may ship with a same-stem asset folder next to it
            // (`report.html` + `report/`); bring it along.
            let companion = if is_html_file(src) {
                src.parent().zip(src.file_stem()).map(|(p, s)| p.join(s))
            } else {
                None
            };
            if let Some(companion) = companion.filter(|c| c.is_dir()) {
                let stem = src.file_stem().unwrap_or_default();
                copy_tree_into(&companion, &dest.join(stem))?;
            }
        } else if src.is_dir() {
            // The dropped folder lands as itself inside the deck, so a
            // hierarchy like `ch1/ch2/a.html` keeps every level and each
            // directory becomes a (multi-level) section.
            let name = src
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            if name.is_empty() {
                continue;
            }
            copy_tree_into(src, &dest.join(&name))?;
        }
    }

    // Second load merges the freshly copied htmls into the manifest.
    let (m, _) = load_manifest(root)?;
    let added = m.pages.len().saturating_sub(before);
    if added > 0 {
        save_manifest(root, &m)?;
    }
    Ok((m, added))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs_are_file_safe() {
        assert_eq!(slugify("Hello World"), "hello-world");
        assert_eq!(slugify("  ***  "), "page");
        assert_eq!(slugify("Cover Page 01"), "cover-page-01");
    }

    #[test]
    fn extracts_titles() {
        let html = "<html><head><TITLE> 走进 Folio </title></head><body></body></html>";
        assert_eq!(extract_title(html).as_deref(), Some("走进 Folio"));
        assert_eq!(extract_title("<p>no title</p>"), None);
    }

    #[test]
    fn relativizes_inside_root() {
        let root = Path::new("D:/deck");
        assert_eq!(
            relativize(root, &root.join("pages/01.html")).as_deref(),
            Some("pages/01.html")
        );
        assert_eq!(relativize(root, Path::new("D:/other/x.html")), None);
    }

    #[test]
    fn templates_render() {
        let out = render_template("title", "我的封面");
        assert!(out.contains("<h1>我的封面</h1>"));
        assert!(!out.contains("{title}"));
        assert!(out.contains("<title>我的封面</title>"));
    }

    fn tempdeck(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("folio-deck-{}-{name}", uuid::Uuid::new_v4()));
        fs::create_dir_all(dir.join("pages")).unwrap();
        dir
    }

    fn write(p: &Path, body: &str) {
        if let Some(parent) = p.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        fs::write(p, body).unwrap();
    }

    #[test]
    fn v1_manifest_still_loads() {
        let dir = tempdeck("v1");
        write(
            &dir.join(MANIFEST_FILE),
            r#"{"version":1,"title":"旧","description":"","sections":[{"id":"a","title":"甲"}],"pages":[{"id":"p","file":"pages/x.html","title":"X","section":"a"}]}"#,
        );
        write(&dir.join("pages/x.html"), "<title>X</title>");
        let (m, existed) = load_manifest(&dir).unwrap();
        assert!(existed);
        assert_eq!(m.pages.len(), 1);
        assert_eq!(m.sections[0].parent, None);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn recursive_scan_skips_companion_dirs() {
        let dir = tempdeck("scan");
        write(&dir.join("pages/a.html"), "<title>A</title>");
        write(&dir.join("pages/ch1/ch2/b.html"), "<title>B</title>");
        write(&dir.join("pages/r.html"), "<title>R</title>");
        write(&dir.join("pages/r/frag.html"), "<title>frag</title>");
        let (m, _) = load_manifest(&dir).unwrap();
        let files: Vec<&str> = m.pages.iter().map(|p| p.file.as_str()).collect();
        assert_eq!(files.len(), 3, "got {files:?}");
        assert!(files.contains(&"pages/a.html"));
        assert!(files.contains(&"pages/ch1/ch2/b.html"));
        assert!(files.contains(&"pages/r.html"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn builds_multilevel_sections_from_dirs() {
        let dir = tempdeck("sections");
        write(&dir.join("pages/ch1/ch2/b.html"), "<title>B</title>");
        let m = build_manifest(&dir);
        assert_eq!(m.pages.len(), 1);
        assert_eq!(m.pages[0].section.as_deref(), Some("ch1/ch2"));
        let ch1 = m.sections.iter().find(|s| s.id == "ch1").unwrap();
        assert_eq!(ch1.parent, None);
        let ch2 = m.sections.iter().find(|s| s.id == "ch1/ch2").unwrap();
        assert_eq!(ch2.parent.as_deref(), Some("ch1"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn orphan_merge_appends_and_persists() {
        let dir = tempdeck("orphan");
        write(
            &dir.join(MANIFEST_FILE),
            r#"{"version":1,"title":"T","description":"","sections":[],"pages":[{"id":"p1","file":"pages/one.html","title":"One"}]}"#,
        );
        write(&dir.join("pages/one.html"), "<title>One</title>");
        write(&dir.join("pages/ch1/new.html"), "<title>New</title>");
        let (m, existed) = load_manifest(&dir).unwrap();
        assert!(existed);
        assert_eq!(m.pages.len(), 2);
        assert!(m.pages.iter().any(|p| p.file == "pages/one.html"));
        let new = m.pages.iter().find(|p| p.file == "pages/ch1/new.html").unwrap();
        assert_eq!(new.section.as_deref(), Some("ch1"));
        // persisted so order survives restarts
        let raw = fs::read_to_string(dir.join(MANIFEST_FILE)).unwrap();
        assert!(raw.contains("pages/ch1/new.html"));
        assert!(raw.contains("\"version\": 2"));
        // second load is a no-op
        let (m2, _) = load_manifest(&dir).unwrap();
        assert_eq!(m2.pages.len(), 2);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn unique_page_path_has_no_number_prefix() {
        let dir = tempdeck("naming");
        // Chinese-only titles get a random ASCII stem — never `01-` prefixes.
        let p1 = unique_page_path(&dir, "背景介绍");
        assert!(!p1.file_name().unwrap().to_string_lossy().starts_with("01-"));
        write(&p1, "x");
        let p2 = unique_page_path(&dir, "背景介绍");
        assert_ne!(p1, p2);
        // ASCII slugs collide deterministically → `name-2.html` suffix.
        let c1 = unique_page_path(&dir, "Cover");
        assert!(c1.to_string_lossy().ends_with("cover.html"));
        write(&c1, "x");
        let c2 = unique_page_path(&dir, "Cover");
        assert!(c2.to_string_lossy().contains("cover-2"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn import_copies_folder_tree_and_companion() {
        let dir = tempdeck("import");
        write(&dir.join("pages/existing.html"), "<title>Existing</title>");
        let src = std::env::temp_dir().join(format!("folio-src-{}", uuid::Uuid::new_v4()));
        write(&src.join("ch1/ch2/deep.html"), "<title>Deep</title>");
        write(&src.join("report.html"), "<title>Report</title>");
        write(&src.join("report/data.json"), "{}");
        let sources = vec![
            src.join("ch1").to_string_lossy().to_string(),
            src.join("report.html").to_string_lossy().to_string(),
        ];
        let (m, added) = import_sources(&dir, &sources).unwrap();
        assert_eq!(added, 2, "deep.html + report.html");
        assert!(dir.join("pages/ch1/ch2/deep.html").is_file());
        assert!(dir.join("pages/report.html").is_file());
        assert!(dir.join("pages/report/data.json").is_file());
        assert!(m.pages.iter().any(|p| p.file == "pages/ch1/ch2/deep.html"));
        let deep = m.pages.iter().find(|p| p.file == "pages/ch1/ch2/deep.html").unwrap();
        assert_eq!(deep.section.as_deref(), Some("ch1/ch2"));
        let _ = fs::remove_dir_all(&dir);
        let _ = fs::remove_dir_all(&src);
    }
}
