<div align="center">

# Folio

### Deine Folien sind einfach HTML.

**Eine kostenlose, lokale, KI-native Alternative zu PowerPoint und Keynote.**
Richte Folio auf einen Ordner mit HTML-Dateien und präsentiere ihn als Deck — Sprechernotizen, Laserpointer, Zoom, integrierter Editor und ein KI-Agent, der deine Folien direkt bearbeitet.

[![GitHub stars](https://img.shields.io/github/stars/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/stargazers)
[![Release](https://img.shields.io/github/v/release/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078D6?style=flat-square)](#download)
[![Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?style=flat-square)](https://tauri.app)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Deutsch**

[**Download**](https://github.com/wizardishappy-collab/folio/releases/latest) · [Schnellstart](#schnellstart) · [Funktionen](#funktionen)

<img src="docs/screenshot-flip.png" alt="Folio präsentiert ein HTML-Deck" width="100%">

</div>

---

> **Kurz gesagt** — Eine HTML-Datei pro Folie. Git-freundlich, KI-editierbar, kein Format-Lock-in. `F` drücken und präsentieren.

## Demo

<p align="center">
  <a href="docs/folio-demo.mp4"><img src="docs/demo.gif" alt="Folio-Demo: Blätteransicht, Rasterübersicht und Vollbildpräsentation" width="100%"></a>
</p>

<p align="center"><sub>▶ <a href="docs/folio-demo.mp4">50-Sekunden-Demo (MP4) ansehen</a> — in Folio aufgenommen, mit dem Deck aus <a href="showcase">showcase/</a></sub></p>

## Warum Folio?

Die meisten Präsentationsprogramme speichern deine Arbeit in einem proprietären Binärformat. Folio speichert sie als **Ordner**:

- **Kein Lock-in.** Jede Folie ist eine normale `.html`-Datei — öffnen, bearbeiten, diffen, mit Git versionieren.
- **Unbegrenztes Design.** CSS, SVG, Canvas, WebGL, Video, 3D — alles, was der Browser darstellen kann.
- **Git-native.** Branch pro Vortrag, Änderungen im Pull Request prüfen, schlechte Edits zurückrollen.
- **KI-native.** Das Deck ist Text auf der Festplatte, also kann ein Agent es lesen und direkt umschreiben.
- **Lokal und privat.** Kein Konto, keine Cloud, kein Abo, keine Telemetrie.
- **Schnell.** Tauri 2 + Rust + System-WebView. Kleines Binary, sofortiger Start.
- **Lokalisiert.** Oberfläche auf English, 中文, Français, Deutsch und Español — umschaltbar im Einstellungsmenü.

### Folio im Vergleich

| | **Folio** | PowerPoint / Keynote | reveal.js / Marp |
|---|---|---|---|
| **Format** | HTML-Ordner | Binäres `.pptx` / `.key` | Markdown oder HTML |
| **Versionskontrolle** | ✅ Klartext | ❌ Binär | ✅ |
| **Designfreiheit** | ✅ Jede Web-Technik | ⚠️ Im Editor | ⚠️ Theme-gebunden |
| **KI-Bearbeitung** | ✅ Integrierter Agent + MCP | ⚠️ Add-ons | ⚠️ Externe Tools |
| **Notizen / Laser / Zoom** | ✅ Integriert | ✅ | ⚠️ Teilweise |
| **Export** | ✅ PDF, ZIP | ✅ PDF, Video | ⚠️ PDF über Browser |
| **Offline** | ✅ | ✅ | ✅ |
| **Preis** | **Kostenlos (MIT)** | 💰 Abo / Lizenz | Kostenlos |

> **Umzug von PowerPoint?** Folio öffnet keine `.pptx` — das ist der Punkt. Baue eine Folie einmal als HTML neu, den Rest kann der Agent übernehmen. Für Empfänger ohne Folio gibt es weiterhin den PDF-Export.

## Funktionen

### Vier Ansichten

| Ansicht | Taste | Beschreibung |
|---|---|---|
| **Blättern** | `B` | Eine Seite nach der anderen. Am Seitenrand weiterscrollen = nächste Folie. |
| **Fortlaufend** | `C` | Alle Seiten untereinander, frei scrollbar. |
| **Raster** | `G` | Thumbnail-Übersicht, Klick zum Springen. |
| **Präsentation** | `F` | Vollbild, automatisch ausblendende Steuerung, Fortschritt, Notizen, Laser, Zoom. |

### Präsentationswerkzeuge

- **Sprechernotizen** — pro Folie, im Drawer während des Vortrags (`Shift+N`).
- **Laserpointer** — Maustaste halten und eine verblassende rote Spur zeichnen (`L`).
- **Zoom** — Rechteck aufziehen und einen Ausschnitt vergrößern (`Z`).
- **Seitenzahlen und Fortschritt** — optional, pro Deck gespeichert.
- **Ausblendende Steuerung** — die Leiste stört nicht.

### Ein Inhaltsverzeichnis wie ein Dateibaum

- Abschnitte und verschachtelte Unterabschnitte.
- **Folien per Drag & Drop umsortieren** oder auf eine Abschnittsüberschrift ziehen, um sie dorthin zu verschieben.
- **HTML-Dateien oder ganze Ordner auf das Verzeichnis ziehen** — sie werden genau dort eingefügt.
- Umbenennen, löschen, im Explorer zeigen oder extern öffnen.
- Vom Agenten bearbeitete Folien werden hervorgehoben.

### Direkt bearbeiten

- Integrierter **CodeMirror 6**-Editor (`E`).
- `Ctrl+S` speichert und lädt sofort neu.
- **Bilder einfügen** — direkt in eine Folie einfügen: sie werden unter `assets/` gespeichert und an der Cursorposition eingefügt.
- **Auswahl-KI**: Text markieren und polieren, umschreiben oder übersetzen lassen.
- Sprechernotizen direkt neben der Folie bearbeiten.
- Die App überwacht den Ordner — Änderungen aus VS Code oder von einer KI erscheinen sofort.

### Ein KI-Agent, der das Deck wirklich bearbeitet

`get_deck` · `read_file` · `write_file` · `create_page` · `rename_page` · `move_page` · `set_page_notes` · `create_section` · `delete_page`

Zwei Backends, in den Einstellungen umschaltbar:

1. **Lokales opencode (Standard, ohne Konfiguration)** — Folio startet einen eigenen `opencode serve` und nutzt deine vorhandenen Modelle und Rechte. Kein API-Key in Folio nötig.
2. **Direkte API** — jeder OpenAI-kompatible Endpunkt.

Schnellaktionen: **Animationen erzeugen**, **diese Folie übersetzen**, **Inhaltsverzeichnis aufräumen**, **Text polieren**. Slash-Befehle: `/anim` `/translate` `/toc` `/polish` `/help` `/clear` `/new`.

### MCP: jeder Agent kann das Deck steuern

Folio stellt das geöffnete Deck als **Model Context Protocol**-Endpunkt bereit. Claude Code, Cursor oder ein anderer MCP-Client kann denselben Ordner lesen und bearbeiten — die Oberfläche lädt live nach.

Die URL steht unter **Agent-Einstellungen → MCP-Endpunkt**.

### Exportieren und teilen

- **PDF exportieren** — öffnet eine druckfertige Ansicht und löst automatisch den System-Druckdialog aus; „Als PDF speichern" wählen.
- **ZIP exportieren** — packt `deck.json`, Seiten und Assets in ein Archiv.
- **Portabel** — das ganze Deck ist ein Ordner; kopieren, zippen, committen, verschicken.
- **Auto-Update** — installierte Builds prüfen GitHub Releases und aktualisieren sich selbst.

### Lokal und sicher

- Lokaler HTTP-Server nur auf `127.0.0.1`, zufälliger Port und zufälliger Token-Pfad.
- Jede Seite läuft in einem isolierten `<iframe>`.
- Externe Links öffnen im Systembrowser.
- Kein Konto, keine Telemetrie.

## Schnellstart

### Download

Hol dir die neueste Version aus den **[Releases](https://github.com/wizardishappy-collab/folio/releases/latest)**:

- `Folio-*-portable.zip` — entpacken und `Folio.exe` starten.
- `Folio_*_x64-setup.exe` — Windows-Installer.

Benötigt **Windows 10/11** mit WebView2 (meist vorinstalliert).

**Linux** (x86_64)

- `Folio_*_amd64.AppImage` — portabel: `chmod +x Folio_*.AppImage && ./Folio_*.AppImage`.
- `folio_*_amd64.deb` — Debian/Ubuntu: `sudo apt install ./folio_*.deb`.

Linux-Builds nutzen WebKitGTK 4.1 (das `.deb` installiert es; für das AppImage wird `libwebkit2gtk-4.1-0` benötigt, das die meisten Desktops bereits mitbringen). Auf NVIDIA-Systemen wechselt Folio automatisch zum Shared-Memory-Renderer, damit kein leeres Fenster erscheint.

### Aus dem Quellcode

Voraussetzungen: **Node.js 20+**, **Rust** und die [Tauri-2-Voraussetzungen](https://tauri.app/start/prerequisites/).

```bash
git clone https://github.com/wizardishappy-collab/folio.git
cd folio
npm install
npm run tauri dev
```

### Demo ausprobieren

Das Repository enthält zwei fertige Decks: [`showcase/`](showcase) — ein 8-seitiges englisches Deck über Folio (das aus dem Video) — und [`example-deck/`](example-deck), die ursprüngliche chinesische Version. In der App öffnen oder den Ordner ins Fenster ziehen. Für den Start von null: **Neue Präsentation** drücken — Folio erstellt ein dreiseitiges Starter-Deck (Titelseite, Ideen, nächste Schritte) im gewählten Ordner.

## Deck-Format

```
my-talk/
├─ deck.json          # Reihenfolge, Titel, Abschnitte, Notizen (optional)
└─ pages/
   ├─ 01-cover.html
   ├─ 02-problem.html
   └─ 03-idea.html
```

Ohne `deck.json` durchsucht Folio den Ordner nach HTML-Dateien. Assets (Bilder, Fonts) liegen neben den Seiten und werden relativ referenziert.

## Tastenkürzel

| Taste | Aktion |
|---|---|
| `→` / `↓` / `Leertaste` | Nächste Folie |
| `←` / `↑` / `Shift+Leertaste` | Vorherige Folie |
| `B` `C` `G` `F` | Blättern / Fortlaufend / Raster / Präsentation |
| `T` / `E` / `A` | Verzeichnis / Editor / Agent |
| `Ctrl+K` | Befehlspalette |
| `Ctrl+O` / `Ctrl+S` | Ordner öffnen / speichern |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Rückgängig / Wiederholen (Editor) |
| `Ctrl+F` | Suchen und Ersetzen (Editor) |
| `Shift+N` | Sprechernotizen |
| `L` / `Z` | Laser / Zoom |
| `?` / `Esc` | Hilfe / beenden |

## Entwicklung

```bash
npm install
npm run tauri dev
npm run build
cd src-tauri && cargo test && cargo clippy --all-targets
```

## Lizenz

[MIT](LICENSE) © 2026 wizardishappy-collab
