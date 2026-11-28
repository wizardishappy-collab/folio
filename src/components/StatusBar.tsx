import type { Deck } from "../lib/types";

export interface StatusBarProps {
  deck: Deck | null;
  index: number;
  dirty: boolean;
  savedAt: number | null;
  watching: boolean;
  onGoto: (i: number) => void;
}

export default function StatusBar(p: StatusBarProps) {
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
          <span>未打开演示文稿</span>
        )}
        {p.watching && p.deck && (
          <span className="pill">
            <span className="pill__led" />
            实时同步
          </span>
        )}
      </div>

      <div className="statusbar__mid">
        {showDots ? (
          pages.map((_, i) => (
            <button
              key={i}
              className="dots-btn"
              title={`第 ${i + 1} 页`}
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
          <span className="pill pill--warn">未保存</span>
        ) : p.savedAt ? (
          <span className="mono">
            已保存 {new Date(p.savedAt).toLocaleTimeString("zh-CN", { hour12: false })}
          </span>
        ) : null}
        {total > 0 && (
          <span className="mono">
            {String(p.index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
        )}
      </div>
    </footer>
  );
}
