<div align="center">

# Folio

### Tus diapositivas son solo HTML.

**Una alternativa gratuita, local-first y nativa de IA a PowerPoint y Keynote.**
Apunta Folio a una carpeta de archivos HTML y preséntala como una baraja — notas del orador, puntero láser, zoom, editor integrado y un agente de IA que edita las diapositivas por ti.

[![GitHub stars](https://img.shields.io/github/stars/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/stargazers)
[![Release](https://img.shields.io/github/v/release/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078D6?style=flat-square)](#descarga)
[![Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?style=flat-square)](https://tauri.app)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Deutsch](README.de.md)

[**Descargar**](https://github.com/wizardishappy-collab/folio/releases/latest) · [Inicio rápido](#inicio-rápido) · [Funciones](#funciones)

<img src="docs/screenshot-flip.png" alt="Folio presentando una baraja HTML" width="100%">

</div>

---

> **En resumen** — Un archivo HTML por diapositiva. Compatible con Git, editable por IA y sin dependencias de formato. Pulsa `F` para presentar.

## Demo

<p align="center">
  <a href="docs/folio-demo.mp4"><img src="docs/demo.gif" alt="Demo de Folio: vista de volteo, cuadrícula y presentación a pantalla completa" width="100%"></a>
</p>

<p align="center"><sub>▶ <a href="docs/folio-demo.mp4">Ver la demo de 50 segundos (MP4)</a> — grabada en Folio con la baraja <a href="showcase">showcase/</a></sub></p>

## ¿Por qué Folio?

La mayoría de herramientas guardan tu trabajo en un binario propietario. Folio lo guarda como una **carpeta**:

- **Sin dependencias.** Cada diapositiva es un `.html` normal que puedes abrir, editar, comparar y versionar con Git.
- **Diseño sin límites.** CSS, SVG, Canvas, WebGL, vídeo, 3D — cualquier cosa que el navegador pueda renderizar.
- **Nativo para Git.** Crea una rama por charla, revisa cambios en un pull request, revierte una edición.
- **Nativo para IA.** La baraja es texto en disco, así que un agente puede leerla y reescribirla directamente.
- **Local y privado.** Sin cuenta, sin nube, sin suscripción, sin telemetría.
- **Rápido.** Tauri 2 + Rust + el WebView del sistema. Binario pequeño, arranque instantáneo.
- **Localizado.** Interfaz en English, 中文, Français, Deutsch y Español — cámbiala desde el menú de ajustes.

### Folio frente a las alternativas

| | **Folio** | PowerPoint / Keynote | reveal.js / Marp |
|---|---|---|---|
| **Formato** | Carpeta de HTML | `.pptx` / `.key` binario | Markdown o HTML |
| **Control de versiones** | ✅ Texto plano | ❌ Binario | ✅ |
| **Libertad de diseño** | ✅ Cualquier tecnología web | ⚠️ Dentro del editor | ⚠️ Limitada por el tema |
| **Edición con IA** | ✅ Agente integrado + MCP | ⚠️ Complementos | ⚠️ Herramientas externas |
| **Notas / láser / zoom** | ✅ Integrados | ✅ | ⚠️ Parcial |
| **Exportación** | ✅ PDF, ZIP | ✅ PDF, vídeo | ⚠️ PDF vía navegador |
| **Sin conexión** | ✅ | ✅ | ✅ |
| **Precio** | **Gratis (MIT)** | 💰 Suscripción / licencia | Gratis |

> **¿Vienes de PowerPoint?** Folio no abre `.pptx` — esa es la idea. Reconstruye una diapositiva como HTML una vez y deja que el agente ayude con el resto. Aún puedes exportar a PDF para quien solo necesite leerlo.

## Funciones

### Cuatro formas de ver la baraja

| Vista | Tecla | Qué es |
|---|---|---|
| **Volteo** | `B` | Una página a la vez. Al llegar al borde, sigue desplazándote para pasar. |
| **Continuo** | `C` | Todas las páginas en vertical, con desplazamiento libre. |
| **Cuadrícula** | `G` | Vista de miniaturas; haz clic para saltar. |
| **Presentación** | `F` | Pantalla completa, controles que se ocultan, barra de progreso, notas, láser y zoom. |

### Herramientas de presentador

- **Notas del orador** — por página, en un panel inferior durante la charla (`Shift+N`).
- **Puntero láser** — mantén el botón para dibujar un trazo rojo que se desvanece (`L`).
- **Zoom** — arrastra un rectángulo para ampliar un gráfico o una línea de código (`Z`).
- **Números de página y progreso** — opcionales, guardados por baraja.
- **Controles autoocultables** — la barra se aparta sola.

### Un índice que se comporta como un árbol de archivos

- Secciones y subsecciones anidadas.
- **Arrastra páginas para reordenarlas** o suéltalas sobre una sección para moverlas allí.
- **Suelta archivos HTML o carpetas sobre el índice** y se insertan donde las sueltes.
- Renombra, elimina, muestra en el explorador o abre en el navegador externo.
- Las páginas editadas por el agente se resaltan.

### Edición en el sitio

- Editor **CodeMirror 6** integrado (`E`).
- `Ctrl+S` guarda y recarga al instante.
- **Pega imágenes** directamente en una diapositiva — se guardan en `assets/` y se insertan en el cursor.
- **IA sobre selección**: selecciona texto y pide pulir, reescribir o traducir.
- Edita las notas del orador junto a la página.
- La app vigila la carpeta: los cambios de VS Code o de una IA aparecen al momento.

### Un agente de IA que de verdad edita tu baraja

`get_deck` · `read_file` · `write_file` · `create_page` · `rename_page` · `move_page` · `set_page_notes` · `create_section` · `delete_page`

Dos backends, intercambiables en ajustes:

1. **opencode local (por defecto, sin configuración)** — Folio inicia su propio `opencode serve` y reutiliza tus modelos y permisos. Sin clave de API dentro de Folio.
2. **API directa** — cualquier endpoint compatible con OpenAI.

Acciones rápidas: **generar animaciones**, **traducir esta página**, **ordenar el índice**, **pulir el texto**. Comandos: `/anim` `/translate` `/toc` `/polish` `/help` `/clear` `/new`.

### MCP: deja que cualquier agente maneje la baraja

Folio expone la baraja abierta como un endpoint **Model Context Protocol**. Conecta Claude Code, Cursor o cualquier cliente MCP para leer y editar la misma carpeta, con recarga en vivo.

La URL aparece en **Ajustes del agente → Endpoint MCP**.

### Exportar y compartir

- **Exportar PDF** — abre una vista lista para imprimir y lanza el diálogo de impresión del sistema; elige "Guardar como PDF".
- **Exportar ZIP** — empaqueta `deck.json`, páginas y recursos en un archivo.
- **Portable por diseño** — toda la baraja es una carpeta; cópiala, comprímela, envíala.
- **Actualización automática** — las builds instaladas comprueban GitHub Releases y se actualizan en el sitio.

### Local y seguro

- Servidor HTTP local ligado solo a `127.0.0.1`, puerto aleatorio y ruta con token aleatorio.
- Cada página se ejecuta en un `<iframe>` aislado.
- Los enlaces externos se abren en el navegador del sistema.
- Sin cuenta, sin telemetría.

## Inicio rápido

### Descarga

Obtén la última versión en **[Releases](https://github.com/wizardishappy-collab/folio/releases/latest)**:

- `Folio-*-portable.zip` — descomprime y ejecuta `Folio.exe`.
- `Folio_*_x64-setup.exe` — instalador de Windows.

Requiere **Windows 10/11** con WebView2 (incluido en la mayoría de sistemas).

**Linux** (x86_64)

- `Folio_*_amd64.AppImage` — portable: `chmod +x Folio_*.AppImage && ./Folio_*.AppImage`.
- `folio_*_amd64.deb` — Debian/Ubuntu: `sudo apt install ./folio_*.deb`.

Las builds de Linux usan WebKitGTK 4.1 (el `.deb` lo instala; para el AppImage necesitas `libwebkit2gtk-4.1-0`, que ya viene en la mayoría de escritorios). En sistemas NVIDIA, Folio cambia automáticamente al renderizador de memoria compartida para evitar una ventana en blanco.

### Desde el código

Necesitas **Node.js 20+**, **Rust** y los [requisitos de Tauri 2](https://tauri.app/start/prerequisites/).

```bash
git clone https://github.com/wizardishappy-collab/folio.git
cd folio
npm install
npm run tauri dev
```

### Prueba la demo

El repositorio incluye dos barajas listas para presentar: [`showcase/`](showcase), una baraja de 8 páginas en inglés sobre Folio (la del vídeo), y [`example-deck/`](example-deck), la versión original en chino. Ábrela desde la app o arrástrala a la ventana. Para empezar de cero, pulsa **Nueva presentación** — Folio crea una baraja inicial de tres diapositivas (portada, ideas, siguientes pasos) en la carpeta que elijas.

## Formato de la baraja

```
my-talk/
├─ deck.json          # orden, títulos, secciones, notas (opcional)
└─ pages/
   ├─ 01-cover.html
   ├─ 02-problem.html
   └─ 03-idea.html
```

Sin `deck.json`, Folio escanea la carpeta en busca de HTML. Los recursos (imágenes, fuentes) van junto a las páginas y se referencian con rutas relativas.

## Atajos de teclado

| Tecla | Acción |
|---|---|
| `→` / `↓` / `Espacio` | Siguiente |
| `←` / `↑` / `Shift+Espacio` | Anterior |
| `B` `C` `G` `F` | Volteo / Continuo / Cuadrícula / Presentación |
| `T` / `E` / `A` | Índice / editor / agente |
| `Ctrl+K` | Paleta de comandos |
| `Ctrl+O` / `Ctrl+S` | Abrir carpeta / guardar |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Deshacer / rehacer (editor) |
| `Ctrl+F` | Buscar y reemplazar (editor) |
| `Shift+N` | Notas del orador |
| `L` / `Z` | Láser / zoom |
| `?` / `Esc` | Ayuda / salir |

## Desarrollo

```bash
npm install
npm run tauri dev
npm run build
cd src-tauri && cargo test && cargo clippy --all-targets
```

## Licencia

[MIT](LICENSE) © 2026 wizardishappy-collab
