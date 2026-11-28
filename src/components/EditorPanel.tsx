import { useEffect, useRef, useState } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { html } from "@codemirror/lang-html";
import { oneDark } from "@codemirror/theme-one-dark";
import { readPage } from "../lib/ipc";

export interface EditorPanelProps {
  file: string | null;
  rev: number;
  theme: "dark" | "light";
  onSave: (content: string) => Promise<void>;
  onClose: () => void;
  onDirty: (d: boolean) => void;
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

export default function EditorPanel(p: EditorPanelProps) {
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
          }),
          EditorView.lineWrapping,
        ],
      }),
    });
    viewRef.current = view;
    if (propsRef.current.file) void load(propsRef.current.file, false);
    return () => {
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
        <span className="editor__dot" title="未保存" />
        <span className="editor__file">{p.file ?? "—"}</span>
        <div className="editor__actions">
          <button className="tbtn" onClick={() => void flush(true)}>
            保存
          </button>
          <button className="ibtn" title="关闭编辑器" onClick={p.onClose}>
            <svg viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </button>
        </div>
      </div>
      <div className="editor__body">
        <div className="cm-host" ref={hostRef} />
      </div>
      {stale && (
        <div className="editor__note">
          文件已在其他地方更改。
          <button className="tbtn" onClick={() => p.file && void load(p.file, true)}>
            载入磁盘版本
          </button>
        </div>
      )}
      {error && <div className="editor__note">{error}</div>}
    </section>
  );
}
