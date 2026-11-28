import { useEffect, useRef, useState } from "react";
import type { Deck, PageEntry } from "../lib/types";

export interface SidebarProps {
  deck: Deck;
  index: number;
  onSelect: (i: number) => void;
  onRename: (file: string, title: string) => Promise<void>;
  onReorder: (from: number, to: number) => void;
  onCreate: (after: number) => void;
  onDelete: (page: PageEntry) => void;
  onReveal: (page: PageEntry) => void;
  onExternal: (page: PageEntry) => void;
}

type Row =
  | { kind: "section"; title: string; key: string }
  | { kind: "page"; page: PageEntry; i: number };

interface MenuState {
  x: number;
  y: number;
  page: PageEntry;
  i: number;
}

export default function Sidebar(props: SidebarProps) {
  const { deck, index, onSelect } = props;
  const pages = deck.manifest.pages;
  const sections = deck.manifest.sections;

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<MenuState | null>(null);
  const dragFrom = useRef<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{ i: number; below: boolean } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const rows: Row[] = [];
  if (pages.length > 0) {
    let last: string | null | undefined = undefined;
    pages.forEach((p, i) => {
      const sec = p.section ?? null;
      if (sections.length > 0 && sec !== last) {
        const s = sections.find((x) => x.id === sec);
        rows.push({
          kind: "section",
          title: s ? s.title : sec ?? "未分组",
          key: `${i}-sec`,
        });
        last = sec;
      }
      rows.push({ kind: "page", page: p, i });
    });
  }

  useEffect(() => {
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
    };
  }, []);

  useEffect(() => {
    const el = bodyRef.current?.querySelector<HTMLElement>(".row.is-active");
    el?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const startEdit = (p: PageEntry) => {
    setEditing(p.file);
    setDraft(p.title);
  };

  const commitEdit = async () => {
    const file = editing;
    setEditing(null);
    if (!file) return;
    const t = draft.trim();
    if (!t) return;
    const p = pages.find((x) => x.file === file);
    if (p && p.title !== t) await props.onRename(file, t);
  };

  const commitDrop = () => {
    const from = dragFrom.current;
    const target = dropTarget;
    dragFrom.current = null;
    setDropTarget(null);
    if (from == null || !target) return;
    let to = target.below ? target.i + 1 : target.i;
    if (from < to) to -= 1;
    if (to === from) return;
    props.onReorder(from, to);
  };

  return (
    <aside className="sidebar">
      <div className="sidebar__head">
        <span className="sidebar__title">目录</span>
        <button
          className="ibtn"
          title="在当前页之后新建页面"
          onClick={() => props.onCreate(index)}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>

      <div className="sidebar__body" ref={bodyRef}>
        {rows.length === 0 && (
          <div className="empty-note" style={{ height: "30vh" }}>
            空演示文稿
            <br />
            点击上方 + 创建第一页
          </div>
        )}
        {rows.map((row) =>
          row.kind === "section" ? (
            <div className="section-label" key={row.key}>
              {row.title}
            </div>
          ) : (
            <div
              key={row.page.id}
              className={[
                "row",
                row.i === index ? "is-active" : "",
                dropTarget?.i === row.i && dropTarget.below ? "is-dragover-below" : "",
                dropTarget?.i === row.i && !dropTarget.below ? "is-dragover" : "",
                dragFrom.current === row.i ? "is-dragging" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              draggable={editing !== row.page.file}
              onClick={() => onSelect(row.i)}
              onDoubleClick={() => startEdit(row.page)}
              onContextMenu={(e) => {
                e.preventDefault();
                setMenu({ x: e.clientX, y: e.clientY, page: row.page, i: row.i });
              }}
              onDragStart={(e) => {
                dragFrom.current = row.i;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(row.i));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const below = e.clientY > r.top + r.height / 2;
                setDropTarget({ i: row.i, below });
              }}
              onDrop={(e) => {
                e.preventDefault();
                commitDrop();
              }}
              onDragEnd={() => {
                dragFrom.current = null;
                setDropTarget(null);
              }}
            >
              <span className="row__num">
                {String(row.i + 1).padStart(2, "0")}
              </span>
              {editing === row.page.file ? (
                <input
                  className="row__edit"
                  value={draft}
                  autoFocus
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void commitEdit();
                    if (e.key === "Escape") setEditing(null);
                    e.stopPropagation();
                  }}
                />
              ) : (
                <span className="row__title">{row.page.title}</span>
              )}
              <button
                className="row__dots"
                title="更多"
                onClick={(e) => {
                  e.stopPropagation();
                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setMenu({
                    x: r.left,
                    y: r.bottom + 4,
                    page: row.page,
                    i: row.i,
                  });
                }}
              >
                ⋯
              </button>
            </div>
          ),
        )}
      </div>

      <div className="sidebar__foot">
        <span>{pages.length} 页</span>
        <span className="sidebar__path" title={deck.root}>
          {deck.root}
        </span>
      </div>

      {menu && (
        <div
          className="menu"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="menu__item" onClick={() => { startEdit(menu.page); setMenu(null); }}>
            编辑标题
          </button>
          <button className="menu__item" onClick={() => { props.onCreate(menu.i); setMenu(null); }}>
            在此页后新建
          </button>
          <div className="menu__sep" />
          <button className="menu__item" onClick={() => { props.onReveal(menu.page); setMenu(null); }}>
            在资源管理器中显示
          </button>
          <button className="menu__item" onClick={() => { props.onExternal(menu.page); setMenu(null); }}>
            用外部编辑器打开
          </button>
          <div className="menu__sep" />
          <button
            className="menu__item menu__item--danger"
            onClick={() => { props.onDelete(menu.page); setMenu(null); }}
          >
            删除这一页
          </button>
        </div>
      )}
    </aside>
  );
}
