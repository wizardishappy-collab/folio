export interface Section {
  id: string;
  title: string;
  /** Parent section id; absent = top level. */
  parent?: string;
}

export interface PageEntry {
  id: string;
  file: string;
  title: string;
  section?: string;
  /** Speaker notes for the presenter drawer. */
  notes?: string;
}

export interface DeckSettings {
  showPageNumbers?: boolean;
}

/** Deck title: plain string, or bilingual object for multi-language UIs. */
export type DeckTitle = string | { zh: string; en: string };

/** Resolve a deck title for the UI language (falls back across languages). */
export function deckTitle(title: DeckTitle, lang: "zh" | "en"): string {
  if (typeof title === "string") return title;
  const primary = lang === "en" ? title.en : title.zh;
  const secondary = lang === "en" ? title.zh : title.en;
  return primary.trim() ? primary : secondary;
}

export interface Manifest {
  version: number;
  title: DeckTitle;
  description: string;
  settings?: DeckSettings;
  sections: Section[];
  pages: PageEntry[];
}

export interface Deck {
  root: string;
  manifest: Manifest;
  mtimeMs: number;
}

export type Mode = "flip" | "continuous" | "grid" | "present";

export interface RecentItem {
  path: string;
  title: string;
  openedAt: number;
}

export interface ServerInfo {
  port: number;
  base: string;
}

export interface FrameMetrics {
  t: "m";
  x: number;
  y: number;
  maxX: number;
  maxY: number;
  h: number;
  w: number;
}

export interface EdgePayload {
  t: "w";
  dir: number;
  dx: number;
  dy: number;
}

export interface ScrollPos {
  x: number;
  y: number;
}

/** Where a drag (page row or OS files) would insert in the sidebar TOC. */
export type InsertTarget =
  | { kind: "section"; key: string; sid: string | null; pos: number }
  | { kind: "page"; i: number; below: boolean };
