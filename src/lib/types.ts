export interface Section {
  id: string;
  title: string;
}

export interface PageEntry {
  id: string;
  file: string;
  title: string;
  section?: string;
}

export interface Manifest {
  version: number;
  title: string;
  description: string;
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
