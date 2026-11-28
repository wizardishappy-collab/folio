import { useCallback, useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, open as openDialog } from "@tauri-apps/plugin-dialog";

import TitleBar from "./components/TitleBar";
import Sidebar from "./components/Sidebar";
import Stage from "./components/Stage";
import ContinuousView from "./components/ContinuousView";
import GridView from "./components/GridView";
import EditorPanel from "./components/EditorPanel";
import StatusBar from "./components/StatusBar";
import EmptyState from "./components/EmptyState";
import Prompt from "./components/Prompt";
import { DropHint, HelpOverlay, PresentBar, Toast } from "./components/Overlays";
import * as api from "./lib/ipc";
import type {
  Deck,
  Manifest,
  Mode,
  PageEntry,
  RecentItem,
  ScrollPos,
} from "./lib/types";

const RECENTS_KEY = "folio.recents";
const THEME_KEY = "folio.theme";

type Tone = "ok" | "warn" | "bad";

type ResizeDir =
  | "North"
  | "NorthEast"
  | "East"
  | "SouthEast"
  | "South"
  | "SouthWest"
  | "West"
  | "NorthWest";

type PromptReq = {
  title: string;
  label: string;
  placeholder?: string;
  initial?: string;
  okLabel?: string;
  onOk: (value: string) => void;
};

function loadRecents(): RecentItem[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as RecentItem[]) : [];
  } catch {
    return [];
  }
}

function ResizeHandles() {
  const dirs: [string, ResizeDir][] = [
    ["n", "North"],
    ["ne", "NorthEast"],
    ["e", "East"],
    ["se", "SouthEast"],
    ["s", "South"],
    ["sw", "SouthWest"],
    ["w", "West"],
    ["nw", "NorthWest"],
  ];
  return (
    <>
      {dirs.map(([cls, direction]) => (
        <div
          key={cls}
          className={`rz rz-${cls}`}
          onMouseDown={(e) => {
            e.preventDefault();
            void getCurrentWindow()
              .startResizeDragging(direction)
              .catch(() => undefined);
          }}
        />
      ))}
    </>
  );
}

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" ? "light" : "dark";
  });
  const [deck, setDeck] = useState<Deck | null>(null);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("flip");
  const [sidebar, setSidebar] = useState(true);
  const [editor, setEditor] = useState(false);
  const [help, setHelp] = useState(false);
  const [base, setBase] = useState("");
  const [recents, setRecents] = useState<RecentItem[]>(loadRecents);
  const [example, setExample] = useState<string | null>(null);
  const [revs, setRevs] = useState<Record<string, number>>({});
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: Tone } | null>(null);
  const [dropHint, setDropHint] = useState<string | null>(null);
  const [barHidden, setBarHidden] = useState(false);
  const [promptReq, setPromptReq] = useState<PromptReq | null>(null);

  const scrollMem = useRef(new Map<string, ScrollPos>());
  const deckRef = useRef<Deck | null>(null);
  const indexRef = useRef(0);
  const baseRef = useRef("");
  const modeRef = useRef<Mode>("flip");
  const editorSave = useRef<(() => Promise<void>) | null>(null);
  const toastTimer = useRef<number | null>(null);
  const prevMode = useRef<Mode>("flip");

  deckRef.current = deck;
  indexRef.current = index;
  baseRef.current = base;
  modeRef.current = mode;

  /* ---------- theme ---------- */
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  /* ---------- toast ---------- */
  const showToast = useCallback((text: string, tone: Tone = "ok") => {
    setToast({ text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  /* ---------- boot ---------- */
  useEffect(() => {
    void (async () => {
      try {
        const info = await api.serverInfo();
        setBase(info.base);
        baseRef.current = info.base;
      } catch (e) {
        showToast(`本地服务启动失败：${String(e)}`, "bad");
      }
      try {
        setExample(await api.findExampleDeck());
      } catch {
        setExample(null);
      }
    })();
  }, [showToast]);

  const pushRecent = useCallback((path: string, title: string) => {
    setRecents((old) => {
      const next = [
        { path, title, openedAt: Date.now() },
        ...old.filter((r) => r.path !== path),
      ].slice(0, 8);
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  /* ---------- deck lifecycle ---------- */
  const openDeck = useCallback(
    async (path: string) => {
      try {
        if (!baseRef.current) {
          const info = await api.serverInfo();
          setBase(info.base);
          baseRef.current = info.base;
        }
        const d = await api.openDeck(path);
        scrollMem.current.clear();
        setDeck(d);
        deckRef.current = d;
        setIndex(0);
        indexRef.current = 0;
        setRevs({});
        setDirty(false);
        setSavedAt(null);
        pushRecent(d.root, d.manifest.title);
        if (modeRef.current === "present") setMode("flip");
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [pushRecent, showToast],
  );

  const pickFolder = useCallback(async () => {
    try {
      const dir = await openDialog({
        directory: true,
        multiple: false,
        title: "选择演示文稿文件夹",
      });
      if (typeof dir === "string" && dir) await openDeck(dir);
    } catch (e) {
      showToast(String(e), "bad");
    }
  }, [openDeck, showToast]);

  const bumpRev = useCallback((file: string) => {
    setRevs((r) => ({ ...r, [file]: (r[file] ?? 0) + 1 }));
  }, []);

  /* ---------- navigation ---------- */
  const goto = useCallback((i: number, dir = 0) => {
    const d = deckRef.current;
    if (!d) return;
    const n = d.manifest.pages.length;
    if (n === 0) return;
    const next = Math.max(0, Math.min(n - 1, i));
    setIndex((prev) => (prev === next ? prev : next));
    void dir;
  }, []);

  const step = useCallback(
    (dir: number) => {
      const i = indexRef.current;
      const m = modeRef.current;
      if (m === "continuous") {
        const el = document.querySelector(".cview");
        if (el) {
          el.scrollBy({ top: dir * el.clientHeight * 0.88, behavior: "smooth" });
          return;
        }
      }
      if (m === "grid") {
        const el = document.querySelector(".gridview");
        el?.scrollBy({ top: dir * (el.clientHeight * 0.8), behavior: "smooth" });
        return;
      }
      goto(i + dir, dir);
    },
    [goto],
  );

  const jump = useCallback((where: "first" | "last") => {
    const d = deckRef.current;
    if (!d) return;
    if (where === "first") goto(0);
    else goto(d.manifest.pages.length - 1);
  }, [goto]);

  /* ---------- manifest mutations ---------- */
  const mutate = useCallback(
    async (fn: (m: Manifest) => Manifest) => {
      const d = deckRef.current;
      if (!d) return;
      const m = fn(structuredClone(d.manifest));
      try {
        await api.saveManifest(m);
        const next = { ...d, manifest: m };
        setDeck(next);
        deckRef.current = next;
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [showToast],
  );

  const reorder = useCallback(
    (from: number, to: number) => {
      void mutate((m) => {
        const pages = [...m.pages];
        const [moved] = pages.splice(from, 1);
        pages.splice(Math.max(0, Math.min(pages.length, to)), 0, moved);
        return { ...m, pages };
      });
    },
    [mutate],
  );

  const renameDeck = useCallback(
    (title: string) => {
      void mutate((m) => ({ ...m, title }));
      showToast("已重命名");
    },
    [mutate, showToast],
  );

  const requestRename = useCallback(() => {
    const d = deckRef.current;
    if (!d) return;
    setPromptReq({
      title: "重命名演示文稿",
      label: "标题",
      initial: d.manifest.title,
      onOk: renameDeck,
    });
  }, [renameDeck]);

  const renamePage = useCallback(
    async (file: string, title: string) => {
      await mutate((m) => ({
        ...m,
        pages: m.pages.map((p) => (p.file === file ? { ...p, title } : p)),
      }));
      showToast("标题已更新");
    },
    [mutate, showToast],
  );

  const createPage = useCallback(
    (after: number) => {
      const d = deckRef.current;
      if (!d) return;
      const template = d.manifest.pages.length === 0 ? "title" : "blank";
      setPromptReq({
        title: "新建页面",
        label: "页面标题",
        placeholder: "例如：市场概览",
        onOk: async (name) => {
          const now = deckRef.current;
          if (!now) return;
          try {
            const [m, file] = await api.createPage(name, template, after);
            const next = { ...now, manifest: m };
            setDeck(next);
            deckRef.current = next;
            const idx = after >= 0 ? after + 1 : m.pages.length - 1;
            goto(Math.max(0, Math.min(idx, m.pages.length - 1)));
            showToast(`已创建 ${file}`);
          } catch (e) {
            showToast(String(e), "bad");
          }
        },
      });
    },
    [goto, showToast],
  );

  const removePage = useCallback(
    async (page: PageEntry) => {
      const d = deckRef.current;
      if (!d) return;
      try {
        const ok = await ask(
          `删除“${page.title}”？\n对应的 HTML 文件会一并从磁盘删除。`,
          { title: "删除页面", okLabel: "删除", cancelLabel: "取消" },
        );
        if (!ok) return;
        const m = await api.deletePage(page.file);
        const next = { ...d, manifest: m };
        setDeck(next);
        deckRef.current = next;
        setIndex((i) => Math.max(0, Math.min(i, m.pages.length - 1)));
        showToast("已删除", "warn");
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [showToast],
  );

  const pagePath = useCallback((page: PageEntry) => {
    const d = deckRef.current;
    return d ? `${d.root}/${page.file}` : page.file;
  }, []);

  /* ---------- editor ---------- */
  const current = deck?.manifest.pages[index] ?? null;

  const savePage = useCallback(
    async (content: string) => {
      const d = deckRef.current;
      const page = d?.manifest.pages[indexRef.current];
      if (!d || !page) return;
      try {
        await api.writePage(page.file, content);
        bumpRev(page.file);
        setSavedAt(Date.now());
        setDirty(false);
      } catch (e) {
        showToast(String(e), "bad");
        throw e;
      }
    },
    [bumpRev, showToast],
  );

  /* ---------- external links ---------- */
  const openLink = useCallback(
    (href: string) => {
      if (href) void api.openUrl(href).catch(() => undefined);
    },
    [],
  );

  /* ---------- file watcher ---------- */
  useEffect(() => {
    const un = listen<{ files: string[] }>("deck-changed", (ev) => {
      const d = deckRef.current;
      if (!d) return;
      const files = ev.payload.files.map((f) =>
        f.replace(/\\/g, "/").toLowerCase(),
      );
      const rootL = d.root.replace(/\\/g, "/").toLowerCase();

      const touched: string[] = [];
      for (const p of d.manifest.pages) {
        const abs = `${rootL}/${p.file.replace(/\\/g, "/").toLowerCase()}`;
        if (files.includes(abs)) touched.push(p.file);
      }
      if (touched.length) {
        setRevs((r) => {
          const n = { ...r };
          for (const f of touched) n[f] = (n[f] ?? 0) + 1;
          return n;
        });
      }

      const manifestTouched = files.some((f) => f.endsWith("/deck.json"));
      if (manifestTouched) {
        void api
          .reloadDeck()
          .then((fresh) => {
            const now = deckRef.current;
            if (now && now.root === fresh.root) {
              setDeck({ ...now, manifest: fresh.manifest });
              deckRef.current = { ...now, manifest: fresh.manifest };
            }
          })
          .catch(() => undefined);
      }
    });
    return () => {
      void un.then((f) => f());
    };
  }, []);

  /* ---------- drag & drop (OS files) ---------- */
  const handleDropped = useCallback(
    async (path: string) => {
      const isHtml = /\.(html?|xhtml)$/i.test(path);
      const d = deckRef.current;
      if (isHtml && d) {
        const page = d.manifest.pages[indexRef.current];
        if (!page) return;
        try {
          const ok = await ask(
            `用这个文件替换“${page.title}”？`,
            { title: "替换页面", okLabel: "替换", cancelLabel: "取消" },
          );
          if (!ok) return;
          await api.replacePage(path, page.file);
          bumpRev(page.file);
          showToast("已替换当前页");
        } catch (e) {
          showToast(String(e), "bad");
        }
        return;
      }
      await openDeck(path);
    },
    [bumpRev, openDeck, showToast],
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void getCurrentWebview()
      .onDragDropEvent((e) => {
        const type = e.payload.type;
        if (type === "enter" || type === "over") {
          const paths = "paths" in e.payload ? e.payload.paths : [];
          setDropHint(
            paths.length === 1 && /\.(html?|xhtml)$/i.test(paths[0]) && deckRef.current
              ? "松开以替换当前页"
              : "松开以打开演示文稿文件夹",
          );
        } else if (type === "drop") {
          setDropHint(null);
          const paths = e.payload.paths;
          if (paths.length === 1) void handleDropped(paths[0]);
        } else {
          setDropHint(null);
        }
      })
      .then((f) => {
        if (disposed) f();
        else unlisten = f;
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [handleDropped]);

  /* ---------- presentation ---------- */
  const togglePresent = useCallback(async () => {
    const entering = modeRef.current !== "present";
    if (entering) {
      prevMode.current =
        modeRef.current === "present" ? "flip" : modeRef.current;
      setMode("present");
      try {
        await getCurrentWindow().setFullscreen(true);
      } catch {
        /* unsupported */
      }
    } else {
      setMode(prevMode.current === "present" ? "flip" : prevMode.current);
      try {
        await getCurrentWindow().setFullscreen(false);
      } catch {
        /* unsupported */
      }
    }
  }, []);

  useEffect(() => {
    if (mode !== "present") {
      setBarHidden(false);
      return;
    }
    let timer: number | null = null;
    const bump = () => {
      setBarHidden(false);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setBarHidden(true), 1900);
    };
    bump();
    window.addEventListener("mousemove", bump);
    window.addEventListener("click", bump);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("mousemove", bump);
      window.removeEventListener("click", bump);
    };
  }, [mode]);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable ||
          !!t.closest?.(".cm-editor"));
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key;

      if (mod && key.toLowerCase() === "s") {
        e.preventDefault();
        void editorSave.current?.();
        return;
      }
      if (mod && key.toLowerCase() === "o") {
        e.preventDefault();
        void pickFolder();
        return;
      }
      if (typing) return;

      if (key === "?" || (key === "/" && e.shiftKey)) {
        e.preventDefault();
        setHelp((v) => !v);
        return;
      }
      if (key === "Escape") {
        if (help) setHelp(false);
        else if (modeRef.current === "present") void togglePresent();
        else if (editor) setEditor(false);
        return;
      }
      if (help) return;

      switch (key) {
        case "ArrowRight":
        case "PageDown":
          e.preventDefault();
          step(1);
          break;
        case "ArrowLeft":
        case "PageUp":
        case "Backspace":
          e.preventDefault();
          step(-1);
          break;
        case " ":
          e.preventDefault();
          step(e.shiftKey ? -1 : 1);
          break;
        case "ArrowDown":
          if (modeRef.current === "continuous") {
            e.preventDefault();
            document.querySelector(".cview")?.scrollBy({ top: 140 });
          }
          break;
        case "ArrowUp":
          if (modeRef.current === "continuous") {
            e.preventDefault();
            document.querySelector(".cview")?.scrollBy({ top: -140 });
          }
          break;
        case "Home":
          e.preventDefault();
          jump("first");
          break;
        case "End":
          e.preventDefault();
          jump("last");
          break;
        default:
          break;
      }

      if (mod || e.altKey) return;
      switch (key) {
        case "b":
        case "B":
          if (modeRef.current !== "present") setMode("flip");
          break;
        case "c":
        case "C":
          if (modeRef.current !== "present") setMode("continuous");
          break;
        case "g":
        case "G":
          if (modeRef.current !== "present") setMode("grid");
          break;
        case "f":
        case "F":
          void togglePresent();
          break;
        case "t":
        case "T":
          setSidebar((v) => !v);
          break;
        case "e":
        case "E":
          setEditor((v) => !v);
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, help, jump, pickFolder, step, togglePresent]);

  /* ---------- render ---------- */
  const present = mode === "present";
  const pages = deck?.manifest.pages ?? [];

  let view = <EmptyState
    recents={recents}
    example={example}
    onOpenFolder={() => void pickFolder()}
    onOpenPath={(p) => void openDeck(p)}
  />;

  if (deck && base) {
    if (mode === "grid") {
      view = (
        <GridView
          deck={deck}
          index={index}
          base={base}
          revs={revs}
          onOpen={(i) => {
            goto(i);
            setMode("flip");
          }}
        />
      );
    } else if (mode === "continuous") {
      view = (
        <ContinuousView
          deck={deck}
          index={index}
          base={base}
          revs={revs}
          scrollMem={scrollMem}
          onIndex={setIndex}
          onLink={openLink}
        />
      );
    } else {
      view = (
        <Stage
          deck={deck}
          index={index}
          base={base}
          revs={revs}
          scrollMem={scrollMem}
          present={present}
          onGoto={goto}
          onLink={openLink}
        />
      );
    }
  }

  return (
    <div className={`app${present ? " is-present" : ""}`}>
      {!present && <ResizeHandles />}

      {!present && (
        <TitleBar
          deck={deck}
          index={index}
          mode={mode}
          sidebar={sidebar}
          editor={editor}
          theme={theme}
          onMode={(m) => setMode(m)}
          onToggleSidebar={() => setSidebar((v) => !v)}
          onToggleEditor={() => setEditor((v) => !v)}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          onTogglePresent={() => void togglePresent()}
          onHelp={() => setHelp(true)}
          onRequestRename={requestRename}
        />
      )}

      <div className="mid">
        {!present && sidebar && deck && (
          <Sidebar
            deck={deck}
            index={index}
            onSelect={(i) => goto(i)}
            onRename={renamePage}
            onReorder={reorder}
            onCreate={createPage}
            onDelete={(p) => void removePage(p)}
            onReveal={(p) => void api.revealItem(pagePath(p)).catch(() => undefined)}
            onExternal={(p) => void api.openPath(pagePath(p)).catch(() => undefined)}
          />
        )}
        <main className="main">{view}</main>

        {!present && editor && deck && (
          <EditorPanel
            file={current?.file ?? null}
            rev={current ? (revs[current.file] ?? 0) : 0}
            theme={theme}
            onSave={savePage}
            onClose={() => setEditor(false)}
            onDirty={setDirty}
            registerSave={(fn: () => Promise<void>) => {
              editorSave.current = fn;
            }}
          />
        )}
      </div>

      {!present && (
        <StatusBar
          deck={deck}
          index={index}
          dirty={dirty}
          savedAt={savedAt}
          watching={!!deck}
          onGoto={(i) => goto(i)}
        />
      )}

      {present && (
        <PresentBar
          index={index}
          total={pages.length}
          hidden={barHidden}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onExit={() => void togglePresent()}
        />
      )}

      {help && <HelpOverlay onClose={() => setHelp(false)} />}
      {toast && <Toast text={toast.text} tone={toast.tone} />}
      {promptReq && (
        <Prompt
          title={promptReq.title}
          label={promptReq.label}
          placeholder={promptReq.placeholder}
          initial={promptReq.initial}
          okLabel={promptReq.okLabel ?? "确定"}
          onSubmit={(v) => {
            const fn = promptReq.onOk;
            setPromptReq(null);
            void fn(v);
          }}
          onCancel={() => setPromptReq(null)}
        />
      )}

      {dropHint && <DropHint label={dropHint} sub="文件夹 = 打开 · HTML = 替换当前页" />}
    </div>
  );
}
