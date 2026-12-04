import { useI18n } from "../i18n";
import type { Deck } from "../lib/types";

export interface StatusBarProps {
  deck: Deck | null;
  index: number;
  dirty: boolean;
  savedAt: number | null;
  watching: boolean;
  pageNumbers: boolean;
  version?: string;
  onGoto: (i: number) => void;
}

export default function StatusBar(p: StatusBarProps) {
  const { lang, t } = useI18n();
  const pages = p.deck?.manifest.pages ?? [];
  const total = pages.length;
  const showDots = total > 0 && total <= 48;

  return (
    <footer className="statusbar">
      <div className="statusbar__left">
        {p.deck ? (
          <span className="statusbar__path" title={p.deck.root}>
            {p.deck.root}
          </span>
        ) : (
          <span>{t("noDeck")}</span>
        )}
        {p.watching && p.deck && (
          <span className="pill">
            <span className="pill__led" />
            {t("liveSync")}
          </span>
        )}
      </div>

      <div className="statusbar__mid">
        {showDots ? (
          pages.map((_, i) => (
            <button
              key={i}
              className="dots-btn"
              title={t("pageN", { n: i + 1 })}
              onClick={() => p.onGoto(i)}
            >
              <span className={`dot${i === p.index ? " is-on" : ""}`} />
            </button>
          ))
        ) : total > 0 ? (
          <div className="bar">
            <div
              className="bar__fill"
              style={{ width: `${((p.index + 1) / total) * 100}%` }}
            />
          </div>
        ) : null}
      </div>

      <div className="statusbar__right">
        {p.dirty ? (
          <span className="pill pill--warn">{t("unsaved")}</span>
        ) : p.savedAt ? (
          <span className="mono">
            {t("savedAt", {
              t: new Date(p.savedAt).toLocaleTimeString(
                lang === "zh" ? "zh-CN" : "en-US",
                { hour12: false },
              ),
            })}
          </span>
        ) : null}
        {total > 0 && p.pageNumbers && (
          <span className="mono">
            {t("pageNo", {
              a: String(p.index + 1).padStart(2, "0"),
              b: String(total).padStart(2, "0"),
            })}
          </span>
        )}
        {p.version && (
          <span className="mono statusbar__ver" title="Folio">
            v{p.version}
          </span>
        )}
      </div>
    </footer>
  );
}
