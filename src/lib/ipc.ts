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

export const findExampleDeck = () =>
  invoke<string | null>("find_example_deck");

export const openPath = (path: string) =>
  import("@tauri-apps/plugin-opener").then((m) => m.openPath(path));

export const revealItem = (path: string) =>
  import("@tauri-apps/plugin-opener").then((m) => m.revealItemInDir(path));

export const openUrl = (url: string) =>
  import("@tauri-apps/plugin-opener").then((m) => m.openUrl(url));
