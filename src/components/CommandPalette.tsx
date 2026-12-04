import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type { PageEntry } from "../lib/types";

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  group: "pages" | "commands";
  run: () => void;
}

export interface PaletteProps {
  pages: PageEntry[];
  actions: PaletteAction[];
  onJump: (index: number) => void;
  onClose: () => void;
}

interface Item {
  key: string;
  label: string;
  hint?: string;
  group: string;
  run: () => void;
}

export default function CommandPalette({
  pages,
  actions,
  onJump,
  onClose,
}: PaletteProps) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    const needle = q.trim().toLowerCase();
    const match = (s: string) => !needle || s.toLowerCase().includes(needle);
    const out: Item[] = [];
    for (const a of actions) {
      if (match(a.label)) {
        out.push({
          key: `a:${a.id}`,
          label: a.label,
          hint: a.hint,
          group: t("groupCommands"),
          run: a.run,
        });
      }
    }
    pages.forEach((p, i) => {
      if (match(p.title) || match(p.file)) {
        out.push({
          key: `p:${p.file}`,
          label: p.title,
          hint: `#${i + 1}`,
          group: t("groupPages"),
          run: () => onJump(i),
        });
      }
    });
    return out;
  }, [q, actions, pages, onJump, t]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setSel(0);
  }, [q]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(".palette__item.is-sel");
    el?.scrollIntoView({ block: "nearest" });
  }, [sel, items]);

  const commit = (i: number) => {
    const item = items[i];
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      commit(sel);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  let lastGroup = "";

  return (
    <div className="scrim scrim--palette" onMouseDown={onClose}>
      <div
        className="palette"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <input
          ref={inputRef}
          className="palette__input"
          placeholder={t("palettePlaceholder")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="palette__list" ref={listRef}>
          {items.length === 0 && (
            <div className="palette__empty">{t("paletteNoResults")}</div>
          )}
          {items.map((it, i) => {
            const showGroup = it.group !== lastGroup;
            lastGroup = it.group;
            return (
              <div key={it.key}>
                {showGroup && (
                  <div className="palette__group">{it.group}</div>
                )}
                <div
                  className={`palette__item${i === sel ? " is-sel" : ""}`}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => commit(i)}
                >
                  <span className="palette__label">{it.label}</span>
                  {it.hint && <span className="palette__hint">{it.hint}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
