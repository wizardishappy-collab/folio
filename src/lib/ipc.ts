import { invoke } from "@tauri-apps/api/core";
import type { Deck, Manifest, ServerInfo } from "./types";

export const serverInfo = () => invoke<ServerInfo>("server_info");

export const openDeck = (path: string) => invoke<Deck>("open_deck", { path });

export const closeDeck = () => invoke<void>("close_deck");

export const reloadDeck = () => invoke<Deck>("reload_deck");

export const saveManifest = (manifest: Manifest) =>
  invoke<number>("save_manifest_cmd", { manifest });

export const readPage = (file: string) => invoke<string>("read_page", { file });

export const writePage = (file: string, content: string) =>
  invoke<number>("write_page", { file, content });

export const createPage = (title: string, template: string, after: number) =>
  invoke<[Manifest, string]>("create_page", { title, template, after });

export const deletePage = (file: string) =>
  invoke<Manifest>("delete_page", { file });

export const replacePage = (source: string, file: string) =>
  invoke<string>("replace_page", { source, file });

export const importPages = (sources: string[]) =>
  invoke<[Manifest, number]>("import_pages", { sources });

export interface PathInfo {
  path: string;
  isDir: boolean;
  hasDeck: boolean;
  isHtml: boolean;
}

export const inspectPaths = (paths: string[]) =>
  invoke<PathInfo[]>("inspect_paths", { paths });

export const printViewUrl = () => invoke<string>("print_view_url");

export const exportZip = (dest: string) => invoke<number>("export_zip", { dest });

/** Save a pasted image into the deck's assets/ folder; returns its relative path. */
export const saveAsset = (name: string, data: string) =>
  invoke<string>("save_asset", { name, data });

/** Create a starter deck inside `parent`; returns the new deck folder path. */
export const createDeck = (parent: string) => invoke<string>("create_deck", { parent });

export const findExampleDeck = (lang: string) =>
  invoke<string | null>("find_example_deck", { lang });

export const openPath = (path: string) =>
  import("@tauri-apps/plugin-opener").then((m) => m.openPath(path));

export const revealItem = (path: string) =>
  import("@tauri-apps/plugin-opener").then((m) => m.revealItemInDir(path));

export const openUrl = (url: string) =>
  import("@tauri-apps/plugin-opener").then((m) => m.openUrl(url));

/* ---------- agent bridge ---------- */

export interface AgentHttpResp {
  status: number;
  body: string;
}

export const agentHttp = (opts: {
  url: string;
  method: string;
  headers?: [string, string][];
  body?: string;
  timeoutMs?: number;
}) => invoke<AgentHttpResp>("agent_http", opts);

/** Ensure a headless opencode server; returns its base URL. */
export const opencodeStart = () => invoke<string>("agent_opencode_start");
export const opencodeStatus = () => invoke<string | null>("agent_opencode_status");
export const opencodeStop = () => invoke<void>("agent_opencode_stop");
