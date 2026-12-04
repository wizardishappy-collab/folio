/** Agent integration settings, persisted in localStorage. */

export type AgentMode = "opencode" | "api";

export interface AgentSettings {
  mode: AgentMode;
  /** opencode base URL; empty = auto-discover / spawn a local server. */
  opencodeUrl: string;
  /** Password printed by `opencode serve` (v2 requires Basic auth). */
  opencodePassword: string;
  /** OpenAI-compatible base URL, e.g. https://api.openai.com/v1 */
  baseUrl: string;
  apiKey: string;
  model: string;
}

const KEY = "folio.agent.settings";

export const defaultAgentSettings: AgentSettings = {
  mode: "opencode",
  opencodeUrl: "",
  opencodePassword: "",
  baseUrl: "",
  apiKey: "",
  model: "",
};

export function loadAgentSettings(): AgentSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaultAgentSettings };
    const v = JSON.parse(raw) as Partial<AgentSettings>;
    return { ...defaultAgentSettings, ...v };
  } catch {
    return { ...defaultAgentSettings };
  }
}

export function saveAgentSettings(s: AgentSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

/** opencode session ids keyed by deck root (conversation continuity). */
const SESSIONS_KEY = "folio.agent.sessions";
/** Dedicated opencode session for editor selection transforms. */
export const XF_SESSION_KEY = "folio.agent.xf";

export function loadSessionMap(key: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === "object" ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveSessionMap(key: string, map: Record<string, string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function loadOcSessions(): Record<string, string> {
  return loadSessionMap(SESSIONS_KEY);
}

export function saveOcSessions(map: Record<string, string>): void {
  saveSessionMap(SESSIONS_KEY, map);
}
