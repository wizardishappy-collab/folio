//! Agent bridge: an outbound HTTP proxy (avoids webview CORS/TLS limits)
//! and lifecycle management for a headless `opencode serve` instance.

use serde::Serialize;
use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::Duration;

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
    url: String,
    method: String,
    headers: Option<Vec<(String, String)>>,
    body: Option<String>,
    timeout_ms: Option<u64>,
) -> Result<HttpResp, String> {
    http_request(
        &url,
        &method,
        &headers.unwrap_or_default(),
        body.as_deref(),
        timeout_ms.unwrap_or(30_000),
    )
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
}

fn probe(url: &str) -> bool {
    http_request(&format!("{url}/api/session"), "GET", &[], None, 3_000)
        .map(|r| r.status == 200)
        .unwrap_or(false)
}

impl OcState {
    /// Return a usable opencode base URL, spawning `opencode serve` when
    /// neither a configured URL nor a shared server on the default port
    /// is available.
    pub fn ensure(&self) -> Result<String, String> {
        let mut g = self.inner.lock().unwrap();
        if let Some(url) = &g.url {
            if probe(url) {
                return Ok(url.clone());
            }
            // stale — drop it and fall through to a fresh spawn
            if let Some(mut c) = g.child.take() {
                let _ = c.kill();
            }
            g.url = None;
        }

        // Reuse an already-running shared/local server on the default port.
        let fallback = "http://127.0.0.1:4096".to_string();
        if probe(&fallback) {
            g.url = Some(fallback.clone());
            return Ok(fallback);
        }

        let url = spawn_serve(&mut g)?;
        Ok(url)
    }

    pub fn stop(&self) {
        let mut g = self.inner.lock().unwrap();
        if let Some(mut c) = g.child.take() {
            let _ = c.kill();
        }
        g.url = None;
    }
}

fn spawn_serve(g: &mut OcInner) -> Result<String, String> {
    let mut child = Command::new("opencode")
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

    let (tx, rx) = mpsc::channel::<String>();
    std::thread::spawn(move || {
        let mut found = false;
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if !found
                && let Some(pos) = line.find("listening on ")
            {
                let url = line[pos + "listening on ".len()..].trim().to_string();
                found = true;
                let _ = tx.send(url);
            }
        }
    });

    match rx.recv_timeout(Duration::from_secs(20)) {
        Ok(url) => {
            let url = url.trim_end_matches('/').to_string();
            g.child = Some(child);
            g.url = Some(url.clone());
            Ok(url)
        }
        Err(_) => {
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
