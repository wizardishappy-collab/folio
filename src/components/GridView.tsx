import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type { Deck } from "../lib/types";

export interface GridProps {
  deck: Deck;
  index: number;
  base: string;
  revs: Record<string, number>;
  onOpen: (i: number) => void;
}

function Thumb({
  url,
  loaded,
}: {
  url: string;
  loaded: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.15);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w > 0) setScale(w / 1600);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="gthumb" ref={ref}>
      {loaded ? (
        <iframe
          src={url}
          title="thumb"
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
          loading="lazy"
          style={{ transform: `scale(${scale})` }}
        />
      ) : (
        <div className="gthumb__skel" />
      )}
    </div>
  );
}

export default function GridView(props: GridProps) {
  const { t } = useI18n();
  const { deck, index, base, revs, onOpen } = props;
  const pages = deck.manifest.pages;

  return (
    <div className="gridview">
      <div className="gridview__head">
        <h2>{t("modeGrid")}</h2>
        <span>{t("gridSub", { n: pages.length })}</span>
      </div>
      {pages.length === 0 ? (
        <div className="empty-note">
          {t("gridEmpty1")}
          <br />
          {t("gridEmpty2")}
        </div>
      ) : (
        <div className="grid">
          {pages.map((p, i) => (
            <GridCell
              key={p.id}
              url={`${base}${p.file}?v=${revs[p.file] ?? 0}`}
              num={i + 1}
              title={p.title}
              current={i === index}
              onOpen={() => onOpen(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function GridCell({
  url,
  num,
  title,
  current,
  onOpen,
}: {
  url: string;
  num: number;
  title: string;
  current: boolean;
  onOpen: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <button
      ref={ref}
      className={`gcell${current ? " is-current" : ""}`}
      onClick={onOpen}
    >
      <Thumb url={url} loaded={show} />
      <div className="gmeta">
        <span className="gmeta__num">{String(num).padStart(2, "0")}</span>
        <span className="gmeta__title">{title}</span>
      </div>
    </button>
  );
}
