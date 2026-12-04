//! Minimal MCP (Model Context Protocol) endpoint for Folio.
//!
//! `POST /d/<token>/mcp` speaks JSON-RPC 2.0 (streamable-HTTP style, plain
//! JSON responses) so external MCP clients can read and edit the deck folder
//! that is currently open. Writes intentionally skip the self-write marker:
//! the file watcher picks them up and the UI hot-reloads.

use crate::deck::{self, is_safe_relative, PageEntry};
use serde_json::{json, Value};
use std::fs;
use std::path::Path;
use tiny_http::{Header, Method, Request, Response};

const PROTOCOL: &str = "2025-03-26";
const SUPPORTED: &[&str] = &["2024-11-05", "2025-03-26", "2025-06-18"];

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).unwrap()
}

pub fn handle(mut req: Request, method: &Method, root: &Path) {
    if *method == Method::Options {
        let mut resp = Response::empty(204);
        resp.add_header(header("Access-Control-Allow-Origin", "*"));
        resp.add_header(header("Access-Control-Allow-Methods", "POST, OPTIONS"));
        resp.add_header(header(
            "Access-Control-Allow-Headers",
            "content-type, mcp-protocol-version",
        ));
        let _ = req.respond(resp);
        return;
    }
    if *method != Method::Post {
        let mut resp = Response::empty(405);
        resp.add_header(header("Allow", "POST, OPTIONS"));
        resp.add_header(header("Access-Control-Allow-Origin", "*"));
        let _ = req.respond(resp);
        return;
    }

    let mut body = String::new();
    if let Err(e) = req.as_reader().read_to_string(&mut body) {
        respond(req, 400, json!({ "error": e.to_string() }));
        return;
    }
    let parsed: Result<Value, _> = serde_json::from_str(&body);
    let msg = match parsed {
        Ok(v) => v,
        Err(_) => {
            respond(req, 400, json!({ "error": "invalid JSON" }));
            return;
        }
    };

    if let Some(list) = msg.as_array() {
        let responses: Vec<Value> = list
            .iter()
            .filter_map(|m| process(m, root))
            .collect();
        if responses.is_empty() {
            let _ = req.respond(Response::empty(202));
            return;
        }
        respond(req, 200, Value::Array(responses));
        return;
    }

    match process(&msg, root) {
        Some(out) => respond(req, 200, out),
        None => {
            let _ = req.respond(Response::empty(202));
        }
    }
}

fn respond(req: Request, status: u16, body: Value) {
    let mut resp = Response::from_string(body.to_string()).with_status_code(status);
    resp.add_header(header(
        "Content-Type",
        "application/json; charset=utf-8",
    ));
    resp.add_header(header("Access-Control-Allow-Origin", "*"));
    resp.add_header(header("Cache-Control", "no-store"));
    let _ = req.respond(resp);
}

/// Process one JSON-RPC message. Returns `None` for notifications.
fn process(msg: &Value, root: &Path) -> Option<Value> {
    let id = msg.get("id").cloned()?;
    let method = msg.get("method").and_then(|m| m.as_str()).unwrap_or("");
    let params = msg.get("params").cloned().unwrap_or(Value::Null);

    let result: Result<Value, (i64, String)> = match method {
        "initialize" => initialize(&params),
        "ping" => Ok(json!({})),
        "tools/list" => Ok(json!({ "tools": tools_list() })),
        "tools/call" => tools_call(&params, root),
        other => Err((-32601, format!("method not found: {other}"))),
    };

    Some(match result {
        Ok(r) => json!({ "jsonrpc": "2.0", "id": id, "result": r }),
        Err((code, message)) => {
            json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
        }
    })
}

fn initialize(params: &Value) -> Result<Value, (i64, String)> {
    let requested = params.get("protocolVersion").and_then(|v| v.as_str());
    let version = match requested {
        Some(v) if SUPPORTED.contains(&v) => v.to_string(),
        _ => PROTOCOL.to_string(),
    };
    Ok(json!({
        "protocolVersion": version,
        "capabilities": { "tools": { "listChanged": false } },
        "serverInfo": {
            "name": "folio",
            "version": env!("CARGO_PKG_VERSION"),
        },
        "instructions": "Folio deck server. Tools read and edit the deck folder that is currently open in Folio."
    }))
}

fn tools_list() -> Vec<Value> {
    let obj = |properties: Value, required: &[&str]| {
        json!({ "type": "object", "properties": properties, "required": required })
    };
    vec![
        json!({
            "name": "list_deck",
            "description": "List the current deck: title, sections and pages (deck.json).",
            "inputSchema": obj(json!({}), &[])
        }),
        json!({
            "name": "read_file",
            "description": "Read a file inside the deck folder (HTML page, deck.json, asset).",
            "inputSchema": obj(json!({
                "path": { "type": "string", "description": "Path relative to the deck root, e.g. pages/01.html" }
            }), &["path"])
        }),
        json!({
            "name": "write_file",
            "description": "Create or overwrite a file inside the deck folder. The app hot-reloads it.",
            "inputSchema": obj(json!({
                "path": { "type": "string" },
                "content": { "type": "string" }
            }), &["path", "content"])
        }),
        json!({
            "name": "create_page",
            "description": "Append a new page (writes the HTML file and the deck.json entry).",
            "inputSchema": obj(json!({
                "title": { "type": "string" },
                "section": { "type": "string", "description": "Section id (optional)" },
                "template": { "type": "string", "description": "blank | title | columns (optional)" }
            }), &["title"])
        }),
        json!({
            "name": "rename_page",
            "description": "Change a page's display title in deck.json.",
            "inputSchema": obj(json!({
                "file": { "type": "string" },
                "title": { "type": "string" }
            }), &["file", "title"])
        }),
        json!({
            "name": "move_page",
            "description": "Reorder a page (toIndex is 0-based) and/or change its section.",
            "inputSchema": obj(json!({
                "file": { "type": "string" },
                "toIndex": { "type": "number" },
                "section": { "type": ["string", "null"] }
            }), &["file", "toIndex"])
        }),
        json!({
            "name": "set_page_notes",
            "description": "Set the speaker notes of a page.",
            "inputSchema": obj(json!({
                "file": { "type": "string" },
                "notes": { "type": "string" }
            }), &["file", "notes"])
        }),
        json!({
            "name": "create_section",
            "description": "Create a TOC section, optionally nested under a parent section.",
            "inputSchema": obj(json!({
                "title": { "type": "string" },
                "parent": { "type": "string" }
            }), &["title"])
        }),
        json!({
            "name": "delete_page",
            "description": "Delete a page: removes the entry from deck.json and deletes the file.",
            "inputSchema": obj(json!({
                "file": { "type": "string" }
            }), &["file"])
        }),
    ]
}

fn tools_call(params: &Value, root: &Path) -> Result<Value, (i64, String)> {
    let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
    let args = params.get("arguments").cloned().unwrap_or(json!({}));
    if root.as_os_str().is_empty() {
        return Ok(tool_result(Err("no deck open".to_string())));
    }
    let outcome = dispatch(name, &args, root);
    Ok(tool_result(outcome))
}

fn tool_result(outcome: Result<String, String>) -> Value {
    match outcome {
        Ok(text) => json!({
            "content": [{ "type": "text", "text": text }],
            "isError": false
        }),
        Err(e) => json!({
            "content": [{ "type": "text", "text": e }],
            "isError": true
        }),
    }
}

fn arg_str(args: &Value, key: &str) -> Result<String, String> {
    args.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| format!("missing argument: {key}"))
}

fn arg_opt_str(args: &Value, key: &str) -> Option<String> {
    args.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn arg_u64(args: &Value, key: &str) -> Result<u64, String> {
    args.get(key)
        .and_then(|v| v.as_u64())
        .ok_or_else(|| format!("missing argument: {key}"))
}

fn dispatch(name: &str, args: &Value, root: &Path) -> Result<String, String> {
    match name {
        "list_deck" => {
            let (m, _) = deck::load_manifest(root).map_err(|e| e.to_string())?;
            let out = json!({
                "title": m.title,
                "sections": m.sections,
                "pages": m.pages,
            });
            serde_json::to_string_pretty(&out).map_err(|e| e.to_string())
        }
        "read_file" => {
            let rel = arg_str(args, "path")?;
            if !is_safe_relative(&rel) {
                return Err("bad path".into());
            }
            fs::read_to_string(root.join(&rel)).map_err(|e| e.to_string())
        }
        "write_file" => {
            let rel = arg_str(args, "path")?;
            let content = args
                .get("content")
                .and_then(|v| v.as_str())
                .ok_or("missing argument: content")?;
            if !is_safe_relative(&rel) {
                return Err("bad path".into());
            }
            let abs = root.join(&rel);
            if let Some(parent) = abs.parent() {
                fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            fs::write(&abs, content).map_err(|e| e.to_string())?;
            Ok(format!("wrote {} ({} bytes)", rel, content.len()))
        }
        "create_page" => create_page(args, root),
        "rename_page" => {
            let file = arg_str(args, "file")?;
            let title = arg_str(args, "title")?;
            mutate(root, |m| {
                let page = m
                    .pages
                    .iter_mut()
                    .find(|p| p.file == file)
                    .ok_or_else(|| format!("page not found: {file}"))?;
                page.title = title.clone();
                Ok(())
            })
        }
        "move_page" => {
            let file = arg_str(args, "file")?;
            let to = arg_u64(args, "toIndex")? as usize;
            let section = arg_opt_str(args, "section");
            let has_section_key = args.get("section").is_some();
            mutate(root, |m| {
                let from = m
                    .pages
                    .iter()
                    .position(|p| p.file == file)
                    .ok_or_else(|| format!("page not found: {file}"))?;
                let mut moved = m.pages.remove(from);
                if has_section_key {
                    moved.section = section.clone();
                }
                let idx = to.min(m.pages.len());
                m.pages.insert(idx, moved);
                Ok(())
            })
        }
        "set_page_notes" => {
            let file = arg_str(args, "file")?;
            let notes = args
                .get("notes")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_default();
            mutate(root, |m| {
                let page = m
                    .pages
                    .iter_mut()
                    .find(|p| p.file == file)
                    .ok_or_else(|| format!("page not found: {file}"))?;
                let value = notes.trim();
                page.notes = if value.is_empty() {
                    None
                } else {
                    Some(value.to_string())
                };
                Ok(())
            })
        }
        "create_section" => {
            let title = arg_str(args, "title")?;
            let parent = arg_opt_str(args, "parent");
            mutate(root, |m| {
                if let Some(ref p) = parent
                    && !m.sections.iter().any(|s| s.id == *p)
                {
                    return Err(format!("section not found: {p}"));
                }
                let id = format!(
                    "sec-{}-{}",
                    &deck::new_id()[..8],
                    &deck::new_id()[..5]
                );
                m.sections.push(deck::Section {
                    id,
                    title: title.clone(),
                    parent: parent.clone(),
                });
                Ok(())
            })
        }
        "delete_page" => {
            let file = arg_str(args, "file")?;
            if !is_safe_relative(&file) {
                return Err("bad path".into());
            }
            let (mut m, _) = deck::load_manifest(root).map_err(|e| e.to_string())?;
            let before = m.pages.len();
            m.pages.retain(|p| p.file != file);
            if m.pages.len() == before {
                return Err(format!("page not found: {file}"));
            }
            let abs = root.join(&file);
            if abs.exists() {
                let _ = fs::remove_file(&abs);
            }
            deck::save_manifest(root, &m).map_err(|e| e.to_string())?;
            Ok(format!("deleted {file}"))
        }
        other => Err(format!("unknown tool: {other}")),
    }
}

fn create_page(args: &Value, root: &Path) -> Result<String, String> {
    let title = arg_str(args, "title")?;
    let (mut m, _) = deck::load_manifest(root).map_err(|e| e.to_string())?;

    let pages_dir_exists = root.join("pages").is_dir();
    let has_root_html = fs::read_dir(root)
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
        root.to_path_buf()
    };
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let abs = deck::unique_page_path(&dir, &title);
    let rel = deck::relativize(root, &abs).ok_or("path computation failed")?;

    let template = arg_opt_str(args, "template").unwrap_or_else(|| {
        if m.pages.is_empty() {
            "title".into()
        } else {
            "blank".into()
        }
    });
    let body = deck::render_template(&template, &title);
    fs::write(&abs, body).map_err(|e| e.to_string())?;

    let entry = PageEntry {
        id: deck::new_id(),
        file: rel.clone(),
        title,
        section: arg_opt_str(args, "section").or_else(|| m.sections.last().map(|s| s.id.clone())),
        notes: None,
    };
    m.pages.push(entry);
    deck::save_manifest(root, &m).map_err(|e| e.to_string())?;
    Ok(format!("created {rel}"))
}

/// Load → mutate → save the manifest, returning its JSON.
fn mutate<F>(root: &Path, f: F) -> Result<String, String>
where
    F: FnOnce(&mut deck::Manifest) -> Result<(), String>,
{
    let (mut m, _) = deck::load_manifest(root).map_err(|e| e.to_string())?;
    f(&mut m)?;
    deck::save_manifest(root, &m).map_err(|e| e.to_string())?;
    serde_json::to_string_pretty(&m).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn tempdeck(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("folio-mcp-{}-{name}", uuid::Uuid::new_v4()));
        fs::create_dir_all(dir.join("pages")).unwrap();
        dir
    }

    #[test]
    fn initialize_negotiates_protocol() {
        let dir = tempdeck("init");
        let out = process(
            &json!({"jsonrpc":"2.0","id":1,"method":"initialize",
                    "params":{"protocolVersion":"2024-11-05","capabilities":{}}}),
            &dir,
        )
        .unwrap();
        assert_eq!(out["result"]["protocolVersion"], "2024-11-05");
        assert_eq!(out["result"]["serverInfo"]["name"], "folio");
        // unsupported version falls back to ours
        let out = process(
            &json!({"jsonrpc":"2.0","id":2,"method":"initialize",
                    "params":{"protocolVersion":"1999-01-01"}}),
            &dir,
        )
        .unwrap();
        assert_eq!(out["result"]["protocolVersion"], PROTOCOL);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn notifications_get_no_response() {
        let dir = tempdeck("notif");
        assert!(
            process(&json!({"jsonrpc":"2.0","method":"notifications/initialized"}), &dir)
                .is_none()
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn unknown_method_is_jsonrpc_error() {
        let dir = tempdeck("unknown");
        let out = process(&json!({"jsonrpc":"2.0","id":7,"method":"nope"}), &dir).unwrap();
        assert_eq!(out["error"]["code"], -32601);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn tools_roundtrip_on_deck() {
        let dir = tempdeck("tools");
        let out = process(&json!({"jsonrpc":"2.0","id":1,"method":"tools/list"}), &dir)
            .unwrap();
        assert!(out["result"]["tools"].as_array().unwrap().len() >= 8);

        let out = process(
            &json!({"jsonrpc":"2.0","id":2,"method":"tools/call",
                    "params":{"name":"create_page","arguments":{"title":"Hello"}}}),
            &dir,
        )
        .unwrap();
        assert_eq!(out["result"]["isError"], false);
        let created = out["result"]["content"][0]["text"]
            .as_str()
            .unwrap()
            .to_string();
        assert!(created.starts_with("created "), "{created}");
        let rel = created.trim_start_matches("created ").to_string();

        let out = process(
            &json!({"jsonrpc":"2.0","id":3,"method":"tools/call",
                    "params":{"name":"read_file","arguments":{"path": rel}}}),
            &dir,
        )
        .unwrap();
        assert!(out["result"]["content"][0]["text"]
            .as_str()
            .unwrap()
            .contains("<title>Hello</title>"));

        let out = process(
            &json!({"jsonrpc":"2.0","id":4,"method":"tools/call",
                    "params":{"name":"rename_page","arguments":{"file": rel, "title":"Renamed"}}}),
            &dir,
        )
        .unwrap();
        assert_eq!(out["result"]["isError"], false);
        let (m, _) = deck::load_manifest(&dir).unwrap();
        assert_eq!(m.pages[0].title, "Renamed");

        let out = process(
            &json!({"jsonrpc":"2.0","id":5,"method":"tools/call",
                    "params":{"name":"read_file","arguments":{"path":"../secret"}}}),
            &dir,
        )
        .unwrap();
        assert_eq!(out["result"]["isError"], true);

        let _ = fs::remove_dir_all(&dir);
    }
}
