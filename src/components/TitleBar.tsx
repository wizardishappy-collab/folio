import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Deck, Mode } from "../lib/types";

export interface TitleBarProps {
  deck: Deck | null;
  index: number;
  mode: Mode;
  sidebar: boolean;
  editor: boolean;
  theme: "dark" | "light";
  onMode: (m: Mode) => void;
  onToggleSidebar: () => void;
  onToggleEditor: () => void;
  onToggleTheme: () => void;
  onTogglePresent: () => void;
  onHelp: () => void;
  onRequestRename: () => void;
}

export default function TitleBar(p: TitleBarProps) {
  const [maxed, setMaxed] = useState(false);
  const pages = p.deck?.manifest.pages ?? [];
  const total = pages.length;
  const cur = Math.min(p.index + 1, Math.max(total, 1));

  useEffect(() => {
    const win = getCurrentWindow();
    let un: (() => void) | undefined;
    void win.isMaximized().then(setMaxed);
    void win
      .onResized(() => {
        void win.isMaximized().then(setMaxed);
      })
      .then((f) => {
        un = f;
      });
    return () => un?.();
  }, []);

  const rename = () => {
    if (!p.deck) return;
    p.onRequestRename();
  };

  const modes: { id: Mode; label: string; hint: string }[] = [
    { id: "flip", label: "翻页", hint: "B" },
    { id: "continuous", label: "连续", hint: "C" },
    { id: "grid", label: "概览", hint: "G" },
  ];

  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="brand" data-tauri-drag-region>
        <div className="brand__mark" />
        <span className="brand__name">Folio</span>
        {p.deck && (
          <>
            <span className="brand__sep" />
            <button
              className="deck-title"
              title="双击重命名"
              onDoubleClick={rename}
              data-tauri-drag-region
            >
              {p.deck.manifest.title}
            </button>
          </>
        )}
      </div>

      {p.deck && (
        <div className="titlebar__center">
          <div className="seg" role="tablist">
            {modes.map((m) => (
              <button
                key={m.id}
                className={`seg__btn${p.mode === m.id ? " is-on" : ""}`}
                onClick={() => p.onMode(m.id)}
                title={`${m.label} (${m.hint})`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span className="page-indicator">
            <b>{String(cur).padStart(2, "0")}</b> / {String(total).padStart(2, "0")}
          </span>
        </div>
      )}

      <div className="titlebar__right">
        <button
          className={`ibtn${p.sidebar ? " is-on" : ""}`}
          title="目录 (T)"
          onClick={p.onToggleSidebar}
        >
          <svg viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16" />
          </svg>
        </button>
        <button
          className={`ibtn${p.editor ? " is-on" : ""}`}
          title="代码编辑器 (E)"
          onClick={p.onToggleEditor}
        >
          <svg viewBox="0 0 24 24">
            <path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13" />
          </svg>
        </button>
        <button
          className="ibtn"
          title={p.theme === "dark" ? "切换到浅色" : "切换到深色"}
          onClick={p.onToggleTheme}
        >
          {p.theme === "dark" ? (
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24">
              <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
            </svg>
          )}
        </button>
        <button className="ibtn" title="演示模式 (F)" onClick={p.onTogglePresent}>
          <svg viewBox="0 0 24 24">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
        <button className="ibtn" title="快捷键 (?)" onClick={p.onHelp}>
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.3" />
            <path d="M12 17.2h.01" />
          </svg>
        </button>

        <div className="win-controls">
          <button
            className="ibtn"
            title="最小化"
            onClick={() => void getCurrentWindow().minimize()}
          >
            <svg viewBox="0 0 24 24">
              <path d="M6 12h12" />
            </svg>
          </button>
          <button
            className="ibtn"
            title={maxed ? "还原" : "最大化"}
            onClick={() => {
              void getCurrentWindow()
                .toggleMaximize()
                .then(() => void getCurrentWindow().isMaximized().then(setMaxed));
            }}
          >
            {maxed ? (
              <svg viewBox="0 0 24 24">
                <rect x="7" y="7" width="11" height="11" rx="1.5" />
                <path d="M5.5 10.5V6a1.5 1.5 0 0 1 1.5-1.5h4.5" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24">
                <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />
              </svg>
            )}
          </button>
          <button
            className="ibtn ibtn--close"
            title="关闭"
            onClick={() => void getCurrentWindow().close()}
          >
            <svg viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
