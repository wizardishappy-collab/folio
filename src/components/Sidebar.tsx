import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type {
  Deck,
  InsertTarget,
  PageEntry,
  Section,
} from "../lib/types";

export interface SidebarProps {
  deck: Deck;
  index: number;
  pageNumbers: boolean;
  insertTarget: InsertTarget | null;
  dropOver?: boolean;
  agentTouched?: ReadonlySet<string>;
  onSelect: (i: number) => void;
  onRename: (file: string, title: string) => Promise<void>;
  onMove: (from: number, to: number, section: string | null) => void;
  onCreate: (after: number) => void;
  onCreateSubSection: (parentId: string) => void;
  onDelete: (page: PageEntry) => void;
  onReveal: (page: PageEntry) => void;
  onExternal: (page: PageEntry) => void;
}

type Row =
  | {
      kind: "section";
      title: string;
      key: string;
      depth: number;
      pos: number;
      sid?: string;
    }
  | { kind: "page"; page: PageEntry; i: number; depth: number };

type MenuState =
  | { kind: "page"; x: number; y: number; page: PageEntry; i: number }
  | { kind: "section"; x: number; y: number; sid: string };

export default function Sidebar(props: SidebarProps) {
  const { t } = useI18n();
  const { deck, index, onSelect, pageNumbers, insertTarget } = props;
  const pages = deck.manifest.pages;
  const sections = deck.manifest.sections;

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<MenuState | null>(null);
  const dragFrom = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  /** Local drop target for dragging existing pages; independent of the
   *  App-level state used for external file drops, so the two never collide. */
  const [dragTarget, setDragTarget] = useState<InsertTarget | null>(null);
  const dropTarget = dragTarget ?? insertTarget;

  const sectionById = new Map(sections.map((s) => [s.id, s]));
  const chainOf = (id: string): Section[] => {
    const chain: Section[] = [];
    let cur = sectionById.get(id);
    let guard = 0;
    while (cur && guard++ < 16) {
      chain.unshift(cur);
      cur = cur.parent ? sectionById.get(cur.parent) : undefined;
    }
    return chain;
  };

  /* ---- rows: section headers derived from page order ---- */
  const rows: Row[] = [];
  let last: string | null | undefined = undefined;
  let lastChain: Section[] = [];
  pages.forEach((p, i) => {
    const sec = p.section ?? null;
    if (sections.length > 0 && sec !== last) {
      if (sec == null) {
        rows.push({
          kind: "section",
          title: t("ungrouped"),
          key: `${i}-sec`,
          depth: 0,
          pos: i,
        });
        lastChain = [];
      } else {
        const chain = chainOf(sec);
        let common = 0;
        while (
          common < chain.length &&
          common < lastChain.length &&
          lastChain[common].id === chain[common].id
        ) {
          common++;
        }
        for (let k = common; k < chain.length; k++) {
          rows.push({
            kind: "section",
            title: chain[k].title,
            key: `${i}-s${k}`,
            depth: k,
            pos: i,
            sid: chain[k].id,
          });
        }
        lastChain = chain;
      }
      last = sec;
    }
    const depth = sec && sections.length > 0 ? chainOf(sec).length : 0;
    rows.push({ kind: "page", page: p, i, depth });
  });

  /* ---- render sections that no page references yet (new/empty) ---- */
  const lastAt = new Map<string, number>();
  rows.forEach((r, ri) => {
    if (r.kind === "page" && r.page.section) {
      for (const s of chainOf(r.page.section)) lastAt.set(s.id, ri);
    }
  });
  const chainDepth = (id: string) => Math.max(0, chainOf(id).length - 1);
  const empty = sections.filter((s) => !lastAt.has(s.id));
  empty.sort((a, b) => chainDepth(a.id) - chainDepth(b.id));
  for (const s of empty) {
    const parentIdx =
      s.parent && sectionById.has(s.parent) ? lastAt.get(s.parent) : undefined;
    const depth = chainDepth(s.id);
    const key = `empty-${s.id}`;
    if (parentIdx != null && parentIdx < rows.length) {
      const anchor = rows[parentIdx];
      const pos = anchor.kind === "page" ? anchor.i + 1 : anchor.pos;
      rows.splice(parentIdx + 1, 0, {
        kind: "section",
        title: s.title,
        key,
        depth,
        pos,
        sid: s.id,
      });
      lastAt.forEach((v, k) => {
        if (v > parentIdx) lastAt.set(k, v + 1);
      });
      lastAt.set(s.id, parentIdx + 1);
    } else {
      rows.push({
        kind: "section",
        title: s.title,
        key,
        depth,
        pos: pages.length,
        sid: s.id,
      });
      lastAt.set(s.id, rows.length - 1);
    }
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
    const title = draft.trim();
    if (!title) return;
    const p = pages.find((x) => x.file === file);
    if (p && p.title !== title) await props.onRename(file, title);
  };

  const commitDrop = () => {
    const from = dragFrom.current;
    const target = dropTarget;
    dragFrom.current = null;
    setDragTarget(null);
    if (from == null || !target) return;
    if (from >= pages.length) return;

    if (target.kind === "section") {
      let to = target.pos;
      if (from < to) to -= 1;
      props.onMove(from, to, target.sid ?? null);
      return;
    }

    const dest = pages[target.i];
    if (!dest) return;
    let to = target.below ? target.i + 1 : target.i;
    if (from < to) to -= 1;
    const sec = dest.section ?? null;
    if (to === from && sec === (pages[from].section ?? null)) return;
    props.onMove(from, to, sec);
  };

  const overRow = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const below = e.clientY > r.top + r.height / 2;
    setDragTarget({ kind: "page", i, below });
  };

  const overSection = (e: React.DragEvent, row: Extract<Row, { kind: "section" }>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragTarget({
      kind: "section",
      key: row.key,
      sid: row.sid ?? null,
      pos: row.pos,
    });
  };

  return (
    <aside className={`sidebar${props.dropOver ? " is-drop-zone" : ""}`}>
      <div className="sidebar__head">
        <span className="sidebar__title">{t("toc")}</span>
        <button
          className="ibtn"
          title={t("newPageAfter")}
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
            {t("emptyDeck")}
            <br />
            {t("emptyDeckHint")}
          </div>
        )}
        {rows.map((row) =>
          row.kind === "section" ? (
            <div
              className={`section-label${
                dropTarget?.kind === "section" &&
                dropTarget.key === row.key
                  ? " is-dragover"
                  : ""
              }`}
              key={row.key}
              data-drop-kind="section"
              data-key={row.key}
              data-sid={row.sid ?? ""}
              data-pos={row.pos}
              style={{ paddingLeft: 6 + row.depth * 12 }}
              onDragOver={(e) => overSection(e, row)}
              onDrop={(e) => {
                e.preventDefault();
                commitDrop();
              }}
              onContextMenu={(e) => {
                if (!row.sid) return;
                e.preventDefault();
                setMenu({
                  kind: "section",
                  x: e.clientX,
                  y: e.clientY,
                  sid: row.sid,
                });
              }}
            >
              <span className="section-label__text">{row.title}</span>
              {row.sid && (
                <button
                  className="section-label__add"
                  title={t("newSubsection")}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onCreateSubSection(row.sid!);
                  }}
                >
                  +
                </button>
              )}
            </div>
          ) : (
            <div
              key={row.page.id}
              className={[
                "row",
                row.i === index ? "is-active" : "",
                dropTarget?.kind === "page" &&
                  dropTarget.i === row.i &&
                  dropTarget.below
                  ? "is-dragover-below"
                  : "",
                dropTarget?.kind === "page" &&
                  dropTarget.i === row.i &&
                  !dropTarget.below
                  ? "is-dragover"
                  : "",
                dragFrom.current === row.i ? "is-dragging" : "",
                props.agentTouched?.has(row.page.file) ? "is-agent" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{ paddingLeft: 9 + row.depth * 10 }}
              data-drop-kind="page"
              data-i={row.i}
              draggable={editing !== row.page.file}
              onClick={() => onSelect(row.i)}
              onDoubleClick={() => startEdit(row.page)}
              onContextMenu={(e) => {
                e.preventDefault();
                setMenu({
                  kind: "page",
                  x: e.clientX,
                  y: e.clientY,
                  page: row.page,
                  i: row.i,
                });
              }}
              onDragStart={(e) => {
                dragFrom.current = row.i;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(row.i));
              }}
              onDragOver={(e) => overRow(e, row.i)}
              onDrop={(e) => {
                e.preventDefault();
                commitDrop();
              }}
              onDragEnd={() => {
                dragFrom.current = null;
                setDragTarget(null);
              }}
            >
              {pageNumbers && (
                <span className="row__num">
                  {String(row.i + 1).padStart(2, "0")}
                </span>
              )}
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
              {row.page.notes && row.page.notes.trim() && (
                <span
                  className="row__notes"
                  title={t("notesLabel")}
                  onClick={(e) => e.stopPropagation()}
                >
                  <svg viewBox="0 0 24 24">
                    <path d="M6 4h9l3 3v13H6z" />
                    <path d="M9 11h6M9 15h4" />
                  </svg>
                </span>
              )}
              <button
                className="row__dots"
                title={t("more")}
                onClick={(e) => {
                  e.stopPropagation();
                  const r = (
                    e.currentTarget as HTMLElement
                  ).getBoundingClientRect();
                  setMenu({
                    kind: "page",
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
        <span>{t("pagesCount", { n: pages.length })}</span>
        <span className="sidebar__path" title={deck.root}>
          {deck.root}
        </span>
      </div>

      {menu?.kind === "page" && (
        <div
          className="menu menu--context"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="menu__item"
            onClick={() => {
              startEdit(menu.page);
              setMenu(null);
            }}
          >
            {t("editTitle")}
          </button>
          <button
            className="menu__item"
            onClick={() => {
              props.onCreate(menu.i);
              setMenu(null);
            }}
          >
            {t("newAfterHere")}
          </button>
          <div className="menu__sep" />
          <button
            className="menu__item"
            onClick={() => {
              props.onReveal(menu.page);
              setMenu(null);
            }}
          >
            {t("reveal")}
          </button>
          <button
            className="menu__item"
            onClick={() => {
              props.onExternal(menu.page);
              setMenu(null);
            }}
          >
            {t("openExternal")}
          </button>
          <div className="menu__sep" />
          <button
            className="menu__item menu__item--danger"
            onClick={() => {
              props.onDelete(menu.page);
              setMenu(null);
            }}
          >
            {t("deletePage")}
          </button>
        </div>
      )}

      {menu?.kind === "section" && (
        <div
          className="menu menu--context"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="menu__item"
            onClick={() => {
              props.onCreateSubSection(menu.sid);
              setMenu(null);
            }}
          >
            {t("newSubsection")}
          </button>
        </div>
      )}
    </aside>
  );
}
