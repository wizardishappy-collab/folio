//! Agent bridge: an outbound HTTP proxy (avoids webview CORS/TLS limits)
//! and lifecycle management for a headless `opencode serve` instance.

use base64::{Engine as _, engine::general_purpose::STANDARD};
use serde::Serialize;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

#[derive(Serialize)]
pub struct HttpResp {
    pub status: u16,
    pub body: String,
}

/// Perform an outbound HTTP request from the Rust side.
///
/// Non-2xx responses are returned as `Ok` with their status and body so the
/// caller can react (e.g. fall back to a different payload shape).
pub fn http_request(
    url: &str,
    method: &str,
    headers: &[(String, String)],
    body: Option<&str>,
    timeout_ms: u64,
) -> Result<HttpResp, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_millis(timeout_ms))
        .timeout_connect(Duration::from_millis(10_000))
        .build();
    let mut req = agent.request(method, url);
    for (k, v) in headers {
        req = req.set(k, v);
    }
    let result = match body {
        Some(b) => req.send_string(b),
        None => req.call(),
    };
    match result {
        Ok(r) => Ok(HttpResp {
            status: r.status(),
            body: r.into_string().unwrap_or_default(),
        }),
        Err(ureq::Error::Status(code, r)) => Ok(HttpResp {
            status: code,
            body: r.into_string().unwrap_or_default(),
        }),
        Err(e) => Err(format!("network error: {e}")),
    }
}

#[tauri::command]
pub fn agent_http(
    state: tauri::State<'_, OcState>,
    url: String,
    method: String,
    headers: Option<Vec<(String, String)>>,
    body: Option<String>,
    timeout_ms: Option<u64>,
) -> Result<HttpResp, String> {
    let mut headers = headers.unwrap_or_default();
    // A server started by us prints a random password on startup; add the
    // matching Basic auth header automatically so calls from the webview work.
    if let Some(auth) = state.auth_for(&url)
        && !headers
            .iter()
            .any(|(k, _)| k.eq_ignore_ascii_case("authorization"))
    {
        headers.push(("authorization".to_string(), auth));
    }
    http_request(
        &url,
        &method,
        &headers,
        body.as_deref(),
        timeout_ms.unwrap_or(30_000),
    )
}

fn auth_header(password: Option<&str>) -> Option<String> {
    password.map(|pw| format!("Basic {}", STANDARD.encode(format!("opencode:{pw}"))))
}

/// State of the headless opencode server we manage.
#[derive(Default)]
pub struct OcState {
    inner: Mutex<OcInner>,
}

#[derive(Default)]
struct OcInner {
    child: Option<Child>,
    url: Option<String>,
    /// v2 `opencode serve` requires auth; it prints this on startup.
    password: Option<String>,
}

fn probe(url: &str, password: Option<&str>) -> bool {
    let headers: Vec<(String, String)> = auth_header(password)
        .map(|v| vec![("authorization".to_string(), v)])
        .unwrap_or_default();
    http_request(
        &format!("{url}/api/session"),
        "GET",
        &headers,
        None,
        3_000,
    )
    .map(|r| r.status == 200)
    .unwrap_or(false)
}

impl OcState {
    /// Return a usable opencode base URL, spawning `opencode serve` when
    /// neither a configured URL nor a healthy shared server is available.
    pub fn ensure(&self) -> Result<String, String> {
        let mut g = self.inner.lock().unwrap();
        let existing = g.url.clone();
        if let Some(url) = existing {
            if probe(&url, g.password.as_deref()) {
                return Ok(url);
            }
            // stale — drop it and fall through to a fresh spawn
            if let Some(mut c) = g.child.take() {
                let _ = c.kill();
            }
            g.url = None;
            g.password = None;
        }

        match spawn_serve(&mut g) {
            Ok(url) => Ok(url),
            Err(e) => {
                // Last resort: a server the user already runs on the default
                // port (older versions do not require auth).
                let fallback = "http://127.0.0.1:4096".to_string();
                if probe(&fallback, None) {
                    g.url = Some(fallback.clone());
                    Ok(fallback)
                } else {
                    Err(e)
                }
            }
        }
    }

    /// Basic auth header for URLs served by the instance we manage.
    fn auth_for(&self, url: &str) -> Option<String> {
        let g = self.inner.lock().unwrap();
        let base = g.url.as_ref()?;
        let password = g.password.as_ref()?;
        if url.starts_with(base.as_str()) {
            auth_header(Some(password))
        } else {
            None
        }
    }

    pub fn stop(&self) {
        let mut g = self.inner.lock().unwrap();
        if let Some(mut c) = g.child.take() {
            let _ = c.kill();
        }
        g.url = None;
        g.password = None;
    }
}

enum OcLine {
    Url(String),
    Password(String),
}

/// Find the best `opencode` binary. A machine can have two installs (e.g. an
/// old chocolatey v1 on PATH and a newer v2 under `~/.opencode/bin`). v2 speaks
/// the current HTTP API (and uses a compatible database), so prefer it.
fn resolve_opencode() -> std::path::PathBuf {
    use std::path::PathBuf;

    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from);

    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Some(h) = &home {
        #[cfg(target_os = "windows")]
        {
            candidates.push(h.join(".opencode").join("bin").join("opencode.exe"));
            // npm / bun global installs ship a .cmd shim on Windows.
            candidates.push(
                h.join("AppData")
                    .join("Roaming")
                    .join("npm")
                    .join("opencode.cmd"),
            );
        }
        #[cfg(not(target_os = "windows"))]
        {
            candidates.push(h.join(".opencode").join("bin").join("opencode"));
            // A GUI-launched app inherits a minimal PATH on Linux and macOS,
            // so also look in the usual user-level install locations.
            for dir in [
                ".local/bin",
                ".bun/bin",
                ".npm-global/bin",
                ".cargo/bin",
                ".volta/bin",
                "bin",
            ] {
                candidates.push(h.join(dir).join("opencode"));
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    for dir in ["/usr/local/bin", "/usr/bin", "/snap/bin", "/opt/homebrew/bin"] {
        candidates.push(PathBuf::from(dir).join("opencode"));
    }
    candidates.push(PathBuf::from("opencode"));

    let mut any: Option<PathBuf> = None;
    for cand in candidates {
        if cand.is_absolute() && !cand.exists() {
            continue;
        }
        match opencode_major_version(&cand.to_string_lossy()) {
            Some(major) if major >= 2 => return cand,
            Some(_) => {
                if any.is_none() {
                    any = Some(cand);
                }
            }
            None => {
                if any.is_none() {
                    any = Some(cand);
                }
            }
        }
    }
    any.unwrap_or_else(|| PathBuf::from("opencode"))
}

fn opencode_major_version(cmd: &str) -> Option<u32> {
    let out = Command::new(cmd).arg("--version").output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout).to_string();
    for tok in text.split(|c: char| !c.is_ascii_digit()) {
        if !tok.is_empty() {
            return tok.parse::<u32>().ok();
        }
    }
    None
}

fn spawn_serve(g: &mut OcInner) -> Result<String, String> {
    let bin = resolve_opencode();
    let mut child = Command::new(&bin)
        .args(["serve", "--port", "0", "--hostname", "127.0.0.1"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| {
            format!("无法启动 opencode serve（请确认已安装并加入 PATH）: {e}")
        })?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "无法读取 opencode 输出".to_string())?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| "无法读取 opencode 错误输出".to_string())?;

    let err_buf: Arc<Mutex<String>> = Arc::new(Mutex::new(String::new()));
    let err_buf2 = err_buf.clone();
    std::thread::spawn(move || {
        let mut s = String::new();
        for line in BufReader::new(stderr).lines().map_while(Result::ok) {
            s.push_str(&line);
            s.push('\n');
        }
        *err_buf2.lock().unwrap() = s;
    });

    let (tx, rx) = mpsc::channel::<OcLine>();
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if let Some(pos) = line.find("listening on ") {
                let _ = tx.send(OcLine::Url(
                    line[pos + "listening on ".len()..].trim().to_string(),
                ));
            } else if let Some(pos) = line.find("server password ") {
                let _ = tx.send(OcLine::Password(
                    line[pos + "server password ".len()..].trim().to_string(),
                ));
            }
        }
    });

    let mut url: Option<String> = None;
    let mut password: Option<String> = None;
    let deadline = Instant::now() + Duration::from_secs(20);
    while Instant::now() < deadline {
        let left = deadline - Instant::now();
        match rx.recv_timeout(left) {
            Ok(OcLine::Url(u)) => {
                url = Some(u);
                if password.is_some() {
                    break;
                }
                // v2 prints the password right after the listening line;
                // older versions never do, so don't wait long.
                if let Ok(OcLine::Password(p)) =
                    rx.recv_timeout(Duration::from_millis(1_500))
                {
                    password = Some(p);
                }
                break;
            }
            Ok(OcLine::Password(p)) => {
                password = Some(p);
                if url.is_some() {
                    break;
                }
            }
            Err(_) => break,
        }
    }

    match url {
        Some(url) => {
            let url = url.trim_end_matches('/').to_string();
            g.child = Some(child);
            g.url = Some(url.clone());
            g.password = password;
            Ok(url)
        }
        None => {
            let _ = child.kill();
            let tail = err_buf
                .lock()
                .unwrap()
                .lines()
                .rev()
                .take(5)
                .collect::<Vec<_>>()
                .into_iter()
                .rev()
                .collect::<Vec<_>>()
                .join("\n");
            Err(format!(
                "opencode serve 启动超时{}",
                if tail.is_empty() {
                    String::new()
                } else {
                    format!(": {tail}")
                }
            ))
        }
    }
}

#[tauri::command]
pub fn agent_opencode_start(state: tauri::State<'_, OcState>) -> Result<String, String> {
    state.ensure()
}

#[tauri::command]
pub fn agent_opencode_status(state: tauri::State<'_, OcState>) -> Option<String> {
    let g = state.inner.lock().unwrap();
    g.url.clone()
}

#[tauri::command]
pub fn agent_opencode_stop(state: tauri::State<'_, OcState>) -> Result<(), String> {
    state.stop();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Manual integration check: spawns the real CLI and verifies that the
    /// parsed credentials authenticate against v2 servers. Run with
    /// `cargo test spawn_serve_auth -- --ignored`.
    #[test]
    #[ignore = "requires the opencode CLI"]
    fn spawn_serve_auth() {
        let mut inner = OcInner::default();
        let base = spawn_serve(&mut inner).expect("spawn opencode serve");
        assert!(
            probe(&base, inner.password.as_deref()),
            "probe failed for {base}"
        );
        if let Some(mut child) = inner.child.take() {
            let _ = child.kill();
        }
    }
}
