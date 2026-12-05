import type { Dict } from "./zh";

export const en: Dict = {
  // common
  ok: "OK",
  cancel: "Cancel",
  close: "Close",
  save: "Save",
  more: "More",
  unnamedDeck: "Untitled deck",
  unnamedPage: "Untitled page",

  // title bar
  modeFlip: "Flip",
  modeContinuous: "Scroll",
  modeGrid: "Grid",
  sidebarTip: "Sidebar (B)",
  editorTip: "Editor (E)",
  themeLight: "Light",
  themeDark: "Dark",
  presentTip: "Present (F)",
  helpTip: "Help (?)",
  minimize: "Minimize",
  maximize: "Maximize",
  restore: "Restore",
  closeWin: "Close window",
  renameHint: "Double-click to rename",
  projectSwitch: "Switch deck",
  openFolder: "Open folder…",
  revealInExplorer: "Reveal in Explorer",
  recentProjects: "Recent",
  noRecents: "No recent decks",
  pageNumbers: "Page numbers",
  exportPdf: "Export PDF",
  exportZip: "Export ZIP",
  language: "Language",
  speakerNotes: "Speaker notes",
  settingsMenu: "Settings",

  // sidebar
  toc: "Contents",
  newPageAfter: "New page after this",
  emptyDeck: "Empty deck",
  emptyDeckHint: "Drop HTML files or a folder to start",
  pagesCount: "{n} pages",
  ungrouped: "Ungrouped",
  editTitle: "Rename",
  newAfterHere: "New page after",
  reveal: "Reveal file",
  openExternal: "Open in browser",
  deletePage: "Delete page",
  notesLabel: "Has notes",

  // status bar
  noDeck: "No deck open",
  liveSync: "Connected · local server running",
  unsaved: "Unsaved",
  savedAt: "Saved · {t}",
  pageNo: "{a} / {b}",
  pageN: "Page {n}",
  watchTip: "Watching files…",

  // empty state
  emptyTitle: "Drop a presentation folder here",
  emptyDesc:
    "Each HTML file in the folder becomes a slide; deck.json is optional and stores structure and order.",
  openFolderBtn: "Open folder",
  newDeck: "New deck",
  viewExample: "View example",
  recentLabel: "Recent",

  // dialogs
  renameDeckTitle: "Rename deck",
  renameLabel: "Title",
  newPageTitle: "New page",
  newPageLabel: "Page title",
  newPagePh: "e.g. Market overview",
  pickFolderTitle: "Choose a presentation folder",
  newDeckTitle: "Choose a folder for the new deck",
  deleteTitle: "Delete page",
  deleteMsg: "Delete “{t}”? The file moves to the recycle bin.",
  deleteOk: "Delete",
  importedToast: "Imported {n} pages",
  importedNone: "No new pages",
  renamedToast: "Renamed",
  titleUpdated: "Title updated",
  deletedToast: "Deleted",
  createdToast: "Created {f}",
  replacedToast: "Replaced current page",
  serverFail: "Local server failed: {e}",
  dropNeedFolder: "Drop a folder that contains HTML files",
  exportFail: "Export failed: {e}",
  zipExported: "ZIP exported",

  // drop hints
  dropOpen: "Release to open the deck folder",
  dropImport: "Release to import into the current deck",
  dropInto: "Release to import here",
  dropSub: "Folder/multiple = import · single HTML = append or replace",

  // subsections
  newSubsection: "New subsection",
  newSectionPh: "e.g. Background",
  sectionCreated: "Subsection created",

  // single-html choice
  dropSingleTitle: "Import page",
  dropSingleMsg: "“{t}” is a single HTML page. What should happen?",
  optAppend: "Append to end",
  optReplace: "Replace current page",
  optCancel: "Cancel",
  dropDeckTitle: "Open or import",
  dropDeckMsg:
    "This folder contains deck.json. Open it as a new deck or import into the current one?",
  optOpenNew: "Open as new deck",
  optImportInto: "Import into current deck",

  // help
  helpTitle: "Shortcuts",
  helpNav: "Navigation",
  helpView: "View",
  helpEdit: "Editing",
  helpTools: "Tools",
  navNext: "Next page",
  navPrev: "Previous page",
  navFirstLast: "First / last page",
  navScroll: "Scroll inside page / flip",
  viewFlip: "Flip mode",
  viewCont: "Scroll mode",
  viewGrid: "Grid view",
  viewPresent: "Present mode",
  viewSidebar: "Toggle sidebar",
  viewEditor: "Toggle editor",
  editSave: "Save file",
  editOpen: "Open folder",
  editDbl: "Double-click title to rename",
  editDrop: "Drop HTML to replace current page",
  keyNumbers: "Toggle page numbers (N)",
  keyPalette: "Command palette (Ctrl+K)",
  keyNotes: "Speaker notes (Shift+N)",
  keyLaser: "Laser pointer (L)",
  keyZoom: "Zoom region (Z)",
  keyImport: "Drop files/folders to import",
  keyPdf: "Export PDF from the menu",
  otherHelp: "This help (?)",
  otherEsc: "Exit presentation / close overlay (Esc)",

  // present bar
  prevPage: "Previous page",
  nextPage: "Next page",
  exitPresent: "Exit presentation",
  notesBtn: "Notes",
  laserBtn: "Laser",
  zoomBtn: "Zoom",

  // editor
  editorTitle: "Source",
  closeEditor: "Close editor",
  unsavedDot: "Unsaved",
  staleMsg: "File on disk changed — it may have been edited elsewhere",
  loadDisk: "Reload",
  notesPlaceholder: "Write talking points…",
  notesHint: "Press Shift+N during presentation",

  // grid
  gridSub: "{n} pages · click to flip",
  gridEmpty1: "No pages yet",
  gridEmpty2: "Create one in the sidebar, or drop HTML files",

  // palette
  palettePlaceholder: "Search pages or type a command…",
  paletteNoResults: "No matches",
  groupPages: "Pages",
  groupCommands: "Commands",

  // agent
  agent: "Agent",
  agentTip: "Agent (A)",
  agentPlaceholder: "Message the agent, or type / for commands…",
  agentEmpty1: "Let the agent edit this deck directly",
  agentEmpty2: "Start with a quick action above, or type /help",
  agentThinking: "Running",
  agentStop: "Stop",
  agentSettings: "Agent settings",
  agentNewChat: "New session",
  agentClear: "Clear chat",
  agentMode: "Integration",
  agentModeOc: "opencode (local CLI)",
  agentModeApi: "Direct API (OpenAI compatible)",
  agentOcUrl: "opencode server URL",
  agentOcUrlPh: "Empty = auto-start the local opencode CLI (no key needed)",
  agentOcPassword: "Server password (optional)",
  agentOcPasswordPh: "password printed by a v2 server on startup",
  agentOcPasswordHint:
    "Usually leave empty: servers started by Folio authenticate automatically.",
  agentApiBase: "API base URL",
  agentApiBasePh: "https://api.openai.com/v1",
  agentApiKey: "API key",
  agentModel: "Model",
  agentModelPh: "e.g. gpt-4o, deepseek-chat",
  agentMcp: "MCP endpoint",
  agentMcpHint: "External MCP clients can connect here to read/write this folder",
  agentCopy: "Copy",
  agentCopied: "Copied",
  agentSaved: "Settings saved",
  agentCmdHelp: "Commands: /help /clear /new /anim /translate /toc /polish",
  agentUnknownCmd: "Unknown command: {c}",
  agentCleared: "Chat cleared",
  agentNoDeck: "Open a deck first",
  agentSend: "Send",
  agentErr: "Error",
  qAnim: "Animate page",
  qTranslate: "Translate page",
  qToc: "Improve TOC",
  qPolish: "Polish copy",
  qAnimPrompt:
    "Design polished entrance animations and interactions for the current page ({title}). Edit the page HTML directly with CSS @keyframes or the Web Animations API; keep it self-contained.",
  qTranslatePrompt:
    "Translate the copy on the current page into {target}, keeping the layout structure and tags intact.",
  qTocPrompt:
    "Review and improve the deck's table of contents: sensible grouping, concise titles, clear hierarchy. Adjust deck.json sections/pages as needed.",
  qPolishPrompt:
    "Polish the copy on the current page to be more professional, concise and persuasive, without changing layout or styles.",
  selPolish: "Polish",
  selRewrite: "Rewrite",
  selTranslate: "Translate",
  selPolishPrompt:
    "Polish the following selected text to be more professional, concise and natural, in the same language. Output only the replacement text, no commentary or fences:\n\n",
  selRewritePrompt:
    "Rewrite the following selected text with the same meaning but clearer, stronger wording. Output only the replacement text, no commentary or fences:\n\n",
  selTranslatePrompt:
    "Translate the following selected text into {target}. Output only the replacement text, no commentary or fences:\n\n",

  // notes drawer
  notesTitle: "Speaker notes",
  notesEmpty: "No notes on this page",

  // language
  langZh: "中文",
  langEn: "English",

  // updates
  checkUpdates: "Check for updates",
  updateNone: "You're on the latest version.",
  updateFound: "Folio {v} is available — downloading…",
  updateDownloading: "Downloading the update…",
  updateFail: "Update failed: {e}",
};
