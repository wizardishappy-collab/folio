import { useEffect } from "react";

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "?") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", fn, true);
    return () => window.removeEventListener("keydown", fn, true);
  }, [onClose]);

  const groups: { title: string; items: [string, string][] }[] = [
    {
      title: "翻页",
      items: [
        ["→ / ↓ / 空格", "下一页"],
        ["← / ↑ / Shift+空格", "上一页"],
        ["Home / End", "第一页 / 最后一页"],
        ["内容滚动到底", "继续滚滚即翻页"],
      ],
    },
    {
      title: "视图",
      items: [
        ["B", "翻页模式"],
        ["C", "连续阅读"],
        ["G", "网格概览"],
        ["F", "演示模式（全屏）"],
        ["T", "显示 / 隐藏目录"],
        ["E", "显示 / 隐藏编辑器"],
      ],
    },
    {
      title: "编辑",
      items: [
        ["Ctrl + S", "保存当前页"],
        ["双击文件名", "修改页面标题"],
        ["拖入 .html", "替换当前页"],
        ["Ctrl + O", "打开文件夹"],
      ],
    },
    {
      title: "其他",
      items: [
        ["?", "快捷键帮助"],
        ["Esc", "退出演示 / 关闭面板"],
      ],
    },
  ];

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>快捷键</h2>
        <p className="sheet__sub">像书一样翻页，像浏览器一样滚动。</p>
        <div className="kbd-grid">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="section-label" style={{ marginTop: 6 }}>
                {g.title}
              </div>
              {g.items.map(([k, v]) => (
                <div className="kbd-row" key={k}>
                  <span>{v}</span>
                  <kbd>{k}</kbd>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Toast({
  text,
  tone = "ok",
}: {
  text: string;
  tone?: "ok" | "warn" | "bad";
}) {
  return (
    <div className="toast-wrap">
      <div className={`toast toast--${tone}`}>{text}</div>
    </div>
  );
}

export function DropHint({
  label,
  sub,
}: {
  label: string;
  sub?: string;
}) {
  return (
    <div className="drop-hint">
      <div className="drop-hint__box">
        {label}
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

export function PresentBar({
  index,
  total,
  hidden,
  onPrev,
  onNext,
  onExit,
}: {
  index: number;
  total: number;
  hidden: boolean;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}) {
  return (
    <>
      <div className="present-progress">
        <div
          className="present-progress__bar"
          style={{ width: `${((index + 1) / Math.max(total, 1)) * 100}%` }}
        />
      </div>
      <div className={`present-bar${hidden ? " is-hidden" : ""}`}>
        <button className="ibtn" title="上一页" onClick={onPrev}>
          <svg viewBox="0 0 24 24">
            <path d="M14.5 6l-6 6 6 6" />
          </svg>
        </button>
        <span className="present-bar__count">
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
        <button className="ibtn" title="下一页" onClick={onNext}>
          <svg viewBox="0 0 24 24">
            <path d="M9.5 6l6 6-6 6" />
          </svg>
        </button>
        <button className="ibtn" title="退出演示 (Esc)" onClick={onExit}>
          <svg viewBox="0 0 24 24">
            <path d="M7 7l10 10M17 7L7 17" />
          </svg>
        </button>
      </div>
    </>
  );
}
