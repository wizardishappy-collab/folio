<div align="center">

# Folio

### スライドは、ただの HTML。

**無料・ローカルファースト・AI ネイティブな PowerPoint / Keynote の代替。**
HTML ファイルのフォルダをそのままプレゼン資料として再生 —— スピーカーノート、レーザーポインター、ズーム、内蔵エディタ、そしてスライドを直接書き換える AI エージェント。

[![GitHub stars](https://img.shields.io/github/stars/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/stargazers)
[![Release](https://img.shields.io/github/v/release/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078D6?style=flat-square)](#ダウンロード)
[![Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?style=flat-square)](https://tauri.app)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

[English](README.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md)

[**ダウンロード**](https://github.com/wizardishappy-collab/folio/releases/latest) · [クイックスタート](#クイックスタート) · [機能](#機能)

<img src="docs/screenshot-flip.png" alt="Folio で HTML スライドを表示" width="100%">

</div>

---

> **要点** —— 1 スライド = 1 個の HTML。Git で管理でき、AI が直接編集でき、形式に縛られない。`F` でプレゼン開始。

## デモ

<p align="center">
  <a href="docs/folio-demo.mp4"><img src="docs/demo.gif" alt="Folio のデモ：フリップ表示、グリッド一覧、全画面プレゼン" width="100%"></a>
</p>

<p align="center"><sub>▶ <a href="docs/folio-demo.mp4">50 秒のデモ動画（MP4）を見る</a> — Folio 自身で収録。<a href="showcase">showcase/</a> の資料を使用</sub></p>

## なぜ Folio？

一般的なプレゼンソフトは作品を独自のバイナリ形式に閉じ込めます。Folio は**フォルダ**として保存します。

- **ロックインなし。** すべてのスライドが普通の `.html`。開く・編集する・diff を取る・Git に入れる、すべて自由。
- **デザインの自由。** CSS、SVG、Canvas、WebGL、動画、3D —— ブラウザが描けるものは何でも使える。
- **Git ネイティブ。** 講演ごとにブランチを切り、PR でスライドの変更をレビューし、失敗した編集を巻き戻せる。
- **AI ネイティブ。** 資料はディスク上のテキストなので、AI が読んで直接書き換えられる。
- **ローカルでプライベート。** アカウント不要、クラウド不要、サブスク不要、テレメトリなし。
- **高速。** Tauri 2 + Rust + システム WebView。軽量で起動が速い。
- **多言語。** UI は English・中文・Français・Deutsch・Español に対応。設定メニューから切り替え。

### 他のツールとの比較

| | **Folio** | PowerPoint / Keynote | reveal.js / Marp |
|---|---|---|---|
| **ファイル形式** | HTML フォルダ | バイナリ `.pptx` / `.key` | Markdown / HTML |
| **バージョン管理** | ✅ プレーンテキスト | ❌ バイナリ | ✅ |
| **デザインの自由度** | ✅ 任意の Web 技術 | ⚠️ エディタの範囲内 | ⚠️ テーマ依存 |
| **AI 編集** | ✅ 内蔵エージェント + MCP | ⚠️ アドオン | ⚠️ 外部ツール |
| **ノート / レーザー / ズーム** | ✅ 内蔵 | ✅ | ⚠️ 一部 |
| **エクスポート** | ✅ PDF、ZIP | ✅ PDF、動画 | ⚠️ ブラウザ印刷 |
| **オフライン** | ✅ | ✅ | ✅ |
| **価格** | **無料（MIT）** | 💰 サブスク / ライセンス | 無料 |

> **PowerPoint からの移行？** Folio は `.pptx` を開きません。それが方針です。1 枚を HTML として作り直せば、残りはエージェントに任せられます。共有用に PDF 書き出しも可能です。

## 機能

### 4 つの表示モード

| モード | キー | 内容 |
|---|---|---|
| **フリップ** | `B` | 1 ページずつ表示。ページ端までスクロールすると次へ。 |
| **連続** | `C` | 全ページを縦に並べ、自由にスクロール。 |
| **グリッド** | `G` | サムネイル一覧。クリックでジャンプ。 |
| **プレゼン** | `F` | 全画面。コントロールは自動で隠れ、進行バー・ノート・レーザー・ズーム付き。 |

### プレゼンター向けツール

- **スピーカーノート** —— ページごとのメモを下部ドロワーで表示（`Shift+N`）。
- **レーザーポインター** —— マウスを押しながら赤い軌跡を描く（`L`）。
- **ズーム** —— 矩形で囲んだ範囲を拡大（`Z`）。
- **ページ番号と進捗** —— 任意、資料ごとに保存。
- **自動で隠れるコントロール** —— 邪魔にならない。

### ファイルツリーのような目次

- セクションとネストしたサブセクション。
- **ページをドラッグして並べ替え**、セクション見出しにドロップすればそのセクションへ移動。
- **HTML ファイルやフォルダを目次にドロップ**すると、落とした位置に挿入。
- 名前変更、削除、エクスプローラーで表示、外部ブラウザで開く。
- エージェントが編集したページはハイライト表示。

### その場で編集

- **CodeMirror 6** 内蔵エディタ（`E`）。
- `Ctrl+S` で保存 → 即ホットリロード。
- **画像を貼り付け** —— スライドに直接貼り付けると `assets/` に保存され、カーソル位置に挿入。
- **選択範囲 AI**：テキストを選んで添削・書き換え・翻訳。
- スピーカーノートもその場で編集。
- フォルダを監視するので、VS Code や AI の変更も即反映。

### 資料を本当に書き換える AI エージェント

`get_deck` · `read_file` · `write_file` · `create_page` · `rename_page` · `move_page` · `set_page_notes` · `create_section` · `delete_page`

2 つのバックエンドを設定で切り替え：

1. **ローカル opencode（既定・設定不要）** —— Folio が `opencode serve` を自動起動し、既存のモデルと権限を再利用。Folio に API キーは不要。
2. **直接 API** —— OpenAI 互換の任意のエンドポイント。

クイックアクション：**アニメーション生成**、**このページを翻訳**、**目次を整理**、**文章を推敲**。スラッシュコマンド：`/anim` `/translate` `/toc` `/polish` `/help` `/clear` `/new`。

### MCP：任意のエージェントに資料を操作させる

現在開いている資料を **Model Context Protocol** エンドポイントとして公開。Claude Code、Cursor、その他の MCP クライアントから同じフォルダを読み書きでき、UI はリアルタイムで更新されます。

エンドポイントは **エージェント設定 → MCP エンドポイント** に表示されます。

### エクスポート

- **PDF 書き出し** —— 印刷用ビューを開き、システムの印刷ダイアログが自動で開くので「PDF に保存」を選択。
- **ZIP 書き出し** —— `deck.json`、ページ、アセットを 1 つのアーカイブに。
- **ポータブル設計** —— 資料は 1 つのフォルダ。コピー・圧縮・コミット・送信、すべて自由。
- **自動更新** —— インストール版は GitHub Releases をチェックしてその場で更新。

### ローカルで安全

- `127.0.0.1` のみにバインドしたローカル HTTP サーバ（ランダムポート + ランダムトークンパス）。
- 各ページはサンドボックス化された `<iframe>` で実行。
- 外部リンクはシステムブラウザで開く。
- アカウント不要、テレメトリなし。

## クイックスタート

### ダウンロード

**[Releases](https://github.com/wizardishappy-collab/folio/releases/latest)** から：

- `Folio-*-portable.zip` —— 任意の場所に解凍して `Folio.exe` を実行。
- `Folio_*_x64-setup.exe` —— Windows インストーラ。

**Windows 10/11**（WebView2 は多くの環境に同梱）。

**Linux**（x86_64）

- `Folio_*_amd64.AppImage` —— `chmod +x` して実行するだけ。
- `folio_*_amd64.deb` —— `sudo apt install ./folio_*.deb`。

Linux 版は WebKitGTK 4.1 を使用します（`.deb` は自動導入。AppImage はシステムに `libwebkit2gtk-4.1-0` が必要ですが、多くのデスクトップに同梱されています）。NVIDIA 環境では空白ウィンドウを避けるため、自動的に共有メモリレンダラーへ切り替わります。

### ソースから

**Node.js 20+**、**Rust**、[Tauri 2 の前提環境](https://tauri.app/start/prerequisites/) が必要です。

```bash
git clone https://github.com/wizardishappy-collab/folio.git
cd folio
npm install
npm run tauri dev
```

### サンプル資料

[`showcase/`](showcase) に Folio 自身を紹介する 8 ページの英語資料（上の動画で使用）と、[`example-deck/`](example-deck) に中国語の資料が入っています。起動後にフォルダを開くか、ウィンドウにドラッグしてください。一から始めたい場合は「新しいプレゼンテーション」を押すと、3 ページのスターター資料（表紙・要点・次のステップ）が選択した場所に作成されます。

## 資料フォーマット

```
my-talk/
├─ deck.json          # 順序・タイトル・セクション・ノート（任意）
└─ pages/
   ├─ 01-cover.html
   ├─ 02-problem.html
   └─ 03-idea.html
```

`deck.json` がなくても、フォルダ内の HTML を自動スキャンします。画像やフォントなどのアセットはページと同じ場所に置き、相対パスで参照します。

## キーボードショートカット

| キー | 動作 |
|---|---|
| `→` / `↓` / `Space` | 次へ |
| `←` / `↑` / `Shift+Space` | 前へ |
| `B` `C` `G` `F` | フリップ / 連続 / グリッド / プレゼン |
| `T` / `E` / `A` | 目次 / エディタ / エージェント |
| `Ctrl+K` | コマンドパレット |
| `Ctrl+O` / `Ctrl+S` | フォルダを開く / 保存 |
| `Ctrl+Z` / `Ctrl+Shift+Z` | 元に戻す / やり直す（エディタ内） |
| `Ctrl+F` | 検索と置換（エディタ内） |
| `Shift+N` | スピーカーノート |
| `L` / `Z` | レーザー / ズーム |
| `?` / `Esc` | ヘルプ / 終了 |

## 開発

```bash
npm install
npm run tauri dev
npm run build
cd src-tauri && cargo test && cargo clippy --all-targets
```

## ライセンス

[MIT](LICENSE) © 2026 wizardishappy-collab
