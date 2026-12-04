import { useEffect, useMemo, useRef, useState } from "react";
import PageFrame from "./PageFrame";
import type { Deck, EdgePayload, ScrollPos } from "../lib/types";
import type { MutableRefObject } from "react";

export interface ContinuousProps {
  deck: Deck;
  index: number;
  base: string;
  revs: Record<string, number>;
  scrollMem: MutableRefObject<Map<string, ScrollPos>>;
  onIndex: (i: number) => void;
  onLink: (href: string) => void;
  onEsc?: () => void;
}

const DEFAULT_H = 720;
const MARGIN = 4;

export default function ContinuousView(props: ContinuousProps) {
  const { deck, index, base, revs, scrollMem, onIndex, onLink, onEsc } = props;
  const pages = deck.manifest.pages;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const ratios = useRef(new Map<string, number>());
  const activeRef = useRef(index);

  const mounted = useMemo(() => {
    const set = new Set<number>();
    const from = Math.max(0, index - MARGIN);
    const to = Math.min(pages.length - 1, index + MARGIN);
    for (let i = from; i <= to; i++) set.add(i);
    return set;
  }, [index, pages.length]);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root || pages.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          const key = el.dataset.key ?? "";
          ratios.current.set(key, e.isIntersecting ? e.intersectionRatio : 0);
        }
        let bestKey: string | null = null;
        let bestRatio = -1;
        ratios.current.forEach((v, k) => {
          if (v > bestRatio) {
            bestRatio = v;
            bestKey = k;
          }
        });
        if (bestKey) {
          const idx = pages.findIndex((p) => p.id === bestKey);
          if (idx >= 0 && idx !== activeRef.current) {
            activeRef.current = idx;
            onIndex(idx);
          }
        }
      },
      { root, threshold: [0, 0.15, 0.4, 0.7, 1] },
    );
    root.querySelectorAll<HTMLElement>(".cpage").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pages, onIndex, mounted]);

  const handleEdge = (e: EdgePayload) => {
    const el = scrollRef.current;
    if (!el) return;
    const dy = Math.abs(e.dy) > 0 ? e.dy : e.dir * 340;
    el.scrollBy({ top: dy, left: e.dx, behavior: "auto" });
  };

  return (
    <div className="cview" ref={scrollRef}>
      <div className="cview__inner">
        {pages.map((p, i) => {
          const h = heights[p.id] ?? DEFAULT_H;
          const show = mounted.has(i);
          return (
            <div
              key={p.id}
              data-key={p.id}
              className={`cpage${i === index ? " is-active" : ""}`}
              style={{ height: show ? h : DEFAULT_H }}
            >
              {show ? (
                <PageFrame
                  url={`${base}${p.file}?v=${revs[p.file] ?? 0}`}
                  num={i + 1}
                  active={i === index}
                  variant="frame frame--plain"
                  scrollKey={p.file}
                  scrollMem={scrollMem}
                  onEdge={handleEdge}
                  onLink={onLink}
                  onEsc={onEsc}
                  onMetrics={(m) => {
                    setHeights((prev) =>
                      prev[p.id] === m.h
                        ? prev
                        : { ...prev, [p.id]: Math.max(240, m.h) },
                    );
                  }}
                />
              ) : (
                <div className="cpage__fallback">
                  {String(i + 1).padStart(2, "0")} · {p.title}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
