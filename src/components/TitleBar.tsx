import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useI18n } from "../i18n";
import type { Deck, Mode } from "../lib/types";
import { deckTitle } from "../lib/types";

export interface RecentDeck {
  title: string;
  path: string;
}

export interface TitleBarProps {
  deck: Deck | null;
  index: number;
  mode: Mode;
  sidebar: boolean;
  editor: boolean;
  agent: boolean;
  theme: "dark" | "light";
  pageNumbers: boolean;
  version?: string;
  recents: RecentDeck[];
  onMode: (m: Mode) => void;
  onToggleSidebar: () => void;
  onToggleEditor: () => void;
  onToggleAgent: () => void;
  onToggleTheme: () => void;
  onTogglePresent: () => void;
  onHelp: () => void;
  onRequestRename: () => void;
  onTogglePageNumbers: () => void;
  onOpenFolder: () => void;
  onOpenRecent: (path: string) => void;
  onRevealDeck: () => void;
  onExportPdf: () => void;
  onExportZip: () => void;
  onCheckUpdate: () => void;
}

export default function TitleBar(p: TitleBarProps) {
  const { lang, t, setLang } = useI18n();
  const [maxed, setMaxed] = useState(false);
  const [menu, setMenu] = useState<null | "project" | "settings">(null);
  const barRef = useRef<HTMLElement>(null);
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

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Let the open menu and its own trigger handle the click.
      if (target.closest(".menu")) return;
      if (
        target.closest(".titlebar__menu-anchor") ||
        target.closest(".deck-title")
      ) {
        return;
      }
      setMenu(null);
    };
    window.addEventListener("mousedown", onDown, true);
    return () => window.removeEventListener("mousedown", onDown, true);
  }, [menu]);

  const modes: { id: Mode; label: string; hint: string }[] = [
    { id: "flip", label: t("modeFlip"), hint: "B" },
    { id: "continuous", label: t("modeContinuous"), hint: "C" },
    { id: "grid", label: t("modeGrid"), hint: "G" },
  ];

  return (
    <header className="titlebar" data-tauri-drag-region ref={barRef}>
      <div className="brand" data-tauri-drag-region>
        <div className="brand__mark" />
        <span className="brand__name">Folio</span>
        {p.deck && (
          <>
            <span className="brand__sep" />
            <button
              className={`deck-title${menu === "project" ? " is-on" : ""}`}
              title={t("renameHint")}
              onClick={(e) => {
                e.stopPropagation();
                setMenu((m) => (m === "project" ? null : "project"));
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setMenu(null);
                p.onRequestRename();
              }}
            >
              {deckTitle(p.deck.manifest.title, lang)}
              <svg viewBox="0 0 24 24" className="deck-title__caret">
                <path d="M8 10l4 4 4-4" />
              </svg>
            </button>
            {menu === "project" && (
              <div className="menu menu--project">
                <div className="menu__label">{t("recentProjects")}</div>
                {p.recents.length === 0 && (
                  <div className="menu__empty">{t("noRecents")}</div>
                )}
                {p.recents.slice(0, 8).map((r) => (
                  <button
                    key={r.path}
                    className="menu__item"
                    title={r.path}
                    onClick={() => {
                      setMenu(null);
                      p.onOpenRecent(r.path);
                    }}
                  >
                    <span className="menu__item-label">{r.title}</span>
                    <span className="menu__item-hint">
                      {r.path.length > 42
                        ? "…" + r.path.slice(-41)
                        : r.path}
                    </span>
                  </button>
                ))}
                <div className="menu__sep" />
                <button
                  className="menu__item"
                  onClick={() => {
                    setMenu(null);
                    p.onOpenFolder();
                  }}
                >
                  {t("openFolder")}
                </button>
                <button
                  className="menu__item"
                  onClick={() => {
                    setMenu(null);
                    p.onRevealDeck();
                  }}
                >
                  {t("revealInExplorer")}
                </button>
              </div>
            )}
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
          {p.pageNumbers && (
            <span className="page-indicator">
              <b>{String(cur).padStart(2, "0")}</b> /{" "}
              {String(total).padStart(2, "0")}
            </span>
          )}
        </div>
      )}

      <div className="titlebar__right">
        <button
          className={`ibtn${p.sidebar ? " is-on" : ""}`}
          title={t("sidebarTip")}
          onClick={p.onToggleSidebar}
        >
          <svg viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16" />
          </svg>
        </button>
        <button
          className={`ibtn${p.editor ? " is-on" : ""}`}
          title={t("editorTip")}
          onClick={p.onToggleEditor}
        >
          <svg viewBox="0 0 24 24">
            <path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13" />
          </svg>
        </button>
        <button
          className={`ibtn${p.agent ? " is-on" : ""}`}
          title={t("agentTip")}
          onClick={p.onToggleAgent}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 4.5c.5 3.2 1.8 4.5 5 5-3.2.5-4.5 1.8-5 5-.5-3.2-1.8-4.5-5-5 3.2-.5 4.5-1.8 5-5z" />
          </svg>
        </button>
        <button
          className="ibtn"
          title={p.theme === "dark" ? t("themeLight") : t("themeDark")}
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
        <button
          className="ibtn"
          title={t("presentTip")}
          onClick={p.onTogglePresent}
        >
          <svg viewBox="0 0 24 24">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
        <div className="titlebar__menu-anchor">
          <button
            className={`ibtn${menu === "settings" ? " is-on" : ""}`}
            title={t("settingsMenu")}
            onClick={(e) => {
              e.stopPropagation();
              setMenu((m) => (m === "settings" ? null : "settings"));
            }}
          >
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          {menu === "settings" && (
            <div className="menu menu--settings">
              <button
                className="menu__item"
                onClick={() => {
                  p.onTogglePageNumbers();
                  setMenu(null);
                }}
              >
                <span className="menu__check">
                  {p.pageNumbers ? "✓" : ""}
                </span>
                {t("pageNumbers")}
              </button>
              <button
                className="menu__item"
                onClick={() => {
                  setMenu(null);
                  p.onExportPdf();
                }}
              >
                <span className="menu__check" />
                {t("exportPdf")}
              </button>
              <button
                className="menu__item"
                onClick={() => {
                  setMenu(null);
                  p.onExportZip();
                }}
              >
                <span className="menu__check" />
                {t("exportZip")}
              </button>
              <div className="menu__sep" />
              <div className="menu__label">{t("language")}</div>
              {(
                [
                  ["zh", "langZh"],
                  ["en", "langEn"],
                  ["fr", "langFr"],
                  ["de", "langDe"],
                  ["es", "langEs"],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  className={`menu__item${lang === code ? " is-on" : ""}`}
                  onClick={() => {
                    setLang(code);
                    setMenu(null);
                  }}
                >
                  <span className="menu__check">
                    {lang === code ? "✓" : ""}
                  </span>
                  {t(label)}
                </button>
              ))}
              <button
                className="menu__item"
                onClick={() => {
                  setMenu(null);
                  p.onCheckUpdate();
                }}
              >
                <span className="menu__check" />
                {t("checkUpdates")}
              </button>
              <div className="menu__sep" />
              <div className="menu__version">
                Folio{p.version ? ` v${p.version}` : ""}
              </div>
            </div>
          )}
        </div>
        <button className="ibtn" title={t("helpTip")} onClick={p.onHelp}>
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.3" />
            <path d="M12 17.2h.01" />
          </svg>
        </button>

        <div className="win-controls">
          <button
            className="ibtn"
            title={t("minimize")}
            onClick={() => void getCurrentWindow().minimize()}
          >
            <svg viewBox="0 0 24 24">
              <path d="M6 12h12" />
            </svg>
          </button>
          <button
            className="ibtn"
            title={maxed ? t("restore") : t("maximize")}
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
            title={t("closeWin")}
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
