use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

pub const MANIFEST_FILE: &str = "deck.json";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub id: String,
    pub title: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PageEntry {
    pub id: String,
    pub file: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub section: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub version: u32,
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub sections: Vec<Section>,
    #[serde(default)]
    pub pages: Vec<PageEntry>,
}

impl Default for Manifest {
    fn default() -> Self {
        Manifest {
            version: 1,
            title: String::new(),
            description: String::new(),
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
pub fn load_manifest(root: &Path) -> io::Result<(Manifest, bool)> {
    let path = root.join(MANIFEST_FILE);
    match fs::read_to_string(&path) {
        Ok(raw) => match serde_json::from_str::<Manifest>(&raw) {
            Ok(mut m) => {
                if m.title.trim().is_empty() {
                    m.title = default_title(root);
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

/// Scan `pages/` (falling back to the deck root) for html files.
pub fn build_manifest(root: &Path) -> Manifest {
    let mut files: Vec<PathBuf> = Vec::new();
    let pages_dir = root.join("pages");
    if pages_dir.is_dir() {
        collect_html(&pages_dir, &mut files);
    }
    if files.is_empty() {
        collect_html(root, &mut files);
    }
    files.sort_by_key(|p| {
        p.strip_prefix(root)
            .map(|s| s.to_string_lossy().to_lowercase())
            .unwrap_or_default()
    });
    let pages: Vec<PageEntry> = files
        .iter()
        .map(|p| {
            let rel = relativize(root, p).unwrap_or_default();
            let title = title_of(p).unwrap_or_else(|| stem_of(p));
            PageEntry {
                id: new_id(),
                file: rel,
                title,
                section: None,
            }
        })
        .collect();
    Manifest {
        version: 1,
        title: default_title(root),
        description: String::new(),
        sections: Vec::new(),
        pages,
    }
}

fn collect_html(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    for entry in rd.flatten() {
        let p = entry.path();
        if p.is_dir() {
            continue;
        }
        let ext = p
            .extension()
            .map(|e| e.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if ext == "html" || ext == "htm" {
            out.push(p);
        }
    }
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
    let json = serde_json::to_string_pretty(manifest)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    fs::write(path, json + "\n")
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
}
