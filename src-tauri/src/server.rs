use crate::deck::{self, is_safe_relative};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use std::thread;
use tiny_http::{Header, Method, Request, Response, Server};

const BRIDGE: &str = include_str!("bridge.js");
pub const PRINT_ROUTE: &str = "/__folio/print";

#[derive(Clone)]
struct Shared {
    server: Arc<Server>,
    root: Arc<RwLock<PathBuf>>,
    token: Arc<String>,
}

pub struct DeckServer {
    shared: Shared,
    pub port: u16,
}

impl DeckServer {
    pub fn start(root: PathBuf) -> Result<Self, String> {
        let server = Server::http("127.0.0.1:0").map_err(|e| format!("无法启动本地服务: {e}"))?;
        let port = server
            .server_addr()
            .to_ip()
            .map(|a| a.port())
            .ok_or_else(|| "无法获取服务端口".to_string())?;

        let shared = Shared {
            server: Arc::new(server),
            root: Arc::new(RwLock::new(root)),
            token: Arc::new(uuid::Uuid::new_v4().simple().to_string()),
        };

        let worker = shared.clone();
        thread::Builder::new()
            .name("folio-server".into())
            .spawn(move || {
                while let Ok(req) = worker.server.recv() {
                    let s = worker.clone();
                    thread::spawn(move || handle(req, s));
                }
            })
            .map_err(|e| format!("启动本地服务线程失败: {e}"))?;

        Ok(DeckServer { shared, port })
    }

    /// URL prefix for the current deck, e.g. `http://127.0.0.1:41123/d/ab12cd/`
    pub fn base_url(&self) -> String {
        format!(
            "http://127.0.0.1:{}/d/{}/",
            self.port, self.shared.token
        )
    }

    /// URL of the print/PDF view (opens in the system browser).
    pub fn print_url(&self) -> String {
        format!("http://127.0.0.1:{}{PRINT_ROUTE}", self.port)
    }

    pub fn set_root(&self, root: PathBuf) {
        if let Ok(mut g) = self.shared.root.write() {
            *g = root;
        }
    }
}

fn handle(req: Request, shared: Shared) {
    let method = req.method().clone();
    let raw_url = req.url().to_string();
    let path_part = match raw_url.split_once('?') {
        Some((p, _)) => p.to_string(),
        None => raw_url.clone(),
    };

    // Print/PDF view lives outside the token namespace so it can be opened
    // directly in the system browser.
    if path_part == PRINT_ROUTE {
        let root = shared.root.read().map(|g| g.clone()).unwrap_or_default();
        if root.as_os_str().is_empty() {
            let _ = req.respond(text(404, "no deck open"));
            return;
        }
        match build_print_page(&root, &shared.token) {
            Ok(html) => {
                let mut resp = Response::from_string(html);
                add_headers(&mut resp, "text/html");
                let _ = req.respond(resp);
            }
            Err(_) => {
                let _ = req.respond(text(500, "print view failed"));
            }
        }
        return;
    }

    let prefix = format!("/d/{}", shared.token);
    let Some(rest) = path_part.strip_prefix(&prefix).and_then(|r| r.strip_prefix('/'))
    else {
        let _ = req.respond(text(404, "not found"));
        return;
    };

    let rel = percent_decode(rest);
    if !is_safe_relative(&rel) {
        let _ = req.respond(text(400, "bad path"));
        return;
    }

    // MCP endpoint: JSON-RPC for external agents (same token namespace).
    if rel == "mcp" {
        let root = shared.root.read().map(|g| g.clone()).unwrap_or_default();
        crate::mcp::handle(req, &method, &root);
        return;
    }

    let root = shared.root.read().map(|g| g.clone()).unwrap_or_default();
    let mut file = root.join(&rel);
    if file.is_dir() {
        file = file.join("index.html");
    }

    let bytes = match fs::read(&file) {
        Ok(b) => b,
        Err(_) => {
            let _ = req.respond(text(404, "not found"));
            return;
        }
    };

    let mime = mime_guess::from_path(&file)
        .first_or_octet_stream()
        .essence_str()
        .to_string();
    let is_html = mime.starts_with("text/html") || mime == "application/xhtml+xml";

    let body = if is_html {
        inject_bridge(&String::from_utf8_lossy(&bytes)).into_bytes()
    } else {
        bytes
    };

    if method == Method::Head {
        let mut head = Response::empty(200);
        add_headers(&mut head, &mime);
        let _ = req.respond(head);
    } else {
        let mut response = Response::from_data(body);
        add_headers(&mut response, &mime);
        let _ = req.respond(response);
    }
}

fn add_headers<R: std::io::Read>(response: &mut Response<R>, mime: &str) {
    response.add_header(header("Content-Type", content_type(mime)));
    response.add_header(header("Cache-Control", "no-store"));
    response.add_header(header("Access-Control-Allow-Origin", "*"));
    response.add_header(header("X-Content-Type-Options", "nosniff"));
}

fn content_type(mime: &str) -> String {
    if mime.starts_with("text/") || mime == "application/json" || mime.ends_with("+xml") {
        format!("{mime}; charset=utf-8")
    } else {
        mime.to_string()
    }
}

fn text(status: u16, msg: &str) -> Response<io::Cursor<Vec<u8>>> {
    Response::from_string(msg.to_string()).with_status_code(status)
}

fn header(name: &str, value: impl Into<String>) -> Header {
    Header::from_bytes(name.as_bytes(), value.into().as_bytes()).unwrap()
}

/// Percent-encode a deck-relative path for use inside a URL (keeps `/`).
pub fn encode_path(rel: &str) -> String {
    let mut out = String::with_capacity(rel.len());
    for b in rel.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' | b'/' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// One fixed 16:9 sheet per page; open in the browser and print / save as PDF.
fn build_print_page(root: &Path, token: &str) -> io::Result<String> {
    let (manifest, _) = deck::load_manifest(root)?;
    let mut sheets = String::new();
    for p in &manifest.pages {
        let src = format!("/d/{token}/{}", encode_path(&p.file));
        sheets.push_str(&format!(
            "    <div class=\"sheet\"><iframe src=\"{src}\" loading=\"eager\" title=\"{title}\"></iframe></div>\n",
            title = escape_html(&p.title),
        ));
    }
    if manifest.pages.is_empty() {
        sheets.push_str("    <p class=\"empty\">没有可打印的页面 / Nothing to print</p>\n");
    }
    let title = escape_html(&manifest.title.display());
    Ok(format!(
        r##"<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>Folio · {title}</title>
<style>
  :root {{ color-scheme: light; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; background: #e8e6e1; color: #24262b;
         font: 14px/1.5 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif; }}
  .bar {{ position: sticky; top: 0; z-index: 10; display: flex; gap: 14px; align-items: center;
          padding: 10px 16px; background: #fff; border-bottom: 1px solid rgba(0,0,0,.08); }}
  .bar button {{ font: inherit; padding: 7px 18px; border: 0; border-radius: 8px;
                 background: #2f6fed; color: #fff; cursor: pointer; }}
  .bar .hint {{ color: #6b7280; font-size: 12px; }}
  .sheet {{ position: relative; width: 13.333in; height: 7.5in; margin: 20px auto;
            background: #fff; box-shadow: 0 2px 14px rgba(0,0,0,.15);
            overflow: hidden; page-break-after: always; break-after: page; }}
  .sheet:last-of-type {{ page-break-after: auto; break-after: auto; }}
  .sheet iframe {{ position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }}
  .empty {{ text-align: center; padding: 60px 0; color: #6b7280; }}
  @page {{ size: 13.333in 7.5in; margin: 0; }}
  @media print {{
    body {{ background: #fff; }}
    .bar {{ display: none; }}
    .sheet {{ margin: 0; box-shadow: none; }}
  }}
</style>
</head>
<body>
  <div class="bar">
    <button onclick="window.print()">打印 / 保存为 PDF</button>
    <span class="hint">Print · 在对话框中选择「另存为 PDF」/ choose “Save as PDF”</span>
  </div>
{sheets}
<script>
  // Open the print dialog once every slide iframe has rendered, so the
  // “Export PDF” menu item is a single click for the user.
  (function () {{
    var frames = Array.prototype.slice.call(document.querySelectorAll('iframe'));
    var left = frames.length;
    var fired = false;
    function go() {{
      if (fired) return;
      fired = true;
      setTimeout(function () {{ window.print(); }}, 250);
    }}
    if (!left) return go();
    frames.forEach(function (f) {{
      f.addEventListener('load', function () {{
        if (--left <= 0) go();
      }});
    }});
    setTimeout(go, 4000);
  }})();
</script>
</body>
</html>
"##
    ))
}

/// Insert the bridge script as early as possible in the document.
pub fn inject_bridge(html: &str) -> String {
    if html.contains("data-folio-bridge") {
        return html.to_string();
    }
    let tag = format!("<script data-folio-bridge>\n{BRIDGE}\n</script>");
    if let Some(i) = find_ci(html, "</head>") {
        let mut out = String::with_capacity(html.len() + tag.len());
        out.push_str(&html[..i]);
        out.push_str(&tag);
        out.push_str(&html[i..]);
        return out;
    }
    if let Some(i) = body_content_index(html) {
        let mut out = String::with_capacity(html.len() + tag.len());
        out.push_str(&html[..i]);
        out.push_str(&tag);
        out.push_str(&html[i..]);
        return out;
    }
    format!("{tag}\n{html}")
}

fn find_ci(hay: &str, needle: &str) -> Option<usize> {
    let h = hay.to_lowercase();
    let n = needle.to_lowercase();
    h.find(&n)
}

/// Index just after the closing `>` of the `<body ...>` opening tag.
fn body_content_index(html: &str) -> Option<usize> {
    let h = html.to_lowercase();
    let pos = h.find("<body")?;
    let after = &html[pos..];
    let end = after.find('>')?;
    Some(pos + end + 1)
}

pub fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = String::from_utf8_lossy(&bytes[i + 1..i + 3]);
            if let Ok(b) = u8::from_str_radix(&hex, 16) {
                out.push(b);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn injects_before_head_close() {
        let out =
            inject_bridge("<html><head><style>x</style></head><body><p>hi</p></body></html>");
        assert!(out.contains("data-folio-bridge"));
        assert!(out.find("data-folio-bridge").unwrap() < out.find("</head>").unwrap());
        assert!(out.contains("<p>hi</p>"));
    }

    #[test]
    fn injects_into_headless_body() {
        let out = inject_bridge("<body class=\"a\"><p>x</p></body>");
        let idx = out.find("data-folio-bridge").unwrap();
        assert!(idx > 0);
        assert!(out[idx..].contains("<p>x</p>"));
    }

    #[test]
    fn does_not_double_inject() {
        let once = inject_bridge("<html><head></head><body></body></html>");
        let twice = inject_bridge(&once);
        assert_eq!(once, twice);
    }

    #[test]
    fn decodes_percent_sequences() {
        assert_eq!(
            percent_decode("pages/%E4%B8%AD%E6%96%87.html"),
            "pages/中文.html"
        );
        assert_eq!(percent_decode("a%20b.html"), "a b.html");
        assert_eq!(percent_decode("bad%zz"), "bad%zz");
    }

    #[test]
    fn rejects_traversal() {
        assert!(!is_safe_relative("../secret.html"));
        assert!(!is_safe_relative("pages/../../x.html"));
        assert!(!is_safe_relative("/etc/passwd"));
        assert!(!is_safe_relative("C:\\windows\\system32"));
        assert!(is_safe_relative("pages/01-a.html"));
        assert!(is_safe_relative("中文 页面/01.html"));
    }

    #[test]
    fn encodes_paths_for_urls() {
        assert_eq!(encode_path("pages/a b.html"), "pages/a%20b.html");
        assert_eq!(encode_path("pages/中文.html"), "pages/%E4%B8%AD%E6%96%87.html");
        assert_eq!(encode_path("a/b-c_d.html"), "a/b-c_d.html");
    }

    #[test]
    fn print_view_lists_pages() {
        let dir = std::env::temp_dir().join(format!("folio-print-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(dir.join("pages")).unwrap();
        std::fs::write(
            dir.join("deck.json"),
            r#"{"version":2,"title":"演示","description":"","sections":[],"pages":[{"id":"p1","file":"pages/a.html","title":"封面"}]}"#,
        )
        .unwrap();
        std::fs::write(dir.join("pages/a.html"), "<html><body>A</body></html>").unwrap();

        let server = DeckServer::start(dir.clone()).unwrap();
        let body = simple_get(&server.print_url());
        assert!(body.contains("class=\"sheet\""));
        assert!(body.contains("pages/a.html"));
        assert!(body.contains("window.print()"));
        assert!(body.contains("演示"));

        // no deck open → 404
        let idle = DeckServer::start(PathBuf::new()).unwrap();
        assert_eq!(simple_status(&idle.print_url()), 404);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn serves_a_file_end_to_end() {
        let dir = std::env::temp_dir().join(format!("folio-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(dir.join("pages")).unwrap();
        std::fs::write(dir.join("pages/01-a.html"), "<html><head></head><body>A</body></html>")
            .unwrap();

        let server = DeckServer::start(dir.clone()).unwrap();
        let url = format!("{}pages/01-a.html", server.base_url());

        let body = simple_get(&url);
        assert!(body.contains("data-folio-bridge"));
        assert!(body.contains("<body>A</body>"));
        assert!(simple_status(&format!("{}missing.html", server.base_url())) == 404);
        assert!(simple_status(&format!("{}..%2F%2Fsecret.html", server.base_url())) == 400);

        let _ = std::fs::remove_dir_all(&dir);
    }

    fn http_get(url: &str) -> (u16, String) {
        let scheme_end = url.find("://").unwrap() + 3;
        let host_end = scheme_end + url[scheme_end..].find(char::from(47)).unwrap();
        let authority = &url[scheme_end..host_end];
        let path = &url[host_end..];
        let mut stream = std::net::TcpStream::connect(authority).unwrap();
        use std::io::{Read, Write};
        write!(
            stream,
            "GET {} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n\r\n",
            path, authority
        )
        .unwrap();
        stream
            .set_read_timeout(Some(std::time::Duration::from_secs(5)))
            .unwrap();

        let mut raw: Vec<u8> = Vec::new();
        let mut chunk = [0u8; 4096];
        let header_end = loop {
            if let Some(i) = find_sub(&raw, b"\r\n\r\n") {
                break i;
            }
            let n = stream.read(&mut chunk).unwrap();
            if n == 0 {
                break usize::MAX;
            }
            raw.extend_from_slice(&chunk[..n]);
        };
        assert!(header_end != usize::MAX, "no response headers");
        let head = String::from_utf8_lossy(&raw[..header_end]).to_string();
        let status: u16 = head
            .lines()
            .next()
            .and_then(|l| l.split_whitespace().nth(1))
            .and_then(|s| s.parse().ok())
            .unwrap_or(0);
        let want_len = head
            .lines()
            .find(|l| l.to_lowercase().starts_with("content-length:"))
            .and_then(|l| l.split(':').nth(1))
            .and_then(|v| v.trim().parse::<usize>().ok())
            .unwrap_or(0);
        let mut body = raw[header_end + 4..].to_vec();
        while body.len() < want_len {
            let n = stream.read(&mut chunk).unwrap();
            if n == 0 {
                break;
            }
            body.extend_from_slice(&chunk[..n]);
        }
        (status, String::from_utf8_lossy(&body).into_owned())
    }

    fn find_sub(hay: &[u8], needle: &[u8]) -> Option<usize> {
        hay.windows(needle.len()).position(|w| w == needle)
    }

    fn simple_get(url: &str) -> String {
        http_get(url).1
    }

    fn simple_status(url: &str) -> u16 {
        http_get(url).0
    }
}
