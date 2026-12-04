import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();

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
      title: t("helpNav"),
      items: [
        ["→ / ↓ / Space", t("navNext")],
        ["← / ↑ / Shift+Space", t("navPrev")],
        ["Home / End", t("navFirstLast")],
        ["Scroll to edge", t("navScroll")],
      ],
    },
    {
      title: t("helpView"),
      items: [
        ["B", t("viewFlip")],
        ["C", t("viewCont")],
        ["G", t("viewGrid")],
        ["F", t("viewPresent")],
        ["T", t("viewSidebar")],
        ["E", t("viewEditor")],
      ],
    },
    {
      title: t("helpEdit"),
      items: [
        ["Ctrl+S", t("editSave")],
        ["Ctrl+O", t("editOpen")],
        ["Double-click", t("editDbl")],
        ["Drop .html", t("editDrop")],
        ["Ctrl+K", t("keyPalette")],
      ],
    },
    {
      title: t("helpTools"),
      items: [
        ["N", t("keyNumbers")],
        ["Shift+N", t("keyNotes")],
        ["L", t("keyLaser")],
        ["Z", t("keyZoom")],
        ["", t("keyImport")],
        ["", t("keyPdf")],
      ],
    },
    {
      title: t("helpTitle"),
      items: [
        ["?", t("otherHelp")],
        ["Esc", t("otherEsc")],
      ],
    },
  ];

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{t("helpTitle")}</h2>
        <p className="sheet__sub">Flip like a book, scroll like a browser.</p>
        <div className="kbd-grid">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="section-label" style={{ marginTop: 6 }}>
                {g.title}
              </div>
              {g.items.map(([k, v]) => (
                <div className="kbd-row" key={k + v}>
                  <span>{v}</span>
                  {k && <kbd>{k}</kbd>}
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

export function DropHint({ label, sub }: { label: string; sub?: string }) {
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
  pageNumbers,
  notes,
  laser,
  zoom,
  onPrev,
  onNext,
  onExit,
  onToggleNotes,
  onToggleLaser,
  onToggleZoom,
}: {
  index: number;
  total: number;
  hidden: boolean;
  pageNumbers: boolean;
  notes: boolean;
  laser: boolean;
  zoom: boolean;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
  onToggleNotes: () => void;
  onToggleLaser: () => void;
  onToggleZoom: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="present-progress">
        <div
          className="present-progress__bar"
          style={{ width: `${((index + 1) / Math.max(total, 1)) * 100}%` }}
        />
      </div>
      <div className={`present-bar${hidden ? " is-hidden" : ""}`}>
        <button className="ibtn" title={t("prevPage")} onClick={onPrev}>
          <svg viewBox="0 0 24 24">
            <path d="M14.5 6l-6 6 6 6" />
          </svg>
        </button>
        {pageNumbers && (
          <span className="present-bar__count">
            {String(index + 1).padStart(2, "0")} /{" "}
            {String(total).padStart(2, "0")}
          </span>
        )}
        <button className="ibtn" title={t("nextPage")} onClick={onNext}>
          <svg viewBox="0 0 24 24">
            <path d="M9.5 6l6 6-6 6" />
          </svg>
        </button>
        <span className="present-bar__sep" />
        <button
          className={`ibtn${notes ? " is-on" : ""}`}
          title={`${t("notesBtn")} (Shift+N)`}
          onClick={onToggleNotes}
        >
          <svg viewBox="0 0 24 24">
            <path d="M6 4h9l3 3v13H6z" />
            <path d="M9 11h6M9 15h6" />
          </svg>
        </button>
        <button
          className={`ibtn${laser ? " is-on" : ""}`}
          title={`${t("laserBtn")} (L)`}
          onClick={onToggleLaser}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
        <button
          className={`ibtn${zoom ? " is-on" : ""}`}
          title={`${t("zoomBtn")} (Z)`}
          onClick={onToggleZoom}
        >
          <svg viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="6" />
            <path d="M20 20l-4.5-4.5M11 8v6M8 11h6" />
          </svg>
        </button>
        <span className="present-bar__sep" />
        <button className="ibtn" title={t("exitPresent")} onClick={onExit}>
          <svg viewBox="0 0 24 24">
            <path d="M7 7l10 10M17 7L7 17" />
          </svg>
        </button>
      </div>
    </>
  );
}

/** Slide-up drawer showing speaker notes for the current page (present mode). */
export function NotesDrawer({
  title,
  notes,
  hidden,
}: {
  title: string;
  notes: string | null;
  hidden: boolean;
}) {
  const { t } = useI18n();
  return (
    <div
      className={`notes-drawer${hidden ? " is-hidden" : ""}`}
      aria-hidden={hidden}
    >
      <div className="notes-drawer__head">
        <span className="notes-drawer__title">{t("notesTitle")}</span>
        <span className="notes-drawer__page">{title}</span>
      </div>
      <div className="notes-drawer__body">
        {notes && notes.trim() ? (
          <p>{notes}</p>
        ) : (
          <span className="notes-drawer__empty">{t("notesEmpty")}</span>
        )}
      </div>
    </div>
  );
}

/** Fading red trail drawn while the pointer is held down (present mode). */
export function LaserOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const points = useRef<{ x: number; y: number; t: number }[]>([]);
  const drawing = useRef(false);
  const raf = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const LIFE = 900;
    const loop = () => {
      const now = performance.now();
      points.current = points.current.filter((p) => now - p.t < LIFE);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pts = points.current;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const age = now - b.t;
        const alpha = Math.max(0, 1 - age / LIFE);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(255, 70, 70, ${alpha * 0.9})`;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      if (pts.length) {
        const last = pts[pts.length - 1];
        const alpha = Math.max(0, 1 - (now - last.t) / LIFE);
        ctx.beginPath();
        ctx.arc(last.x, last.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 70, 70, ${alpha})`;
        ctx.fill();
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);

    const down = (e: PointerEvent) => {
      drawing.current = true;
      points.current.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    };
    const move = (e: PointerEvent) => {
      if (!drawing.current) return;
      points.current.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (points.current.length > 400) points.current.splice(0, 100);
    };
    const up = () => {
      drawing.current = false;
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);

    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  return <canvas ref={canvasRef} className="laser-overlay" />;
}

/** Drag a rectangle; the stage zooms into it on release. */
export function ZoomOverlay({
  onRect,
  onCancel,
}: {
  onRect: (r: { x: number; y: number; w: number; h: number }) => void;
  onCancel: () => void;
}) {
  const [rect, setRect] = useState<null | {
    x: number;
    y: number;
    w: number;
    h: number;
  }>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const rectRef = useRef<typeof rect>(null);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      start.current = { x: e.clientX, y: e.clientY };
      const r = { x: e.clientX, y: e.clientY, w: 0, h: 0 };
      rectRef.current = r;
      setRect(r);
    };
    const move = (e: PointerEvent) => {
      if (!start.current) return;
      const s = start.current;
      const r = {
        x: Math.min(s.x, e.clientX),
        y: Math.min(s.y, e.clientY),
        w: Math.abs(e.clientX - s.x),
        h: Math.abs(e.clientY - s.y),
      };
      rectRef.current = r;
      setRect(r);
    };
    const up = () => {
      start.current = null;
      const r = rectRef.current;
      rectRef.current = null;
      setRect(null);
      if (r && r.w > 12 && r.h > 12) onRect(r);
      else onCancel();
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [onRect, onCancel]);

  return (
    <div className="zoom-overlay">
      {rect && rect.w > 2 && (
        <div
          className="zoom-overlay__rect"
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.w,
            height: rect.h,
          }}
        />
      )}
    </div>
  );
}
