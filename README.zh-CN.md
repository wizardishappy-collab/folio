<div align="center">

# Folio

### 你的幻灯片，就是 HTML。

**免费、本地优先、AI 原生的 PowerPoint / Keynote 替代品。**
把一整个文件夹的 HTML 当作演示文稿来放映 —— 演讲备注、激光笔、缩放、内置编辑器，还有一个能直接改稿的 AI 智能体。

[![GitHub stars](https://img.shields.io/github/stars/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/stargazers)
[![Release](https://img.shields.io/github/v/release/wizardishappy-collab/folio?style=flat-square&color=7c93ff)](https://github.com/wizardishappy-collab/folio/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078D6?style=flat-square)](#下载)
[![Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?style=flat-square)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square)](https://react.dev)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

[English](README.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md)

[**下载**](https://github.com/wizardishappy-collab/folio/releases/latest) · [快速开始](#快速开始) · [为什么选 Folio](#为什么选-folio) · [功能](#功能) · [AI 智能体](#会真正改稿的-ai-智能体)

<img src="docs/screenshot-flip.png" alt="Folio 正在放映 HTML 演示文稿" width="100%">

</div>

---

> **一句话** —— 一页一个 HTML 文件。能进 Git、能被 AI 直接编辑、不被任何格式绑架。按 `F` 直接开讲。

## 演示

<p align="center">
  <a href="docs/folio-demo.mp4"><img src="docs/demo.gif" alt="Folio 演示：翻页视图、网格总览、全屏放映" width="100%"></a>
</p>

<p align="center"><sub>▶ <a href="docs/folio-demo.mp4">观看 50 秒演示视频（MP4）</a> —— 全程在 Folio 里录制，文稿来自 <a href="showcase">showcase/</a></sub></p>

## 为什么选 Folio？

大多数演示软件把你的作品锁在一个二进制文件里。Folio 把它存成一个**文件夹**：

- **不被绑架。** 每一页都是普通 `.html`，能打开、能改、能 diff、能进 Git。
- **设计不设限。** CSS、SVG、Canvas、WebGL、视频、3D —— 浏览器能渲染的，都能做成幻灯片。
- **Git 原生。** 给演讲开分支、在 PR 里审阅改稿、回滚一次糟糕的修改。
- **AI 原生。** 文稿就是磁盘上的文本，AI 可以真正读懂并直接改写。
- **本地、私密。** 不需要账号、不上云、没有订阅、没有遥测。
- **快。** Tauri 2 + Rust + 系统 WebView，体积小、启动快。
- **多语言。** 界面支持 English、中文、Français、Deutsch、Español，可在设置菜单切换。

### Folio 和常见方案对比

| | **Folio** | PowerPoint / Keynote | reveal.js / Marp |
|---|---|---|---|
| **文件格式** | HTML 文件夹 | 二进制 `.pptx` / `.key` | Markdown 或 HTML |
| **版本管理** | ✅ 纯文本，diff 清晰 | ❌ 二进制块 | ✅ |
| **设计自由度** | ✅ 任意 Web 技术 | ⚠️ 受编辑器限制 | ⚠️ 受主题限制 |
| **AI 改稿** | ✅ 内置智能体 + MCP | ⚠️ 依赖插件 | ⚠️ 需外部工具 |
| **备注 / 激光笔 / 缩放** | ✅ 内置 | ✅ | ⚠️ 部分支持 |
| **导出** | ✅ PDF、ZIP | ✅ PDF、视频 | ⚠️ 浏览器打印 PDF |
| **离线** | ✅ | ✅ | ✅ |
| **价格** | **免费（MIT）** | 💰 订阅 / 授权 | 免费 |

> **从 PowerPoint 迁移？** Folio 不打开 `.pptx` —— 这正是它的取舍。把一页内容重做成 HTML 之后，剩下的可以交给智能体。需要发给别人看时，仍然可以导出 PDF。

### 界面一览

| 网格总览 | 内置编辑器 |
|---|---|
| ![网格视图](docs/screenshot-grid.png) | ![编辑器](docs/screenshot-editor.png) |
| **AI 智能体** | **放映模式** |
| ![智能体面板](docs/screenshot-agent.png) | ![放映模式](docs/screenshot-present.png) |

## 功能

### 四种看法

| 视图 | 快捷键 | 说明 |
|---|---|---|
| **翻页** | `B` | 一次一页。页内滚到边缘后继续滚，就翻到下一页。 |
| **连续** | `C` | 所有页竖向排开，自由滚动、随时跳转。 |
| **网格** | `G` | 缩略图总览，点哪页去哪页。 |
| **放映** | `F` | 全屏演示，控件自动隐藏，带进度条、备注、激光笔和缩放。 |

### 像原生软件一样的演讲工具

- **演讲备注** —— 每页单独备注，放映时从底部抽屉查看（`Shift+N`）。
- **激光笔** —— 按住鼠标画出渐隐的红色轨迹（`L`）。
- **缩放** —— 框选一块区域放大，讲图表或代码时特别好用（`Z`）。
- **页码与进度** —— 可选，按文稿保存。
- **自动隐藏控件** —— 放映栏会自己让开，不挡内容。

### 像文件树一样好用的目录

- 支持分组与嵌套子分组，页面按顺序归在下面。
- **拖动页面调整顺序**；拖到分组标题上，就把这一页移进该分组。
- **把 HTML 文件或整个文件夹拖到目录上**，会插入到你松手的位置。
- 右键可重命名、删除、在资源管理器中定位、用外部浏览器打开。
- 智能体改过的页面会在目录里高亮，改了什么一目了然。

### 就地编辑

- 内置 **CodeMirror 6** 编辑器，HTML 高亮（`E`）。
- `Ctrl+S` 保存即热重载 —— 不用重启，不用构建。
- **粘贴图片**：截图直接粘进幻灯片，自动存到 `assets/` 并插入光标处。
- **选区 AI**：选中一段文字，让智能体润色、改写或翻译。
- 在页面旁边直接编辑演讲备注。
- 应用会监听文件夹，在 VS Code（或 AI）里改完，界面立刻同步。

### 会真正改稿的 AI 智能体

Folio 内置一个能操作当前文稿文件夹的对话智能体，工具包括：

`get_deck` · `read_file` · `write_file` · `create_page` · `rename_page` · `move_page` · `set_page_notes` · `create_section` · `delete_page`

两种接入方式，设置里随时切换：

1. **本地 opencode（默认，零配置）** —— Folio 自动启动自己的 `opencode serve`，复用你已经配置好的模型和权限，不需要在 Folio 里填 Key。
2. **直连 API** —— 任何 OpenAI 兼容接口：填地址、Key、模型名即可。

快捷动作：**生成动画**、**翻译本页**、**优化目录**、**润色文案**。斜杠命令：`/anim` `/translate` `/toc` `/polish` `/help` `/clear` `/new`。

### MCP：让任何智能体来操作你的文稿

Folio 会把当前打开的文稿暴露成一个 **Model Context Protocol** 端点。把 Claude Code、Cursor 或任意 MCP 客户端接上去，就能读写同一个文件夹，界面会随着修改实时刷新。

工具：`list_deck`、`read_file`、`write_file`、`create_page`、`rename_page`、`move_page`、`set_page_notes`、`create_section`、`delete_page`。

端点地址在 **智能体设置 → MCP 接口地址** 里复制。

### 导出与分享

- **导出 PDF** —— 打开打印视图并自动弹出系统打印对话框，选择「另存为 PDF」即可。
- **导出 ZIP** —— 把 `deck.json`、页面和资源打成一个压缩包。
- **天生便携** —— 整个文稿就是一个文件夹，复制、压缩、提交、发送都行。
- **自动更新** —— 安装版会检查 GitHub Releases 并原地升级。

### 本地与安全

- 页面由只绑定 `127.0.0.1` 的本地 HTTP 服务提供，随机端口 + 随机令牌路径。
- 每页运行在沙箱 `<iframe>` 里，样式和脚本互不污染。
- 外部链接交给系统浏览器打开，不在文稿里跳转。
- 不需要账号、没有遥测；除非你配置 AI 后端，否则不发起网络请求。

## 快速开始

### 下载

从 **[Releases](https://github.com/wizardishappy-collab/folio/releases/latest)** 获取最新版本：

**Windows 10/11**（大多数系统已自带 WebView2）

- `Folio-*-portable.zip` —— 解压到任意位置，双击 `Folio.exe`。
- `Folio_*_x64-setup.exe` —— 带开始菜单快捷方式的安装包。

**Linux**（x86_64）

- `Folio_*_amd64.AppImage` —— 免安装：`chmod +x Folio_*.AppImage && ./Folio_*.AppImage`。
- `folio_*_amd64.deb` —— Debian/Ubuntu：`sudo apt install ./folio_*.deb`。

Linux 版依赖 WebKitGTK 4.1（`.deb` 会自动安装；AppImage 需要系统已有 `libwebkit2gtk-4.1-0`，大多数桌面环境已自带）。在 NVIDIA 显卡上，Folio 会自动切到 WebKit 的共享内存渲染器，避免出现空白窗口。

### 从源码运行

需要 **Node.js 20+**、**Rust**，以及对应系统的 [Tauri 2 环境](https://tauri.app/start/prerequisites/)。

Debian/Ubuntu 需要先安装：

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

构建发布版：

```bash
npm run tauri build                            # 当前系统的安装包
npm run tauri build -- --bundles deb,appimage  # Linux
```

安装包由 GitHub Actions（`.github/workflows/build.yml`）在 Ubuntu 22.04 和 Windows 上自动构建。

### 试试示例文稿

仓库自带两份可以直接放映的文稿：

- [`showcase/`](showcase) —— 8 页英文介绍，也就是上面视频里用的那份。
- [`example-deck/`](example-deck) —— 最早的中文讲解版。

启动后点标题打开对应文件夹，或直接把文件夹拖进窗口。想从零开始，点「新建演示文稿」——Folio 会在你选定的位置创建一个三页起始文稿（封面、要点、下一步）。

## 文稿格式

```
my-talk/
├─ deck.json          # 顺序、标题、分组、备注（可选）
└─ pages/
   ├─ 01-cover.html   # 一页一个文件
   ├─ 02-problem.html
   └─ 03-idea.html
```

```json
{
  "version": 2,
  "title": { "zh": "我的演示", "en": "My Talk" },
  "description": "可选描述",
  "settings": { "showPageNumbers": true },
  "sections": [
    { "id": "intro", "title": "开篇" },
    { "id": "details", "title": "细节", "parent": "intro" }
  ],
  "pages": [
    { "id": "p1", "file": "pages/01-cover.html", "title": "封面", "section": "intro" },
    { "id": "p2", "file": "pages/02-problem.html", "title": "问题", "section": "intro", "notes": "在这里停一下。" }
  ]
}
```

`deck.json` 是可选的：没有它，Folio 会扫描文件夹里的 HTML。图片、字体、视频等资源放在页面旁边，用相对路径引用即可。

## 快捷键

| 按键 | 动作 |
|---|---|
| `→` / `↓` / `空格` | 下一页 |
| `←` / `↑` / `Shift+空格` | 上一页 |
| `Home` / `End` | 首页 / 末页 |
| `B` `C` `G` `F` | 翻页 / 连续 / 网格 / 放映 |
| `T` / `E` / `A` | 目录 / 编辑器 / 智能体 |
| `Ctrl+K` | 命令面板 |
| `Ctrl+O` / `Ctrl+S` | 打开文件夹 / 保存 |
| `Ctrl+Z` / `Ctrl+Shift+Z` | 撤销 / 重做（编辑器内） |
| `Ctrl+F` | 查找替换（编辑器内） |
| `Shift+N` | 演讲备注（放映模式） |
| `L` / `Z` | 激光笔 / 缩放（放映模式） |
| `N` | 页码开关 |
| `?` / `Esc` | 帮助 / 退出 |

## 实现要点

- **Tauri 2** 外壳 + **React 19** 前端 + **Rust** 后端。
- 页面由本地 `tiny_http` 服务提供，带每会话令牌路径；一个极小的桥接脚本把滚动指标和边缘滚轮事件回传给应用。
- `notify` 监听文件夹变化，去抖后推送 `deck-changed` 事件，界面热重载对应页面。
- 智能体通过 Rust（rustls）连接本地 `opencode` 服务或任意 OpenAI 兼容接口，用工具循环直接改磁盘上的文件。
- MCP 端点用 HTTP 上的 JSON-RPC 2.0，和其余功能共用同一套文稿根目录安全检查。

## 开发

```bash
npm install
npm run tauri dev      # 开发模式，热重载
npm run build          # 类型检查 + 前端构建
cd src-tauri
cargo test             # Rust 测试
cargo clippy --all-targets
```

## 路线图

- macOS 构建（含签名与公证）
- 第二块屏幕的演讲者视图
- 更多界面语言（日、韩、葡、意…）
- 幻灯片模板与起始模板库

## 参与贡献

欢迎提 Issue 和 PR。如果 Folio 帮你省下了一份订阅费，点个 ⭐ 能让更多人发现它。

1. Fork 仓库并新建分支。
2. 改动尽量聚焦，风格与现有代码保持一致。
3. 提 PR 前跑一遍 `npm run build`、`cargo test` 和 `cargo clippy --all-targets`。

## 许可证

[MIT](LICENSE) © 2026 wizardishappy-collab
