<div align="center">

# Folio

### Your slides are just HTML.

**A free, local-first, AI-native alternative to PowerPoint and Keynote.**
Point Folio at a folder of HTML files and present it like a deck — speaker notes, laser pointer, zoom, a built-in editor, and an AI agent that can edit your slides for you.

[![GitHub stars](https://img.shields.io/github/stars/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/stargazers)
[![Release](https://img.shields.io/github/v/release/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078D6?style=flat-square)](#download)
[![Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?style=flat-square)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square)](https://react.dev)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md)

[**Download**](https://github.com/wizardishappy-collab/folio/releases/latest) · [Quick start](#quick-start) · [Why Folio?](#why-folio) · [Features](#features) · [AI agent](#an-ai-agent-that-actually-edits-your-deck)

<img src="docs/screenshot-flip.png" alt="Folio presenting an HTML slide deck" width="100%">

</div>

---

> **TL;DR** — One HTML file per slide. Git-friendly, AI-editable, zero lock-in. Press `F` to present.

## Demo

<p align="center">
  <a href="docs/folio-demo.mp4"><img src="docs/demo.gif" alt="Folio demo: flip view, grid overview, and full-screen presentation" width="100%"></a>
</p>

<p align="center"><sub>▶ <a href="docs/folio-demo.mp4">Watch the 50-second demo (MP4)</a> — recorded in Folio, presented from <a href="showcase">showcase/</a></sub></p>

## Why Folio?

Most presentation tools store your work in a proprietary binary. Folio stores it as a **folder**:

- **No lock-in.** Every slide is a plain `.html` file you can open, edit, diff, and version with Git.
- **Unlimited design.** Use CSS, SVG, Canvas, WebGL, video, 3D — anything the browser can render.
- **Git-native.** Branch a talk, review slide changes in a pull request, roll back a bad edit.
- **AI-native.** The deck is just text on disk, so an AI agent can read and rewrite it directly.
- **Local & private.** No account, no cloud, no subscription, no telemetry.
- **Fast.** Tauri 2 + Rust + the system WebView. Small binary, instant startup.
- **Localized.** UI in English, 中文, Français, Deutsch, and Español — switch from the settings menu.

### Folio vs. the usual suspects

| | **Folio** | PowerPoint / Keynote | reveal.js / Marp |
|---|---|---|---|
| **File format** | Folder of HTML | Binary `.pptx` / `.key` | Markdown or HTML |
| **Version control** | ✅ Plain text, clean diffs | ❌ Binary blobs | ✅ |
| **Design freedom** | ✅ Any web technology | ⚠️ Within the editor | ⚠️ Theme-bound |
| **AI editing** | ✅ Built-in agent + MCP | ⚠️ Add-ons | ⚠️ External tools |
| **Speaker notes / laser / zoom** | ✅ Built in | ✅ | ⚠️ Partial |
| **Export** | ✅ PDF, ZIP | ✅ PDF, video | ⚠️ PDF via browser |
| **Offline** | ✅ | ✅ | ✅ |
| **Price** | **Free (MIT)** | 💰 Subscription / license | Free |

> **Coming from PowerPoint?** Folio does not open `.pptx` — that is the point. Rebuild a slide as HTML once, then let the agent help with the rest. You can still export a PDF for people who just need something to read.

### See it in action

| Grid overview | Built-in editor |
|---|---|
| ![Grid view](docs/screenshot-grid.png) | ![Editor](docs/screenshot-editor.png) |
| **AI agent** | **Present mode** |
| ![Agent panel](docs/screenshot-agent.png) | ![Present mode](docs/screenshot-present.png) |

## Features

### Four ways to look at a deck

| View | Key | What it is |
|---|---|---|
| **Flip** | `B` | One page at a time. Scroll to the edge of a page and keep scrolling to flip. |
| **Continuous** | `C` | Every page stacked vertically — scroll freely, jump anywhere. |
| **Grid** | `G` | Thumbnail overview. Click any slide to jump to it. |
| **Present** | `F` | Full-screen, controls auto-hide, progress bar, speaker notes, laser and zoom. |

### Presenter tools that feel native

- **Speaker notes** — per-page notes, shown in a slide-up drawer during the talk (`Shift+N`).
- **Laser pointer** — hold the mouse button to draw a fading red trail (`L`).
- **Zoom** — drag a rectangle to zoom into a chart or a line of code (`Z`).
- **Page numbers and progress** — optional, persisted per deck.
- **Auto-hiding controls** — the presentation bar gets out of the way after a moment.

### A table of contents that behaves like a file tree

- Sections and nested subsections, with pages grouped underneath.
- **Drag pages to reorder** them, or drop a page onto a section header to move it into that section.
- **Drop HTML files or whole folders onto the TOC** and they are inserted exactly where you dropped them.
- Rename, delete, reveal in Explorer, or open a page in your external browser.
- Agent-edited pages are highlighted in the list so you can see what changed.

### Edit in place

- Built-in **CodeMirror 6** editor with HTML highlighting (`E`).
- `Ctrl+S` saves and hot-reloads instantly — no restart, no build step.
- **Paste images** straight into a slide — they are saved under `assets/` and inserted at the cursor.
- **Selection AI**: select text and ask the agent to polish, rewrite, or translate it.
- Edit speaker notes right next to the page.
- The app watches the folder, so changes made in VS Code (or by an AI) show up immediately.

### An AI agent that actually edits your deck

Folio ships with a chat agent that has real tools over the open deck folder:

`get_deck` · `read_file` · `write_file` · `create_page` · `rename_page` · `move_page` · `set_page_notes` · `create_section` · `delete_page`

Two backends, switchable in settings:

1. **Local opencode (default, zero config)** — Folio starts its own `opencode serve` process and reuses the models and permissions you already configured. No API key inside Folio.
2. **Direct API** — any OpenAI-compatible endpoint: base URL, key, model.

Quick actions: **generate animations**, **translate this page**, **clean up the TOC**, **polish the copy**. Slash commands: `/anim` `/translate` `/toc` `/polish` `/help` `/clear` `/new`.

### MCP: let any agent drive your deck

Folio exposes the currently open deck as a **Model Context Protocol** endpoint. Point Claude Code, Cursor, or any MCP client at it and the agent can list, read, and edit the same folder — with the UI hot-reloading as it works.

Tools: `list_deck`, `read_file`, `write_file`, `create_page`, `rename_page`, `move_page`, `set_page_notes`, `create_section`, `delete_page`.

The endpoint URL is shown in **Agent settings → MCP endpoint**.

### Export and share

- **Export PDF** — opens a print-ready view and triggers the system print dialog; choose “Save as PDF”.
- **Export ZIP** — packs `deck.json`, pages, and assets into a single archive.
- **Portable by design** — the whole deck is a folder; copy it, zip it, commit it, send it.
- **Auto-update** — installed builds check GitHub Releases and update in place.

### Local and secure by design

- Pages are served by a local HTTP server bound to `127.0.0.1` on a random port with a random token path.
- Each page runs in a sandboxed `<iframe>`, so styles and scripts cannot leak between slides.
- External links open in your system browser, not inside the deck.
- No account, no telemetry, no network calls unless you configure an AI backend.

## Quick start

### Download

Grab the latest build from **[Releases](https://github.com/wizardishappy-collab/folio/releases/latest)**:

**Windows 10/11** (WebView2 is already present on most systems)

- `Folio-*-portable.zip` — unzip anywhere and run `Folio.exe`.
- `Folio_*_x64-setup.exe` — installer with a Start-menu shortcut.

**Linux** (x86_64)

- `Folio_*_amd64.AppImage` — portable: `chmod +x Folio_*.AppImage && ./Folio_*.AppImage`.
- `folio_*_amd64.deb` — Debian/Ubuntu: `sudo apt install ./folio_*.deb`.

Linux builds need WebKitGTK 4.1 (the `.deb` installs it automatically; for the AppImage install `libwebkit2gtk-4.1-0` if your desktop does not already ship it). On NVIDIA systems Folio automatically falls back to WebKit's shared-memory renderer to avoid a blank window.

### From source

Prerequisites: **Node.js 20+**, **Rust**, and the [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/) for your OS.

On Debian/Ubuntu the system packages are:

```bash
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
  librsvg2-dev patchelf libgtk-3-dev
```

```bash
git clone https://github.com/wizardishappy-collab/folio.git
cd folio
npm install
npm run tauri dev
```

Build a release:

```bash
npm run tauri build                 # native bundles for your OS
npm run tauri build -- --bundles deb,appimage   # Linux
```

Packaged builds are produced by GitHub Actions (`.github/workflows/build.yml`) on Ubuntu 22.04 and Windows.

### Try the demo

The repository includes two ready-to-present decks:

- [`showcase/`](showcase) — an 8-slide English pitch deck for Folio (the one in the video above).
- [`example-deck/`](example-deck) — the original Chinese walkthrough.

Launch the app, click the title, and open either folder. Or drag the folder onto the window. To start from scratch, press **New deck** — Folio creates a three-slide starter deck (cover, ideas, next steps) in a folder you choose.

## Deck format

```
my-talk/
├─ deck.json          # order, titles, sections, notes (optional)
└─ pages/
   ├─ 01-cover.html   # one slide per file
   ├─ 02-problem.html
   └─ 03-idea.html
```

```json
{
  "version": 2,
  "title": { "zh": "我的演示", "en": "My Talk" },
  "description": "Optional description",
  "settings": { "showPageNumbers": true },
  "sections": [
    { "id": "intro", "title": "Intro" },
    { "id": "details", "title": "Details", "parent": "intro" }
  ],
  "pages": [
    { "id": "p1", "file": "pages/01-cover.html", "title": "Cover", "section": "intro" },
    { "id": "p2", "file": "pages/02-problem.html", "title": "Problem", "section": "intro", "notes": "Pause here." }
  ]
}
```

`deck.json` is optional: without it, Folio scans the folder for HTML files. Assets (images, fonts, video) live next to the pages and are referenced with relative paths.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `→` / `↓` / `Space` | Next page |
| `←` / `↑` / `Shift+Space` | Previous page |
| `Home` / `End` | First / last page |
| `B` `C` `G` `F` | Flip / Continuous / Grid / Present |
| `T` / `E` / `A` | Toggle TOC / editor / agent |
| `Ctrl+K` | Command palette |
| `Ctrl+O` / `Ctrl+S` | Open folder / save |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo (in the editor) |
| `Ctrl+F` | Find & replace (in the editor) |
| `Shift+N` | Speaker notes (present mode) |
| `L` / `Z` | Laser pointer / zoom (present mode) |
| `N` | Toggle page numbers |
| `?` / `Esc` | Help / exit |

## How it works

- **Tauri 2** shell with a **React 19** frontend and a **Rust** backend.
- Slides are served by a local `tiny_http` server with a per-session token path; a tiny bridge script reports scroll metrics and edge-wheel events back to the app.
- A `notify` file watcher debounces disk changes and pushes `deck-changed` events to the UI, which hot-reloads the affected page.
- The agent talks to either a local `opencode` server or any OpenAI-compatible API through Rust (rustls), with a tool loop that edits files on disk.
- The MCP endpoint speaks JSON-RPC 2.0 over HTTP and shares the same deck-root sandbox checks as the rest of the app.

## Development

```bash
npm install
npm run tauri dev      # dev app with hot reload
npm run build          # type-check + frontend build
cd src-tauri
cargo test             # Rust tests
cargo clippy --all-targets
```

## Roadmap

- macOS build (signed and notarized)
- Presenter view on a second display
- More UI languages (ja, ko, pt, it, …)
- Slide templates and a starter gallery

## Contributing

Issues and pull requests are welcome. If Folio saves you from a subscription, a ⭐ helps other people find it.

1. Fork the repo and create a branch.
2. Keep changes focused and consistent with the existing style.
3. Run `npm run build`, `cargo test`, and `cargo clippy --all-targets` before opening a PR.

## License

[MIT](LICENSE) © 2026 wizardishappy-collab
