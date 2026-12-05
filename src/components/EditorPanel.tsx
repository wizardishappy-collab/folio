import { useEffect, useRef, useState } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { html } from "@codemirror/lang-html";
import { oneDark } from "@codemirror/theme-one-dark";
import { readPage, saveAsset } from "../lib/ipc";
import { useI18n } from "../i18n";

export interface EditorPanelProps {
  file: string | null;
  rev: number;
  theme: "dark" | "light";
  notes: string | null;
  onSave: (content: string) => Promise<void>;
  onClose: () => void;
  onDirty: (d: boolean) => void;
  onNotesSave: (notes: string) => Promise<void>;
  /** Run an AI transform over the selected text; resolves to the replacement. */
  onAiTransform: (instruction: string, text: string) => Promise<string>;
  registerSave?: (fn: () => Promise<void>) => void;
}

const lightTheme = EditorView.theme(
  {
    "&": { backgroundColor: "transparent", color: "var(--text)" },
    ".cm-content": { caretColor: "var(--accent)", fontFamily: "inherit" },
    ".cm-scroller": { fontFamily: "var(--font-mono)" },
    ".cm-gutters": {
      backgroundColor: "transparent",
      color: "var(--text-3)",
      border: "none",
      borderRight: "1px solid var(--hairline)",
    },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--text-2)" },
    ".cm-activeLine": { backgroundColor: "rgba(124,147,255,.055)" },
    ".cm-selectionBackground, ::selection": { backgroundColor: "rgba(124,147,255,.3)" },
    "&.cm-focused .cm-selectionBackground": { backgroundColor: "rgba(124,147,255,.3)" },
    ".cm-cursor": { borderLeftColor: "var(--accent)" },
    ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": {
      backgroundColor: "rgba(124,147,255,.2)",
      outline: "none",
    },
    ".cm-tooltip": {
      backgroundColor: "var(--bg-raise)",
      border: "1px solid var(--border-strong)",
      color: "var(--text)",
    },
  },
  { dark: false },
);

interface SelInfo {
  from: number;
  to: number;
  text: string;
  cx: number;
  top: number;
  bottom: number;
}

export default function EditorPanel(p: EditorPanelProps) {
  const { t, lang } = useI18n();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const seqRef = useRef(0);
  const propsRef = useRef(p);
  propsRef.current = p;
  const [dirty, setDirty] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selInfo, setSelInfo] = useState<SelInfo | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [notesDraft, setNotesDraft] = useState(p.notes ?? "");
  const [notesDirty, setNotesDirty] = useState(false);
  const notesTimer = useRef<number | null>(null);

  const syncSel = (view: EditorView) => {
    const sel = view.state.selection.main;
    if (sel.empty) {
      setSelInfo(null);
      return;
    }
    const text = view.state.sliceDoc(sel.from, sel.to);
    if (!text.trim()) {
      setSelInfo(null);
      return;
    }
    const a = view.coordsAtPos(sel.from);
    const b = view.coordsAtPos(sel.to);
    if (!a || !b) {
      setSelInfo(null);
      return;
    }
    setSelInfo({
      from: sel.from,
      to: sel.to,
      text,
      cx: (Math.min(a.left, b.left) + Math.max(a.right, b.right)) / 2,
      top: Math.min(a.top, b.top),
      bottom: Math.max(a.bottom, b.bottom),
    });
  };

  // page changed → reset the notes draft
  useEffect(() => {
    setNotesDraft(p.notes ?? "");
    setNotesDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.file]);

  // manifest reloaded with new notes while we are not editing
  useEffect(() => {
    if (!notesDirty) setNotesDraft(p.notes ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.notes]);

  const scheduleNotesSave = (value: string) => {
    if (notesTimer.current) window.clearTimeout(notesTimer.current);
    notesTimer.current = window.setTimeout(() => {
      void (async () => {
        try {
          await propsRef.current.onNotesSave(value);
          setNotesDirty(false);
        } catch {
          /* keep draft; next edit retries */
        }
      })();
    }, 700);
  };

  const setDirtyState = (v: boolean) => {
    dirtyRef.current = v;
    setDirty(v);
    propsRef.current.onDirty(v);
  };

  const flush = async (force: boolean) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const view = viewRef.current;
    if (!view || (!dirtyRef.current && !force)) return;
    const content = view.state.doc.toString();
    try {
      await propsRef.current.onSave(content);
      setDirtyState(false);
      setStale(false);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  };

  const schedule = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => void flush(false), 1000);
  };

  const load = async (file: string, force: boolean) => {
    const view = viewRef.current;
    if (!view || !file) return;
    if (!force && dirtyRef.current) {
      setStale(true);
      return;
    }
    const seq = ++seqRef.current;
    try {
      const text = await readPage(file);
      if (seq !== seqRef.current) return;
      const current = view.state.doc.toString();
      if (current !== text) {
        const anchor = Math.min(view.state.selection.main.anchor, text.length);
        view.dispatch({
          changes: { from: 0, to: current.length, insert: text },
          selection: { anchor },
        });
      }
      setDirtyState(false);
      setStale(false);
      setError(null);
    } catch (e) {
      if (seq === seqRef.current) setError(String(e));
    }
  };

  // build the editor (rebuilt when the theme changes)
  useEffect(() => {
    if (!hostRef.current) return;
    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: "",
        extensions: [
          basicSetup,
          html(),
          p.theme === "dark" ? oneDark : lightTheme,
          keymap.of([
            {
              key: "Mod-s",
              run: () => {
                void flush(true);
                return true;
              },
            },
          ]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              dirtyRef.current = true;
              setDirty(true);
              propsRef.current.onDirty(true);
              schedule();
            }
            if (u.selectionSet || u.docChanged) syncSel(u.view);
          }),
          EditorView.lineWrapping,
        ],
      }),
    });
    viewRef.current = view;
    const resync = () => syncSel(view);
    view.scrollDOM.addEventListener("scroll", resync);
    if (propsRef.current.file) void load(propsRef.current.file, false);
    return () => {
      view.scrollDOM.removeEventListener("scroll", resync);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.theme]);

  // page changed → save pending edits, then load the new file
  useEffect(() => {
    const file = p.file;
    if (!file) return;
    void (async () => {
      if (dirtyRef.current) await flush(true);
      await load(file, false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.file]);

  // let the app trigger a save (Ctrl+S when focus is outside the editor)
  useEffect(() => {
    propsRef.current.registerSave?.(() => flush(true));
  });

  // paste an image from the clipboard → save it under assets/ and insert <img>
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const mimeExt: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/gif": "gif",
      "image/webp": "webp",
      "image/svg+xml": "svg",
      "image/avif": "avif",
    };
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find(
        (it) => it.kind === "file" && it.type.startsWith("image/"),
      );
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      e.stopPropagation();
      void (async () => {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          });
          const comma = dataUrl.indexOf(",");
          const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
          const ext = mimeExt[file.type] ?? "png";
          const rel = await saveAsset(`pasted-${Date.now()}.${ext}`, b64);
          // asset paths are deck-relative; make them relative to this page
          const page = propsRef.current.file ?? "";
          const dir = page.includes("/") ? page.slice(0, page.lastIndexOf("/")) : "";
          const up = dir
            .split("/")
            .filter(Boolean)
            .map(() => "..")
            .join("/");
          const src = up ? `${up}/${rel}` : rel;
          const view = viewRef.current;
          if (view) {
            view.dispatch(
              view.state.replaceSelection(
                `<img src="${src}" alt="Pasted image">`,
              ),
            );
            view.focus();
          }
        } catch (err) {
          setError(String(err));
        }
      })();
    };
    host.addEventListener("paste", onPaste, true);
    return () => host.removeEventListener("paste", onPaste, true);
  }, []);

  /* ---------- selection AI ---------- */
  const runAi = async (kind: "polish" | "rewrite" | "translate") => {
    const info = selInfo;
    const view = viewRef.current;
    if (!info || !view || aiBusy) return;
    const instruction =
      kind === "polish"
        ? t("selPolishPrompt")
        : kind === "rewrite"
          ? t("selRewritePrompt")
          : t("selTranslatePrompt", {
              target: lang === "zh" ? "English" : "中文",
            });
    setAiBusy(true);
    try {
      const out = await propsRef.current.onAiTransform(
        instruction,
        info.text,
      );
      view.dispatch({
        changes: { from: info.from, to: info.to, insert: out },
        selection: { anchor: info.from, head: info.from + out.length },
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setAiBusy(false);
    }
  };

  const selPos = selInfo
    ? {
        left: Math.min(
          Math.max(selInfo.cx - 88, 8),
          Math.max(8, window.innerWidth - 184),
        ),
        top:
          selInfo.top - 44 >= 84
            ? selInfo.top - 44
            : selInfo.bottom + 10,
      }
    : null;

  // the file was rewritten (our save or an external editor)
  useEffect(() => {
    if (!p.file) return;
    void load(p.file, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.rev]);

  return (
    <section className={`editor${dirty ? " is-dirty" : ""}`}>
      <div
        className="editor__splitter"
        onPointerDown={(e) => {
          const el = e.currentTarget.parentElement as HTMLElement;
          const startX = e.clientX;
          const startW = el.getBoundingClientRect().width;
          const move = (ev: PointerEvent) => {
            const w = Math.min(
              Math.max(startW + (startX - ev.clientX), 300),
              Math.round(window.innerWidth * 0.72),
            );
            el.style.setProperty("--editor-w", `${w}px`);
            el.style.flexBasis = `${w}px`;
            el.style.width = `${w}px`;
          };
          const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
          };
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", up);
        }}
      />
      <div className="editor__head">
        <span className="editor__dot" title={t("unsavedDot")} />
        <span className="editor__file">{p.file ?? "—"}</span>
        <div className="editor__actions">
          <button className="tbtn" onClick={() => void flush(true)}>
            {t("save")}
          </button>
          <button
            className="ibtn"
            title={t("closeEditor")}
            onClick={p.onClose}
          >
            <svg viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </button>
        </div>
      </div>
      <div className="editor__body">
        <div className="cm-host" ref={hostRef} />
      </div>
      {selPos && (aiBusy || selInfo) && (
        <div
          className={`editor__ai${aiBusy ? " is-busy" : ""}`}
          style={{ left: selPos.left, top: selPos.top }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {aiBusy ? (
            <span>{t("agentThinking")}</span>
          ) : (
            <>
              <button onClick={() => void runAi("polish")}>
                {t("selPolish")}
              </button>
              <button onClick={() => void runAi("rewrite")}>
                {t("selRewrite")}
              </button>
              <button onClick={() => void runAi("translate")}>
                {t("selTranslate")}
              </button>
            </>
          )}
        </div>
      )}
      <div className="editor__notes">
        <div className="editor__notes-head">
          <span>{t("speakerNotes")}</span>
          {notesDirty && <span className="editor__notes-dot" />}
          <span className="editor__notes-hint">{t("notesHint")}</span>
        </div>
        <textarea
          className="editor__notes-area"
          value={notesDraft}
          placeholder={t("notesPlaceholder")}
          onChange={(e) => {
            setNotesDraft(e.target.value);
            setNotesDirty(true);
            scheduleNotesSave(e.target.value);
          }}
        />
      </div>
      {stale && (
        <div className="editor__note">
          {t("staleMsg")}
          <button
            className="tbtn"
            onClick={() => p.file && void load(p.file, true)}
          >
            {t("loadDisk")}
          </button>
        </div>
      )}
      {error && <div className="editor__note">{error}</div>}
    </section>
  );
}
