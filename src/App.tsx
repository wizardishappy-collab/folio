import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";

import TitleBar, { type RecentDeck } from "./components/TitleBar";
import Sidebar from "./components/Sidebar";
import Stage from "./components/Stage";
import ContinuousView from "./components/ContinuousView";
import GridView from "./components/GridView";
import EditorPanel from "./components/EditorPanel";
import AgentPanel from "./components/AgentPanel";
import AgentSettingsDialog from "./components/AgentSettingsDialog";
import StatusBar from "./components/StatusBar";
import EmptyState from "./components/EmptyState";
import Prompt, { Choice, type ChoiceReq, type PromptReq } from "./components/Prompt";
import CommandPalette, { type PaletteAction } from "./components/CommandPalette";
import {
  DropHint,
  HelpOverlay,
  LaserOverlay,
  NotesDrawer,
  PresentBar,
  Toast,
  ZoomOverlay,
} from "./components/Overlays";
import * as api from "./lib/ipc";
import { useI18n } from "./i18n";
import type { AgentHost } from "./lib/agent";
import { transformText } from "./lib/agent";
import {
  loadAgentSettings,
  saveAgentSettings,
  type AgentSettings,
} from "./lib/agentSettings";
import type {
  Deck,
  InsertTarget,
  Manifest,
  Mode,
  PageEntry,
  RecentItem,
  ScrollPos,
} from "./lib/types";
import { deckTitle } from "./lib/types";

const RECENTS_KEY = "folio.recents";
const THEME_KEY = "folio.theme";
const PAGE_NUMBERS_KEY = "folio.pageNumbers";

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

function clearZoomStyle() {
  document
    .querySelectorAll<HTMLElement>(".stage__pages, .stage")
    .forEach((el) => {
      el.style.transform = "";
      el.style.transition = "";
    });
}

export default function App() {
  const { t, lang } = useI18n();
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
  const [dropOverSidebar, setDropOverSidebar] = useState(false);
  const [version, setVersion] = useState("");
  const [barHidden, setBarHidden] = useState(false);
  const [promptReq, setPromptReq] = useState<PromptReq | null>(null);
  const [choiceReq, setChoiceReq] = useState<ChoiceReq | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pageNumbers, setPageNumbers] = useState<boolean>(() => {
    const v = localStorage.getItem(PAGE_NUMBERS_KEY);
    return v === null ? true : v === "1";
  });
  const [notesOpen, setNotesOpen] = useState(false);
  const [tool, setTool] = useState<null | "laser" | "zoom">(null);
  const [zoomed, setZoomed] = useState(false);
  const [insertTarget, setInsertTarget] = useState<InsertTarget | null>(null);
  const [agent, setAgent] = useState(false);
  const [agentSettings, setAgentSettings] = useState<AgentSettings>(
    loadAgentSettings,
  );
  const [agentSettingsOpen, setAgentSettingsOpen] = useState(false);
  const [agentTouched, setAgentTouched] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );

  const scrollMem = useRef(new Map<string, ScrollPos>());
  const deckRef = useRef<Deck | null>(null);
  const indexRef = useRef(0);
  const baseRef = useRef("");
  const agentRunningRef = useRef(false);
  const modeRef = useRef<Mode>("flip");
  const editorSave = useRef<(() => Promise<void>) | null>(null);
  const toastTimer = useRef<number | null>(null);
  const prevMode = useRef<Mode>("flip");
  const zoomedRef = useRef(false);

  deckRef.current = deck;
  indexRef.current = index;
  baseRef.current = base;
  modeRef.current = mode;
  zoomedRef.current = zoomed;

  /* ---------- theme ---------- */
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  /* ---------- app version ---------- */
  useEffect(() => {
    void getVersion()
      .then(setVersion)
      .catch(() => undefined);
  }, []);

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
        showToast(t("serverFail", { e: String(e) }), "bad");
      }
      try {
        setExample(await api.findExampleDeck(lang));
      } catch {
        setExample(null);
      }
    })();
  }, [showToast, t, lang]);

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
        setNotesOpen(false);
        setTool(null);
        setAgentTouched(new Set());
        pushRecent(d.root, deckTitle(d.manifest.title, lang));
        if (modeRef.current === "present") setMode("flip");
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [pushRecent, showToast, lang],
  );

  const pickFolder = useCallback(async () => {
    try {
      const dir = await openDialog({
        directory: true,
        multiple: false,
        title: t("pickFolderTitle"),
      });
      if (typeof dir === "string" && dir) await openDeck(dir);
    } catch (e) {
      showToast(String(e), "bad");
    }
  }, [openDeck, showToast, t]);

  const newDeck = useCallback(async () => {
    try {
      const dir = await openDialog({
        directory: true,
        multiple: false,
        title: t("newDeckTitle"),
      });
      if (typeof dir !== "string" || !dir) return;
      const created = await api.createDeck(dir);
      await openDeck(created);
    } catch (e) {
      showToast(String(e), "bad");
    }
  }, [openDeck, showToast, t]);

  const bumpRev = useCallback((file: string) => {
    setRevs((r) => ({ ...r, [file]: (r[file] ?? 0) + 1 }));
  }, []);

  /* ---------- agent host (engine → app bridge) ---------- */
  const agentHost = useMemo<AgentHost>(
    () => ({
      getDeck: () => deckRef.current,
      persist: async (m) => {
        const d = deckRef.current;
        if (!d) throw new Error("no deck");
        await api.saveManifest(m);
        const next = { ...d, manifest: m };
        setDeck(next);
        deckRef.current = next;
      },
      adopt: (m) => {
        const d = deckRef.current;
        if (!d) return;
        const next = { ...d, manifest: m };
        setDeck(next);
        deckRef.current = next;
      },
      markTouched: (file) => {
        setAgentTouched((s) => {
          const n = new Set(s);
          n.add(file);
          return n;
        });
        bumpRev(file);
      },
    }),
    [bumpRev],
  );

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

  const jump = useCallback(
    (where: "first" | "last") => {
      const d = deckRef.current;
      if (!d) return;
      if (where === "first") goto(0);
      else goto(d.manifest.pages.length - 1);
    },
    [goto],
  );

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

  /** Move a page and assign it to the target section (null = ungrouped). */
  const movePage = useCallback(
    (from: number, to: number, section: string | null) => {
      void mutate((m) => {
        const pages = [...m.pages];
        if (from < 0 || from >= pages.length) return m;
        const [moved] = pages.splice(from, 1);
        const idx = Math.max(0, Math.min(pages.length, to));
        pages.splice(idx, 0, {
          ...moved,
          section: section ?? undefined,
        });
        return { ...m, pages };
      });
    },
    [mutate],
  );

  /** Create a subsection under an existing section. */
  const createSubSection = useCallback(
    (parentId: string) => {
      setPromptReq({
        title: t("newSubsection"),
        label: t("renameLabel"),
        placeholder: t("newSectionPh"),
        initial: "",
        onOk: (name) => {
          setPromptReq(null);
          const title = name.trim();
          if (!title) return;
          void mutate((m) => {
            const id = `sec-${Date.now().toString(36)}-${Math.random()
              .toString(36)
              .slice(2, 7)}`;
            const idx = m.sections.findIndex((s) => s.id === parentId);
            const sections = [...m.sections];
            sections.splice(
              idx >= 0 ? idx + 1 : sections.length,
              0,
              { id, title, parent: parentId },
            );
            return { ...m, sections };
          });
          showToast(t("sectionCreated"));
        },
        onCancel: () => setPromptReq(null),
      });
    },
    [mutate, showToast, t],
  );

  const renameDeck = useCallback(
    (title: string) => {
      void mutate((m) => {
        // Keep a bilingual title bilingual: update the current language's
        // field; otherwise store a plain string in the current language.
        const next =
          m.title && typeof m.title === "object"
            ? lang === "en"
              ? { ...m.title, en: title }
              : { ...m.title, zh: title }
            : title;
        return { ...m, title: next };
      });
      showToast(t("renamedToast"));
    },
    [mutate, showToast, t, lang],
  );

  const requestRename = useCallback(() => {
    const d = deckRef.current;
    if (!d) return;
    setPromptReq({
      title: t("renameDeckTitle"),
      label: t("renameLabel"),
      initial: deckTitle(d.manifest.title, lang),
      onOk: (v) => {
        setPromptReq(null);
        renameDeck(v);
      },
      onCancel: () => setPromptReq(null),
    });
  }, [renameDeck, t, lang]);

  const renamePage = useCallback(
    async (file: string, title: string) => {
      await mutate((m) => ({
        ...m,
        pages: m.pages.map((p) => (p.file === file ? { ...p, title } : p)),
      }));
      showToast(t("titleUpdated"));
    },
    [mutate, showToast, t],
  );

  const createPage = useCallback(
    (after: number) => {
      const d = deckRef.current;
      if (!d) return;
      const template = d.manifest.pages.length === 0 ? "title" : "blank";
      setPromptReq({
        title: t("newPageTitle"),
        label: t("newPageLabel"),
        placeholder: t("newPagePh"),
        onOk: async (name) => {
          setPromptReq(null);
          const now = deckRef.current;
          if (!now) return;
          try {
            const [m, file] = await api.createPage(name, template, after);
            const next = { ...now, manifest: m };
            setDeck(next);
            deckRef.current = next;
            const idx = after >= 0 ? after + 1 : m.pages.length - 1;
            goto(Math.max(0, Math.min(idx, m.pages.length - 1)));
            showToast(t("createdToast", { f: file }));
          } catch (e) {
            showToast(String(e), "bad");
          }
        },
        onCancel: () => setPromptReq(null),
      });
    },
    [goto, showToast, t],
  );

  const removePage = useCallback(
    async (page: PageEntry) => {
      const d = deckRef.current;
      if (!d) return;
      try {
        const ok = await ask(t("deleteMsg", { t: page.title }), {
          title: t("deleteTitle"),
          okLabel: t("deleteOk"),
          cancelLabel: t("cancel"),
        });
        if (!ok) return;
        const m = await api.deletePage(page.file);
        const next = { ...d, manifest: m };
        setDeck(next);
        deckRef.current = next;
        setIndex((i) => Math.max(0, Math.min(i, m.pages.length - 1)));
        showToast(t("deletedToast"), "warn");
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [showToast, t],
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

  const saveNotes = useCallback(
    async (notes: string) => {
      const d = deckRef.current;
      const page = d?.manifest.pages[indexRef.current];
      if (!page) return;
      const value = notes.trim() ? notes : undefined;
      await mutate((m) => ({
        ...m,
        pages: m.pages.map((p) =>
          p.file === page.file ? { ...p, notes: value } : p,
        ),
      }));
    },
    [mutate],
  );

  /* ---------- editor selection AI ---------- */
  const aiTransform = useCallback(
    async (instruction: string, text: string): Promise<string> => {
      const d = deckRef.current;
      if (!d) throw new Error(t("agentNoDeck"));
      return transformText({
        settings: agentSettings,
        root: d.root,
        instruction,
        text,
        lang,
        signal: new AbortController().signal,
      });
    },
    [agentSettings, lang, t],
  );

  /* ---------- page numbers ---------- */
  const togglePageNumbers = useCallback(() => {
    const next = !pageNumbers;
    setPageNumbers(next);
    try {
      localStorage.setItem(PAGE_NUMBERS_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (deckRef.current) {
      void mutate((m) => ({
        ...m,
        settings: { ...(m.settings ?? {}), showPageNumbers: next },
      }));
    }
  }, [pageNumbers, mutate]);

  // deck-level setting wins when present
  useEffect(() => {
    const s = deck?.manifest.settings?.showPageNumbers;
    if (s != null) setPageNumbers(s);
  }, [deck?.manifest.settings?.showPageNumbers]);

  /* ---------- external links / pdf ---------- */
  const openLink = useCallback((href: string) => {
    if (href) void api.openUrl(href).catch(() => undefined);
  }, []);

  const exportPdf = useCallback(async () => {
    try {
      const url = await api.printViewUrl();
      await api.openUrl(url);
    } catch (e) {
      showToast(t("exportFail", { e: String(e) }), "bad");
    }
  }, [showToast, t]);

  /* ---------- updates ---------- */
  const checkUpdates = useCallback(
    async (silent = false) => {
      // never auto-install a release build over a dev build
      if (silent && import.meta.env.DEV) return;
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check();
        if (!update) {
          if (!silent) showToast(t("updateNone"), "ok");
          return;
        }
        showToast(t("updateFound", { v: update.version }), "ok");
        await update.downloadAndInstall();
        const { relaunch } = await import("@tauri-apps/plugin-process");
        await relaunch();
      } catch (e) {
        if (!silent) showToast(t("updateFail", { e: String(e) }), "bad");
      }
    },
    [showToast, t],
  );

  const updateChecked = useRef(false);
  useEffect(() => {
    if (updateChecked.current) return;
    updateChecked.current = true;
    const id = window.setTimeout(() => void checkUpdates(true), 5000);
    return () => window.clearTimeout(id);
  }, [checkUpdates]);

  const exportZip = useCallback(async () => {
    const d = deckRef.current;
    if (!d) return;
    const base =
      typeof d.manifest.title === "object"
        ? d.manifest.title.zh || d.manifest.title.en
        : d.manifest.title;
    const name = (base || "deck").replace(/[\\/:*?"<>|]/g, "").trim() || "deck";
    try {
      const dest = await saveDialog({
        defaultPath: `${name}.zip`,
        filters: [{ name: "ZIP", extensions: ["zip"] }],
      });
      if (!dest) return;
      await api.exportZip(dest);
      showToast(t("zipExported"));
      await api.revealItem(dest).catch(() => undefined);
    } catch (e) {
      showToast(String(e), "bad");
    }
  }, [showToast, t]);

  const revealDeck = useCallback(() => {
    const d = deckRef.current;
    if (d) void api.revealItem(d.root).catch(() => undefined);
  }, []);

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
        if (agentRunningRef.current) {
          setAgentTouched((s) => {
            const n = new Set(s);
            for (const f of touched) n.add(f);
            return n;
          });
        }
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

  /* ---------- import / drag & drop ---------- */
  const dropHintRef = useRef<string | null>(null);
  dropHintRef.current = dropHint;

  /** Mirror of insertTarget so async callbacks see the latest value. */
  const targetRef = useRef<InsertTarget | null>(null);
  const applyTarget = useCallback((next: InsertTarget | null) => {
    const prev = targetRef.current;
    if (prev === next) return;
    if (prev && next && prev.kind === next.kind) {
      if (
        prev.kind === "section" &&
        next.kind === "section" &&
        prev.key === next.key &&
        prev.sid === next.sid &&
        prev.pos === next.pos
      )
        return;
      if (
        prev.kind === "page" &&
        next.kind === "page" &&
        prev.i === next.i &&
        prev.below === next.below
      )
        return;
    }
    targetRef.current = next;
    setInsertTarget(next);
  }, []);
  const clearTarget = useCallback(() => {
    targetRef.current = null;
    setInsertTarget(null);
  }, []);

  const doImport = useCallback(
    async (paths: string[]) => {
      try {
        const [m, added] = await api.importPages(paths);
        const d = deckRef.current;
        if (d) {
          const next = { ...d, manifest: m };
          setDeck(next);
          deckRef.current = next;
        }
        showToast(
          added > 0 ? t("importedToast", { n: added }) : t("importedNone"),
          added > 0 ? "ok" : "warn",
        );
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [showToast, t],
  );

  const replaceCurrentWith = useCallback(
    async (path: string) => {
      const d = deckRef.current;
      const page = d?.manifest.pages[indexRef.current];
      if (!page) return;
      try {
        await api.replacePage(path, page.file);
        bumpRev(page.file);
        showToast(t("replacedToast"));
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [bumpRev, showToast, t],
  );

  /** Import files, then relocate the appended pages to a TOC drop target. */
  const importToTarget = useCallback(
    async (paths: string[], target: InsertTarget) => {
      try {
        const [m, added] = await api.importPages(paths);
        const base = deckRef.current;
        if (added <= 0 || !base) {
          if (added <= 0) showToast(t("importedNone"), "warn");
          return;
        }
        const start = m.pages.length - added;
        const rest = m.pages.slice(0, start);
        const moved = m.pages.slice(start).map((p) => ({
          ...p,
          section:
            target.kind === "section"
              ? (target.sid ?? undefined)
              : (rest[target.i]?.section ?? undefined),
        }));
        let pos =
          target.kind === "section"
            ? target.pos
            : target.below
              ? target.i + 1
              : target.i;
        pos = Math.max(0, Math.min(rest.length, pos));
        const pages = [...rest];
        pages.splice(pos, 0, ...moved);
        const m2 = { ...m, pages };
        await api.saveManifest(m2);
        const next = { ...base, manifest: m2 };
        setDeck(next);
        deckRef.current = next;
        showToast(t("importedToast", { n: added }));
      } catch (e) {
        showToast(String(e), "bad");
      }
    },
    [showToast, t],
  );

  const handleDropped = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      let infos: api.PathInfo[];
      try {
        infos = await api.inspectPaths(paths);
      } catch {
        infos = [];
      }
      if (infos.length === 0) return;
      const d = deckRef.current;

      // no deck open → first folder opens as deck
      if (!d) {
        const dir = infos.find((i) => i.isDir);
        if (dir) await openDeck(dir.path);
        else showToast(t("dropNeedFolder"), "warn");
        return;
      }

      // single html → append / replace choice
      if (infos.length === 1 && infos[0].isHtml) {
        const page = d.manifest.pages[indexRef.current];
        if (!page) {
          await doImport(paths);
          return;
        }
        setChoiceReq({
          title: t("dropSingleTitle"),
          message: t("dropSingleMsg", { t: page.title }),
          options: [
            { label: t("optAppend"), value: "append", primary: true },
            { label: t("optReplace"), value: "replace" },
          ],
          onPick: (v) => {
            setChoiceReq(null);
            if (v === "append") void doImport(paths);
            else void replaceCurrentWith(paths[0]);
          },
          onCancel: () => setChoiceReq(null),
        });
        return;
      }

      // folder with deck.json → open as new deck or import
      if (infos.length === 1 && infos[0].isDir && infos[0].hasDeck) {
        const dirPath = infos[0].path;
        setChoiceReq({
          title: t("dropDeckTitle"),
          message: t("dropDeckMsg"),
          options: [
            { label: t("optOpenNew"), value: "open", primary: true },
            { label: t("optImportInto"), value: "import" },
          ],
          onPick: (v) => {
            setChoiceReq(null);
            if (v === "open") void openDeck(dirPath);
            else void doImport(paths);
          },
          onCancel: () => setChoiceReq(null),
        });
        return;
      }

      await doImport(paths);
    },
    [openDeck, doImport, replaceCurrentWith, showToast, t],
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    /** Tauri reports physical pixels; convert to CSS pixels. */
    const toCss = (x: number, y: number) => ({
      x: x / (window.devicePixelRatio || 1),
      y: y / (window.devicePixelRatio || 1),
    });

    const pickTarget = (cx: number, cy: number): InsertTarget | null => {
      if (!deckRef.current) return null;
      const el = document.elementFromPoint(cx, cy) as HTMLElement | null;
      const hit = el?.closest<HTMLElement>("[data-drop-kind]");
      if (!hit) return null;
      if (hit.dataset.dropKind === "section") {
        return {
          kind: "section",
          key: hit.dataset.key ?? "",
          sid: hit.dataset.sid || null,
          pos: Number(hit.dataset.pos ?? 0),
        };
      }
      const i = Number(hit.dataset.i ?? -1);
      if (i < 0) return null;
      const r = hit.getBoundingClientRect();
      return { kind: "page", i, below: cy > r.top + r.height / 2 };
    };

    const overSidebarAt = (cx: number, cy: number): boolean => {
      const el = document.elementFromPoint(cx, cy) as HTMLElement | null;
      return !!el?.closest(".sidebar");
    };

    const baseHintRef = { current: null as string | null };

    void getCurrentWebview()
      .onDragDropEvent((e) => {
        const type = e.payload.type;
        const pos = "position" in e.payload ? e.payload.position : null;
        const css = pos ? toCss(pos.x, pos.y) : null;

        if (type === "enter" || type === "over") {
          const target = css ? pickTarget(css.x, css.y) : null;
          applyTarget(target);
          setDropOverSidebar(!!css && overSidebarAt(css.x, css.y));
          if (target) {
            setDropHint(t("dropInto"));
            return;
          }
          if (type === "enter") {
            const paths = "paths" in e.payload ? e.payload.paths : [];
            void api
              .inspectPaths(paths)
              .then((infos) => {
                const h =
                  infos.length === 1 && infos[0].isHtml && deckRef.current
                    ? t("dropSingleTitle")
                    : !deckRef.current
                      ? t("dropOpen")
                      : t("dropImport");
                baseHintRef.current = h;
                if (!targetRef.current) setDropHint(h);
              })
              .catch(() => {
                baseHintRef.current = t("dropImport");
                if (!targetRef.current) setDropHint(t("dropImport"));
              });
          } else if (baseHintRef.current) {
            setDropHint(baseHintRef.current);
          } else if (!dropHintRef.current) {
            setDropHint(t("dropImport"));
          }
        } else if (type === "drop") {
          setDropHint(null);
          setDropOverSidebar(false);
          const prevTarget = targetRef.current;
          clearTarget();
          baseHintRef.current = null;
          const target =
            (css ? pickTarget(css.x, css.y) : null) ?? prevTarget;
          if (target && deckRef.current)
            void importToTarget(e.payload.paths, target);
          else void handleDropped(e.payload.paths);
        } else {
          setDropHint(null);
          setDropOverSidebar(false);
          clearTarget();
          baseHintRef.current = null;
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
  }, [handleDropped, importToTarget, applyTarget, clearTarget, t]);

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
      setNotesOpen(false);
      setTool(null);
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

  /* ---------- laser / zoom ---------- */
  const toggleTool = useCallback((which: "laser" | "zoom") => {
    if (modeRef.current !== "present") return;
    setTool((prev) => (prev === which ? null : which));
  }, []);

  const applyZoom = useCallback(
    (r: { x: number; y: number; w: number; h: number }) => {
      const el =
        document.querySelector<HTMLElement>(".stage__pages") ??
        document.querySelector<HTMLElement>(".stage");
      if (!el) return;
      const b = el.getBoundingClientRect();
      const s = Math.min(6, Math.max(1.5, b.width / Math.max(r.w, 40)));
      el.style.transformOrigin = "0 0";
      el.style.transition = "transform 160ms ease";
      el.style.transform = `translate(${-((r.x - b.left) * s)}px, ${-(
        (r.y - b.top) *
        s
      )}px) scale(${s})`;
      setZoomed(true);
    },
    [],
  );

  const clearZoom = useCallback(() => {
    clearZoomStyle();
    setZoomed(false);
  }, []);

  // zoom resets when flipping pages or leaving presentation
  useEffect(() => {
    if (zoomedRef.current) clearZoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);
  useEffect(() => {
    if (mode !== "present" && zoomedRef.current) clearZoom();
  }, [mode, clearZoom]);

  /* ---------- escape chain (keyboard + iframe bridge) ---------- */
  const handleEscape = useCallback(() => {
    if (promptReq) {
      setPromptReq(null);
      return;
    }
    if (choiceReq) {
      setChoiceReq(null);
      return;
    }
    if (paletteOpen) {
      setPaletteOpen(false);
      return;
    }
    if (help) {
      setHelp(false);
      return;
    }
    if (tool) {
      setTool(null);
      if (tool === "zoom") clearZoom();
      return;
    }
    if (zoomed) {
      clearZoom();
      return;
    }
    if (notesOpen) {
      setNotesOpen(false);
      return;
    }
    if (modeRef.current === "present") {
      void togglePresent();
      return;
    }
    if (agent) {
      setAgent(false);
      return;
    }
    if (editor) setEditor(false);
  }, [
    promptReq,
    choiceReq,
    paletteOpen,
    help,
    tool,
    zoomed,
    notesOpen,
    agent,
    editor,
    clearZoom,
    togglePresent,
  ]);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing =
        !!el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable ||
          !!el.closest?.(".cm-editor"));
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
      if (mod && key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (typing) return;
      if (promptReq || choiceReq) return;

      if (key === "?" || (key === "/" && e.shiftKey)) {
        e.preventDefault();
        setHelp((v) => !v);
        return;
      }
      if (key === "Escape") {
        handleEscape();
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
        case "a":
        case "A":
          if (modeRef.current !== "present") setAgent((v) => !v);
          break;
        case "n":
          e.preventDefault();
          togglePageNumbers();
          break;
        case "N":
          if (modeRef.current === "present") setNotesOpen((v) => !v);
          break;
        case "l":
        case "L":
          toggleTool("laser");
          break;
        case "z":
        case "Z":
          toggleTool("zoom");
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    editor,
    help,
    jump,
    pickFolder,
    step,
    togglePresent,
    togglePageNumbers,
    toggleTool,
    promptReq,
    choiceReq,
    handleEscape,
  ]);

  /* ---------- command palette ---------- */
  const paletteActions = useMemo<PaletteAction[]>(
    () => [
      {
        id: "present",
        label: t("presentTip"),
        group: "commands",
        run: () => void togglePresent(),
      },
      {
        id: "sidebar",
        label: t("sidebarTip"),
        group: "commands",
        run: () => setSidebar((v) => !v),
      },
      {
        id: "editor",
        label: t("editorTip"),
        group: "commands",
        run: () => setEditor((v) => !v),
      },
      {
        id: "agent",
        label: t("agentTip"),
        group: "commands",
        run: () => setAgent((v) => !v),
      },
      {
        id: "flip",
        label: t("viewFlip"),
        group: "commands",
        run: () => setMode("flip"),
      },
      {
        id: "cont",
        label: t("viewCont"),
        group: "commands",
        run: () => setMode("continuous"),
      },
      {
        id: "grid",
        label: t("viewGrid"),
        group: "commands",
        run: () => setMode("grid"),
      },
      {
        id: "numbers",
        label: t("keyNumbers"),
        group: "commands",
        run: () => togglePageNumbers(),
      },
      {
        id: "pdf",
        label: t("exportPdf"),
        group: "commands",
        run: () => void exportPdf(),
      },
      {
        id: "new",
        label: t("newPageAfter"),
        group: "commands",
        run: () => createPage(indexRef.current),
      },
      {
        id: "open",
        label: t("openFolder"),
        group: "commands",
        run: () => void pickFolder(),
      },
      {
        id: "theme",
        label: theme === "dark" ? t("themeLight") : t("themeDark"),
        group: "commands",
        run: () => setTheme((v) => (v === "dark" ? "light" : "dark")),
      },
      {
        id: "help",
        label: t("helpTip"),
        group: "commands",
        run: () => setHelp(true),
      },
    ],
    [t, togglePresent, togglePageNumbers, exportPdf, createPage, pickFolder, theme],
  );

  /* ---------- render ---------- */
  const present = mode === "present";
  const pages = deck?.manifest.pages ?? [];
  const recentsForBar: RecentDeck[] = recents.map((r) => ({
    title: r.title,
    path: r.path,
  }));

  let view = (
    <EmptyState
      recents={recents}
      example={example}
      onOpenFolder={() => void pickFolder()}
      onNewDeck={() => void newDeck()}
      onOpenPath={(p) => void openDeck(p)}
    />
  );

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
          onEsc={handleEscape}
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
          onEsc={handleEscape}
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
          agent={agent}
          theme={theme}
          pageNumbers={pageNumbers}
          version={version}
          recents={recentsForBar}
          onMode={(m) => setMode(m)}
          onToggleSidebar={() => setSidebar((v) => !v)}
          onToggleEditor={() => setEditor((v) => !v)}
          onToggleAgent={() => setAgent((v) => !v)}
          onToggleTheme={() =>
            setTheme((v) => (v === "dark" ? "light" : "dark"))
          }
          onTogglePresent={() => void togglePresent()}
          onHelp={() => setHelp(true)}
          onRequestRename={requestRename}
          onTogglePageNumbers={togglePageNumbers}
          onOpenFolder={() => void pickFolder()}
          onOpenRecent={(p) => void openDeck(p)}
          onRevealDeck={revealDeck}
          onExportPdf={() => void exportPdf()}
          onExportZip={() => void exportZip()}
          onCheckUpdate={() => void checkUpdates()}
        />
      )}

      <div className="mid">
        {!present && sidebar && deck && (
          <Sidebar
            deck={deck}
            index={index}
            pageNumbers={pageNumbers}
            insertTarget={insertTarget}
            dropOver={dropOverSidebar}
            agentTouched={agentTouched}
            onSelect={(i) => goto(i)}
            onRename={renamePage}
            onMove={movePage}
            onCreate={createPage}
            onCreateSubSection={createSubSection}
            onDelete={(p) => void removePage(p)}
            onReveal={(p) =>
              void api.revealItem(pagePath(p)).catch(() => undefined)
            }
            onExternal={(p) =>
              void api.openPath(pagePath(p)).catch(() => undefined)
            }
          />
        )}
        <main className="main">{view}</main>

        {!present && editor && deck && (
          <EditorPanel
            file={current?.file ?? null}
            rev={current ? (revs[current.file] ?? 0) : 0}
            theme={theme}
            notes={current?.notes ?? null}
            onSave={savePage}
            onClose={() => setEditor(false)}
            onDirty={setDirty}
            onNotesSave={saveNotes}
            onAiTransform={aiTransform}
            registerSave={(fn: () => Promise<void>) => {
              editorSave.current = fn;
            }}
          />
        )}
        {!present && agent && deck && (
          <AgentPanel
            deck={deck}
            index={index}
            settings={agentSettings}
            host={agentHost}
            onClose={() => setAgent(false)}
            onOpenSettings={() => setAgentSettingsOpen(true)}
            onRunningChange={(r) => {
              agentRunningRef.current = r;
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
          pageNumbers={pageNumbers}
          version={version}
          onGoto={(i) => goto(i)}
        />
      )}

      {present && (
        <>
          <PresentBar
            index={index}
            total={pages.length}
            hidden={barHidden}
            pageNumbers={pageNumbers}
            notes={notesOpen}
            laser={tool === "laser"}
            zoom={tool === "zoom"}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onExit={() => void togglePresent()}
            onToggleNotes={() => setNotesOpen((v) => !v)}
            onToggleLaser={() => toggleTool("laser")}
            onToggleZoom={() => toggleTool("zoom")}
          />
          <NotesDrawer
            title={current?.title ?? ""}
            notes={current?.notes ?? null}
            hidden={!notesOpen}
          />
          {tool === "laser" && <LaserOverlay />}
          {tool === "zoom" && (
            <ZoomOverlay
              onRect={(r) => {
                applyZoom(r);
                setTool(null);
              }}
              onCancel={() => {
                setTool(null);
                clearZoom();
              }}
            />
          )}
        </>
      )}

      {help && <HelpOverlay onClose={() => setHelp(false)} />}
      {toast && <Toast text={toast.text} tone={toast.tone} />}
      {promptReq && <Prompt req={promptReq} />}
      {choiceReq && <Choice req={choiceReq} />}
      {agentSettingsOpen && (
        <AgentSettingsDialog
          settings={agentSettings}
          mcpUrl={base ? `${base}mcp` : null}
          version={version}
          onSave={(s) => {
            setAgentSettings(s);
            saveAgentSettings(s);
            setAgentSettingsOpen(false);
            showToast(t("agentSaved"));
          }}
          onClose={() => setAgentSettingsOpen(false)}
        />
      )}
      {paletteOpen && deck && base && (
        <CommandPalette
          pages={pages}
          actions={paletteActions}
          onJump={(i) => {
            goto(i);
            setMode("flip");
          }}
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {dropHint && !dropOverSidebar && (
        <DropHint label={dropHint} sub={t("dropSub")} />
      )}
    </div>
  );
}
