import { useEffect, useMemo, useRef, useState } from "react";
import PageFrame from "./PageFrame";
import type { Deck, EdgePayload, FrameMetrics, ScrollPos } from "../lib/types";
import type { MutableRefObject } from "react";

export interface StageProps {
  deck: Deck;
  index: number;
  base: string;
  revs: Record<string, number>;
  scrollMem: MutableRefObject<Map<string, ScrollPos>>;
  present: boolean;
  onGoto: (i: number, dir: number) => void;
  onLink: (href: string) => void;
  onEsc?: () => void;
}

type Role = "live" | "out" | "preload";

export default function Stage(props: StageProps) {
  const { deck, index, base, revs, scrollMem, present, onGoto, onLink, onEsc } =
    props;
  const pages = deck.manifest.pages;

  const [outgoing, setOutgoing] = useState<{ i: number; dir: number } | null>(
    null,
  );
  const [animDir, setAnimDir] = useState(0);
  const [preloads, setPreloads] = useState<number[]>([]);

  const lock = useRef(0);
  const acc = useRef({ sum: 0, t: 0 });
  const prevIndex = useRef(index);

  useEffect(() => {
    const prev = prevIndex.current;
    if (prev === index) return;
    const dir = index > prev ? 1 : -1;
    setOutgoing({ i: prev, dir });
    setAnimDir(dir);
    lock.current = performance.now() + 380;
    prevIndex.current = index;
  }, [index]);

  useEffect(() => {
    if (!outgoing) return;
    const t = window.setTimeout(() => setOutgoing(null), 360);
    return () => window.clearTimeout(t);
  }, [outgoing]);

  useEffect(() => {
    if (!animDir) return;
    const t = window.setTimeout(() => setAnimDir(0), 420);
    return () => window.clearTimeout(t);
  }, [animDir]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const ids = [index - 1, index + 1].filter(
        (i) => i >= 0 && i < pages.length,
      );
      setPreloads((old) =>
        old.length === ids.length && old.every((v, k) => v === ids[k])
          ? old
          : ids,
      );
    }, 340);
    return () => window.clearTimeout(t);
  }, [index, pages.length]);

  const handleEdge = (e: EdgePayload) => {
    const now = performance.now();
    if (now - acc.current.t > 170) acc.current.sum = 0;
    acc.current.t = now;
    const delta = Math.abs(e.dy) >= Math.abs(e.dx) ? e.dy : e.dx;
    acc.current.sum += delta;
    if (now < lock.current) return;
    if (Math.abs(acc.current.sum) >= 72) {
      const dir = acc.current.sum > 0 ? 1 : -1;
      acc.current.sum = 0;
      lock.current = now + 340;
      onGoto(index + dir, dir);
    }
  };

  const frames = useMemo(() => {
    const map = new Map<number, Role>();
    if (outgoing && outgoing.i !== index && outgoing.i < pages.length) {
      map.set(outgoing.i, "out");
    }
    for (const i of preloads) {
      if (i !== index && i < pages.length && !map.has(i)) map.set(i, "preload");
    }
    map.set(index, "live");
    const list: { i: number; role: Role }[] = [];
    for (const [i, role] of map) list.push({ i, role });
    list.sort((a, b) => {
      const rank = (r: Role) => (r === "out" ? 0 : r === "live" ? 1 : 2);
      return rank(a.role) - rank(b.role);
    });
    return list;
  }, [index, outgoing, preloads, pages.length]);

  return (
    <div
      className={`stage${present ? " is-pinned" : ""}`}
      onWheel={(e) =>
        handleEdge({ t: "w", dir: e.deltaY > 0 ? 1 : -1, dx: e.deltaX, dy: e.deltaY })
      }
    >
      <div className="stage__pages">
        {frames.map(({ i, role }) => {
          const page = pages[i];
          if (!page) return null;
          let variant = "frame";
          if (role === "preload") variant = "frame frame--preload";
          else if (role === "out" && outgoing) {
            variant = `frame frame--out-${outgoing.dir > 0 ? "next" : "prev"}`;
          } else if (animDir !== 0) {
            variant = `frame frame--in-${animDir > 0 ? "next" : "prev"}`;
          }
          return (
            <PageFrame
              key={`${page.id}:${revs[page.file] ?? 0}`}
              url={`${base}${page.file}?v=${revs[page.file] ?? 0}`}
              num={i + 1}
              active={role === "live"}
              variant={variant}
              scrollKey={page.file}
              scrollMem={scrollMem}
              onEdge={handleEdge}
              onLink={onLink}
              onEsc={onEsc}
              onMetrics={(m: FrameMetrics) => {
                if (role === "live" && scrollMem && page.file) {
                  scrollMem.current.set(page.file, { x: m.x, y: m.y });
                }
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
