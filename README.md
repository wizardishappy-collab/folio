# Folio

把文件夹里的 HTML 文件当演示文稿翻页浏览的桌面工具 —— 一页一个文件，按 F 登台放映。

基于 Tauri 2（Rust + WebView2）、React 19、CodeMirror 6。

## 功能

- **翻页（B）**：一次一页；页内滚到底，继续滚即翻页
- **连续（C）**：所有页竖向排开，自由滚动、跳转
- **概览（G）**：缩略图网格，点选直达
- **演示（F）**：全屏放映，控件自动隐藏
- **目录侧栏**：拖拽排序、双击改标题、新建 / 删除页面
- **内置编辑器（E）**：CodeMirror 6，Ctrl+S 即存即刷，监听磁盘变更实时同步
- **实时同步**：文件夹内容变化自动刷新，manifest 编辑同样生效
- **浅 / 深色主题**、无边框窗口（自绘 8 向缩放）、拖放打开文件夹或替换当前页

## 数据格式

```
my-deck/
├─ deck.json      # 顺序 · 标题 · 分组（可选，缺省按文件名扫描）
└─ pages/
   └─ *.html      # 一页一个文件，样式技术栈不限
```

```json
{
  "version": 1,
  "title": "演示标题",
  "sections": [{ "id": "intro", "title": "开篇" }],
  "pages": [{ "id": "p1", "file": "pages/01-cover.html", "title": "封面", "section": "intro" }]
}
```

仓库自带 `example-deck/`（Folio 自己的 8 页介绍），启动后在空态页一键打开。

## 开发

```bash
npm install
npm run tauri dev
```

构建：`npm run tauri build`；前端检查：`npm run build`；Rust 测试：`cargo test`（在 `src-tauri/` 下）。

## 实现要点

- 页面经内置 HTTP 服务（仅绑定 `127.0.0.1`，随机端口 + 随机令牌路径）加载，服务端向 HTML 注入细小的事件桥脚本
- 事件桥经 `postMessage` 上报滚动指标与边缘滚轮，实现"内容滚到底继续滚即翻页"，页面仍可在沙箱 iframe 内正常滚动
- 页面在 `sandbox` iframe 中隔离运行，样式互不污染；外链点击拦截后交系统浏览器打开
- `notify` 监听 deck 目录，250ms 去抖 + 自写入抑制，变更经 `deck-changed` 事件推送到前端

## 快捷键

| 键 | 动作 |
| --- | --- |
| `→` / `空格` / `←` | 下一页 / 上一页 |
| `Home` / `End` | 首页 / 末页 |
| `B` `C` `G` `F` | 翻页 / 连续 / 概览 / 演示 |
| `T` / `E` | 目录 / 编辑器 |
| `Ctrl+O` / `Ctrl+S` | 打开文件夹 / 保存 |
| `?` / `Esc` | 快捷键帮助 / 退出 |
