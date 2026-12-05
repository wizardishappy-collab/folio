<div align="center">

# Folio

### 슬라이드는 그냥 HTML입니다.

**무료, 로컬 우선, AI 네이티브 PowerPoint / Keynote 대안.**
HTML 파일 폴더를 그대로 발표 자료로 재생하세요 — 발표자 노트, 레이저 포인터, 확대, 내장 편집기, 그리고 슬라이드를 직접 고쳐 주는 AI 에이전트까지.

[![GitHub stars](https://img.shields.io/github/stars/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/stargazers)
[![Release](https://img.shields.io/github/v/release/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078D6?style=flat-square)](#다운로드)
[![Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?style=flat-square)](https://tauri.app)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Deutsch](README.de.md)

[**다운로드**](https://github.com/wizardishappy-collab/folio/releases/latest) · [빠른 시작](#빠른-시작) · [기능](#기능)

<img src="docs/screenshot-flip.png" alt="Folio로 HTML 슬라이드 발표하기" width="100%">

</div>

---

> **요약** — 슬라이드 하나에 HTML 파일 하나. Git으로 관리하고, AI가 직접 편집하며, 특정 포맷에 묶이지 않습니다. `F`를 누르면 바로 발표.

## 데모

<p align="center">
  <a href="docs/folio-demo.mp4"><img src="docs/demo.gif" alt="Folio 데모: 플립 보기, 그리드 개요, 전체 화면 발표" width="100%"></a>
</p>

<p align="center"><sub>▶ <a href="docs/folio-demo.mp4">50초 데모 영상(MP4) 보기</a> — Folio에서 직접 녹화. <a href="showcase">showcase/</a> 덱 사용</sub></p>

## 왜 Folio인가?

대부분의 발표 도구는 작업물을 독점 바이너리 파일에 가둡니다. Folio는 **폴더**로 저장합니다.

- **락인 없음.** 모든 슬라이드가 평범한 `.html` 파일. 열고, 고치고, diff하고, Git에 넣을 수 있습니다.
- **디자인 자유.** CSS, SVG, Canvas, WebGL, 동영상, 3D — 브라우저가 그릴 수 있으면 무엇이든.
- **Git 네이티브.** 발표마다 브랜치를 만들고, PR에서 슬라이드 변경을 리뷰하고, 잘못된 수정을 되돌릴 수 있습니다.
- **AI 네이티브.** 자료가 디스크의 텍스트이므로 AI가 읽고 직접 고칠 수 있습니다.
- **로컬·프라이빗.** 계정, 클라우드, 구독, 텔레메트리 없음.
- **빠름.** Tauri 2 + Rust + 시스템 WebView. 작고 즉시 시작됩니다.
- **다국어.** UI가 English·中文·Français·Deutsch·Español을 지원합니다. 설정 메뉴에서 전환.

### 다른 도구와 비교

| | **Folio** | PowerPoint / Keynote | reveal.js / Marp |
|---|---|---|---|
| **파일 형식** | HTML 폴더 | 바이너리 `.pptx` / `.key` | Markdown / HTML |
| **버전 관리** | ✅ 일반 텍스트 | ❌ 바이너리 | ✅ |
| **디자인 자유도** | ✅ 모든 웹 기술 | ⚠️ 편집기 범위 내 | ⚠️ 테마 제약 |
| **AI 편집** | ✅ 내장 에이전트 + MCP | ⚠️ 애드온 | ⚠️ 외부 도구 |
| **노트 / 레이저 / 확대** | ✅ 내장 | ✅ | ⚠️ 일부 |
| **내보내기** | ✅ PDF, ZIP | ✅ PDF, 동영상 | ⚠️ 브라우저 인쇄 |
| **오프라인** | ✅ | ✅ | ✅ |
| **가격** | **무료 (MIT)** | 💰 구독 / 라이선스 | 무료 |

> **PowerPoint에서 옮기시나요?** Folio는 `.pptx`를 열지 않습니다. 그게 핵심입니다. 한 장을 HTML로 다시 만들면 나머지는 에이전트가 도와줄 수 있습니다. 공유용으로는 PDF로 내보낼 수 있습니다.

## 기능

### 네 가지 보기

| 보기 | 키 | 설명 |
|---|---|---|
| **플립** | `B` | 한 번에 한 페이지. 페이지 끝까지 스크롤하면 다음 장으로. |
| **연속** | `C` | 모든 페이지를 세로로 나열해 자유롭게 스크롤. |
| **그리드** | `G` | 썸네일 개요. 클릭해서 이동. |
| **발표** | `F` | 전체 화면, 컨트롤 자동 숨김, 진행 바·노트·레이저·확대. |

### 발표자 도구

- **발표자 노트** — 페이지별 메모를 하단 서랍에서 확인 (`Shift+N`).
- **레이저 포인터** — 마우스를 누르면 사라지는 붉은 궤적 (`L`).
- **확대** — 사각형으로 영역을 지정해 확대 (`Z`).
- **페이지 번호·진행률** — 선택 사항, 덱마다 저장.
- **자동 숨김 컨트롤** — 발표 바가 콘텐츠를 가리지 않습니다.

### 파일 트리 같은 목차

- 섹션과 중첩 하위 섹션.
- **페이지를 드래그해 순서 변경**, 섹션 제목에 놓으면 해당 섹션으로 이동.
- **HTML 파일이나 폴더를 목차에 드롭**하면 놓은 위치에 삽입.
- 이름 변경, 삭제, 탐색기에서 열기, 외부 브라우저로 열기.
- 에이전트가 수정한 페이지는 목록에서 하이라이트.

### 즉석 편집

- **CodeMirror 6** 내장 편집기 (`E`).
- `Ctrl+S`로 저장하면 즉시 핫 리로드.
- **이미지 붙여넣기** — 슬라이드에 바로 붙여넣으면 `assets/`에 저장되고 커서 위치에 삽입.
- **선택 영역 AI**: 텍스트를 선택해 다듬기·다시 쓰기·번역.
- 발표자 노트도 바로 편집.
- 폴더를 감시하므로 VS Code나 AI의 변경도 즉시 반영.

### 자료를 진짜로 고치는 AI 에이전트

`get_deck` · `read_file` · `write_file` · `create_page` · `rename_page` · `move_page` · `set_page_notes` · `create_section` · `delete_page`

두 가지 백엔드, 설정에서 전환:

1. **로컬 opencode (기본, 설정 불필요)** — Folio가 `opencode serve`를 자동 실행하고 기존 모델·권한을 재사용합니다. Folio에 API 키가 필요 없습니다.
2. **직접 API** — OpenAI 호환 엔드포인트.

빠른 작업: **애니메이션 생성**, **이 페이지 번역**, **목차 정리**, **문구 다듬기**. 슬래시 명령: `/anim` `/translate` `/toc` `/polish` `/help` `/clear` `/new`.

### MCP: 어떤 에이전트든 자료를 조작하게

현재 열린 덱을 **Model Context Protocol** 엔드포인트로 노출합니다. Claude Code, Cursor 등 MCP 클라이언트가 같은 폴더를 읽고 쓸 수 있으며 UI는 실시간으로 갱신됩니다.

엔드포인트는 **에이전트 설정 → MCP 엔드포인트**에 표시됩니다.

### 내보내기

- **PDF 내보내기** — 인쇄용 뷰를 열면 시스템 인쇄 대화상자가 자동으로 열리므로 "PDF로 저장"을 선택하세요.
- **ZIP 내보내기** — `deck.json`, 페이지, 에셋을 하나의 압축 파일로.
- **포터블 설계** — 덱 전체가 폴더 하나. 복사·압축·커밋·전송 모두 자유.
- **자동 업데이트** — 설치 빌드는 GitHub Releases를 확인해 제자리 업데이트합니다.

### 로컬·안전

- `127.0.0.1`에만 바인딩된 로컬 HTTP 서버(랜덤 포트 + 랜덤 토큰 경로).
- 각 페이지는 샌드박스 `<iframe>`에서 실행.
- 외부 링크는 시스템 브라우저로.
- 계정·텔레메트리 없음.

## 빠른 시작

### 다운로드

**[Releases](https://github.com/wizardishappy-collab/folio/releases/latest)** 에서:

- `Folio-*-portable.zip` — 아무 곳에나 풀고 `Folio.exe` 실행.
- `Folio_*_x64-setup.exe` — Windows 설치 프로그램.

**Windows 10/11** (WebView2는 대부분 기본 포함).

**Linux** (x86_64)

- `Folio_*_amd64.AppImage` — `chmod +x` 후 바로 실행.
- `folio_*_amd64.deb` — `sudo apt install ./folio_*.deb`.

Linux 버전은 WebKitGTK 4.1을 사용합니다(`.deb`는 자동 설치, AppImage는 시스템에 `libwebkit2gtk-4.1-0`이 필요하며 대부분의 데스크톱에 포함되어 있습니다). NVIDIA 환경에서는 빈 창을 피하기 위해 자동으로 공유 메모리 렌더러로 전환합니다.

### 소스에서 실행

**Node.js 20+**, **Rust**, [Tauri 2 사전 요구사항](https://tauri.app/start/prerequisites/)이 필요합니다.

```bash
git clone https://github.com/wizardishappy-collab/folio.git
cd folio
npm install
npm run tauri dev
```

### 샘플 덱

[`showcase/`](showcase)에 Folio를 소개하는 8페이지 영어 덱(위 영상에 사용)과 [`example-deck/`](example-deck)에 중국어 덱이 있습니다. 실행 후 폴더를 열거나 창에 드래그하세요. 처음부터 시작하려면 "새 프레젠테이션"을 누르면 3페이지 스타터 덱(표지·요점·다음 단계)이 선택한 위치에 생성됩니다.

## 덱 형식

```
my-talk/
├─ deck.json          # 순서·제목·섹션·노트 (선택)
└─ pages/
   ├─ 01-cover.html
   ├─ 02-problem.html
   └─ 03-idea.html
```

`deck.json`이 없으면 폴더의 HTML을 자동으로 스캔합니다. 이미지·폰트 같은 에셋은 페이지 옆에 두고 상대 경로로 참조합니다.

## 단축키

| 키 | 동작 |
|---|---|
| `→` / `↓` / `Space` | 다음 |
| `←` / `↑` / `Shift+Space` | 이전 |
| `B` `C` `G` `F` | 플립 / 연속 / 그리드 / 발표 |
| `T` / `E` / `A` | 목차 / 편집기 / 에이전트 |
| `Ctrl+K` | 명령 팔레트 |
| `Ctrl+O` / `Ctrl+S` | 폴더 열기 / 저장 |
| `Ctrl+Z` / `Ctrl+Shift+Z` | 실행 취소 / 다시 실행 (편집기) |
| `Ctrl+F` | 찾기·바꾸기 (편집기) |
| `Shift+N` | 발표자 노트 |
| `L` / `Z` | 레이저 / 확대 |
| `?` / `Esc` | 도움말 / 종료 |

## 개발

```bash
npm install
npm run tauri dev
npm run build
cd src-tauri && cargo test && cargo clippy --all-targets
```

## 라이선스

[MIT](LICENSE) © 2026 wizardishappy-collab
