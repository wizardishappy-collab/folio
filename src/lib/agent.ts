/**
 * Folio agent engine.
 *
 * Two backends:
 *  - "opencode": talks to a local `opencode serve` over its HTTP API; the
 *    agent edits files in the deck folder directly and the file watcher
 *    hot-reloads the UI.
 *  - "api": direct OpenAI-compatible chat completions with a tool loop
 *    executed locally (all network I/O goes through the Rust `agent_http`
 *    proxy to avoid webview CORS/TLS limits).
 */
import * as api from "./ipc";
import {
  loadOcSessions,
  loadSessionMap,
  saveOcSessions,
  saveSessionMap,
  XF_SESSION_KEY,
  type AgentSettings,
} from "./agentSettings";
import type { Deck, Manifest, PageEntry, Section } from "./types";

export type AgentRole = "user" | "assistant" | "error" | "status";

export interface AgentMsg {
  id: string;
  role: AgentRole;
  text: string;
  time: number;
}

export interface AgentHost {
  getDeck(): Deck | null;
  /** Persist a manifest built by the engine and refresh app state. */
  persist(m: Manifest): Promise<void>;
  /** Adopt a manifest that Rust already saved (state refresh only). */
  adopt(m: Manifest): void;
  /** A file the agent modified — refresh its view + highlight it. */
  markTouched(file: string): void;
}

export interface RunOpts {
  settings: AgentSettings;
  host: AgentHost;
  /** Prior chat turns (direct-API conversation history). */
  history: AgentMsg[];
  userText: string;
  lang: "zh" | "en";
  currentPageIndex: number;
  signal: AbortSignal;
  onStatus(text: string): void;
}

export interface RunResult {
  reply: string;
  isError: boolean;
}

export const newMsg = (role: AgentRole, text: string): AgentMsg => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  role,
  text,
  time: Date.now(),
});

/* ------------------------------------------------------------------ */
/* context                                                             */
/* ------------------------------------------------------------------ */

export function deckStructure(deck: Deck): string {
  const m = deck.manifest;
  const sec = new Map(m.sections.map((s) => [s.id, s]));
  const lines: string[] = [];
  lines.push(`Sections (${m.sections.length}):`);
  if (m.sections.length === 0) lines.push("  (none)");
  for (const s of m.sections) {
    const parent = s.parent ? sec.get(s.parent)?.title ?? s.parent : null;
    lines.push(`  - ${s.id}: ${s.title}${parent ? ` (under ${parent})` : ""}`);
  }
  lines.push(`Pages (${m.pages.length}):`);
  m.pages.forEach((p, i) => {
    const s = p.section ? sec.get(p.section)?.title ?? p.section : "";
    lines.push(
      `  ${i + 1}. ${p.title}${s ? ` [${s}]` : ""} — ${p.file}${p.notes ? " (has notes)" : ""}`,
    );
  });
  return lines.join("\n");
}

async function currentPageHtml(
  deck: Deck,
  index: number,
): Promise<{ page: PageEntry | null; html: string }> {
  const page = deck.manifest.pages[index] ?? null;
  if (!page) return { page: null, html: "" };
  try {
    const raw = await api.readPage(page.file);
    return { page, html: raw.length > 7000 ? raw.slice(0, 7000) + "\n…" : raw };
  } catch {
    return { page, html: "" };
  }
}

function systemPrompt(
  deck: Deck,
  lang: "zh" | "en",
  index: number,
  html: string,
  page: PageEntry | null,
): string {
  const title = resolveTitle(deck, lang);
  const rules =
    lang === "zh"
      ? [
          "你是 Folio 智能体，内嵌于 Folio——一个把文件夹里的 HTML 当幻灯片翻页浏览的应用。",
          "工作目录就是当前文稿文件夹。文稿格式：",
          "- deck.json：{version, title, description?, sections[{id,title,parent?}], pages[{id,file,title,section?,notes?}]}",
          "- 每页是一个独立 HTML 文件（pages[].file 为相对路径），资源文件与页面同级存放。",
          "规则：",
          "1. 始终用中文回复。",
          "2. 修改文稿时直接编辑文件（保持 HTML 自包含：内联 CSS/JS 可用；动画优先 CSS @keyframes / Web Animations API；不引入外部网络依赖）。",
          "3. 保留 doctype/html/head/body 结构，页面按全视口展示（适配 16:9）。",
          "4. 文件保存后应用会自动热重载，无需通知用户刷新。",
          "5. 只在需要时读写文件，回复末尾简要说明改了什么。",
        ]
      : [
          "You are Folio Agent, built into Folio — an app that presents HTML files in a folder as a slide deck.",
          "The working directory is the current deck folder. Deck format:",
          "- deck.json: {version, title, description?, sections[{id,title,parent?}], pages[{id,file,title,section?,notes?}]}",
          "- Each page is a standalone HTML file (relative path in pages[].file); assets sit next to it.",
          "Rules:",
          "1. Always reply in English.",
          "2. To change the deck, edit files directly (keep HTML self-contained: inline CSS/JS OK; prefer CSS @keyframes / Web Animations API for animations; no external network deps).",
          "3. Preserve doctype/html/head/body structure; pages render full-viewport (16:9 friendly).",
          "4. The app hot-reloads automatically after saves — no need to tell the user to refresh.",
          "5. Read/write files only as needed; end with a short summary of what changed.",
        ].join("\n");
  const ctx = [
    `Deck: ${title}`,
    `Root: ${deck.root}`,
    deckStructure(deck),
    page
      ? `Current page #${index + 1}: ${page.title} (${page.file})\n--- current page HTML ---\n${html || "(empty)"}\n--- end ---`
      : "Current page: (none)",
  ].join("\n\n");
  return `${rules}\n\n${ctx}`;
}

function resolveTitle(deck: Deck, lang: "zh" | "en"): string {
  const t = deck.manifest.title;
  if (typeof t === "string") return t;
  const primary = lang === "en" ? t.en : t.zh;
  const secondary = lang === "en" ? t.zh : t.en;
  return primary.trim() || secondary.trim() || "(untitled)";
}

/* ------------------------------------------------------------------ */
/* run entry                                                           */
/* ------------------------------------------------------------------ */

export async function runAgent(opts: RunOpts): Promise<RunResult> {
  const deck = opts.host.getDeck();
  if (!deck) return { reply: "no deck", isError: true };
  const { page, html } = await currentPageHtml(deck, opts.currentPageIndex);

  if (opts.settings.mode === "opencode") {
    return runOpencode(opts, deck, page, html);
  }
  return runDirect(opts, deck, page, html);
}

/* ------------------------------------------------------------------ */
/* opencode backend                                                    */
/* ------------------------------------------------------------------ */

const promptShape = new Map<string, "new" | "legacy">();
/** User-supplied password for an external opencode server, keyed by base. */
const ocPasswords = new Map<string, string>();

function applyOcPassword(base: string, password: string): void {
  const key = base.replace(/\/+$/, "");
  const pw = password.trim();
  if (pw) ocPasswords.set(key, pw);
  else ocPasswords.delete(key);
}

function basicAuth(base: string): [string, string][] {
  const pw = ocPasswords.get(base.replace(/\/+$/, ""));
  if (!pw) return [];
  // btoa handles the ASCII passwords printed by `opencode serve`; fall back
  // to UTF-8 safe encoding for anything else.
  const raw = `opencode:${pw}`;
  let encoded: string;
  try {
    encoded = btoa(raw);
  } catch {
    encoded = btoa(
      Array.from(new TextEncoder().encode(raw), (b) =>
        String.fromCharCode(b),
      ).join(""),
    );
  }
  return [["authorization", `Basic ${encoded}`]];
}

/** Turn a failed opencode response into an actionable message. */
function ocError(
  action: string,
  status: number,
  body: string,
  lang: "zh" | "en",
): string {
  const raw = `${status}${body ? ` ${body}` : ""}`;
  const zh = lang === "zh";
  if (status === 401 || status === 403) {
    return zh
      ? "opencode 需要认证（v2 服务会给随机口令）。请重启 Folio 让它自动启动服务，或在设置中填写 opencode 密码。"
      : "opencode requires authentication (v2 servers print a random password). Restart Folio so it can start its own server, or fill in the password in settings.";
  }
  if (/no such table|SQLiteError|database/i.test(body)) {
    return zh
      ? `opencode 数据库异常（${raw}）。请重启 opencode 服务后重试，或改用「直连 API」模式。`
      : `opencode database error (${raw}). Restart the opencode service, or switch to direct API mode.`;
  }
  if (/model.*unavailable|unavailable.*model|no model/i.test(body)) {
    return zh
      ? `模型不可用（${raw}）。请在 opencode 配置里选择一个可用模型。`
      : `Model is unavailable (${raw}). Pick an available model in your opencode config.`;
  }
  return `${action}: ${raw}`;
}

async function ocHttp(
  base: string,
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = 30_000,
): Promise<api.AgentHttpResp> {
  const url = base.replace(/\/+$/, "") + path;
  const headers: [string, string][] = [
    ["content-type", "application/json"],
    ...basicAuth(base),
  ];
  return api.agentHttp({
    url,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    timeoutMs,
  });
}

async function ocCreateSession(
  base: string,
  deckRoot: string,
  lang: "zh" | "en",
): Promise<string> {
  const resp = await ocHttp(base, "POST", "/api/session", {
    location: { directory: toFsPath(deckRoot) },
    permissions: [{ action: "*", resource: "*", effect: "allow" }],
  });
  if (resp.status !== 200) {
    throw new Error(
      ocError(
        lang === "zh" ? "opencode 建会话失败" : "opencode session create failed",
        resp.status,
        resp.body,
        lang,
      ),
    );
  }
  const data = JSON.parse(resp.body) as { data?: { id?: string } };
  const id = data.data?.id;
  if (!id) throw new Error("opencode session create: missing id");
  return id;
}

function toFsPath(root: string): string {
  // Deck roots are stored with forward slashes; Windows APIs accept them,
  // but normalize back for opencode's location matching.
  return root.replace(/\//g, "\\");
}

async function ocPrompt(
  base: string,
  sid: string,
  text: string,
  lang: "zh" | "en",
): Promise<void> {
  const cached = promptShape.get(base) ?? "new";
  const shapes: ("new" | "legacy")[] =
    cached === "new" ? ["new", "legacy"] : ["legacy", "new"];
  let last = { status: 0, body: "" };
  for (const shape of shapes) {
    const payload =
      shape === "new" ? { text } : { prompt: { text } };
    const resp = await ocHttp(
      base,
      "POST",
      `/api/session/${sid}/prompt`,
      payload,
    );
    if (resp.status >= 200 && resp.status < 300) {
      promptShape.set(base, shape);
      return;
    }
    last = { status: resp.status, body: resp.body };
    // Only shape-compat falls back on client errors; anything else is fatal.
    if (resp.status < 400 || resp.status >= 500) break;
  }
  throw new Error(
    ocError(
      lang === "zh" ? "opencode 发送失败" : "opencode prompt failed",
      last.status,
      last.body,
      lang,
    ),
  );
}

async function ocWait(
  base: string,
  sid: string,
  signal: AbortSignal,
): Promise<void> {
  const wait = ocHttp(
    base,
    "POST",
    `/api/experimental/session/${sid}/wait`,
    {},
    300_000,
  );
  try {
    await withAbort(wait, signal);
  } catch (e) {
    if (signal.aborted) {
      // best effort: stop the agent server-side
      void ocHttp(base, "POST", `/api/session/${sid}/interrupt`).catch(
        () => undefined,
      );
    }
    throw e;
  }
}

function withAbort<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("aborted", "AbortError"));
      return;
    }
    const onAbort = () =>
      reject(new DOMException("aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(resolve, reject).finally(() =>
      signal.removeEventListener("abort", onAbort),
    );
  });
}

function extractAssistantText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (!part || typeof part !== "object") return "";
        const p = part as Record<string, unknown>;
        if (typeof p.text === "string") return p.text;
        if (p.type === "text" && typeof p.text === "string") return p.text;
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  if (content && typeof content === "object") {
    const t = (content as Record<string, unknown>).text;
    if (typeof t === "string") return t;
  }
  return "";
}

async function runOpencode(
  opts: RunOpts,
  deck: Deck,
  page: PageEntry | null,
  html: string,
): Promise<RunResult> {
  const { settings, signal, lang } = opts;
  opts.onStatus("opencode");
  const base =
    settings.opencodeUrl.trim() || (await api.opencodeStart());
  applyOcPassword(base, settings.opencodePassword);

  const root = deck.root;
  const sessions = loadOcSessions();
  let sid: string | undefined = sessions[root];
  let isFirst = false;
  if (sid) {
    // verify the session still exists on this server
    const check = await ocHttp(base, "GET", `/api/session/${sid}`).catch(
      () => null,
    );
    if (!check || check.status !== 200) {
      sid = undefined;
    }
  }
  if (!sid) {
    sid = await ocCreateSession(base, root, lang);
    sessions[root] = sid;
    saveOcSessions(sessions);
    isFirst = true;
  }

  let text = opts.userText;
  if (isFirst) {
    const sys = systemPrompt(deck, lang, opts.currentPageIndex, html, page);
    text = `${sys}\n\n---\nUser request: ${opts.userText}`;
  }

  await ocPrompt(base, sid, text, lang);
  opts.onStatus("waiting");
  await ocWait(base, sid, signal);

  const resp = await ocHttp(
    base,
    "GET",
    `/api/session/${sid}/message?order=desc&limit=8`,
  );
  if (resp.status !== 200) {
    throw new Error(
      ocError(
        lang === "zh" ? "opencode 读取消息失败" : "opencode messages failed",
        resp.status,
        resp.body,
        lang,
      ),
    );
  }
  const data = JSON.parse(resp.body) as {
    data?: Array<Record<string, unknown>>;
  };
  const assistant = (data.data ?? []).find(
    (m) => m.type === "assistant",
  ) as
    | {
        content?: unknown;
        finish?: string;
        error?: { message?: string } | null;
      }
    | undefined;

  if (!assistant) {
    return {
      reply:
        lang === "zh"
          ? "opencode 没有返回回复（可能被权限或配置拦住）。"
          : "opencode returned no reply (possibly blocked by permissions or config).",
      isError: true,
    };
  }
  if (assistant.finish === "error") {
    const msg =
      assistant.error?.message ||
      (lang === "zh" ? "模型执行失败" : "Model execution failed");
    return { reply: msg, isError: true };
  }
  const out = extractAssistantText(assistant.content).trim();
  return out
    ? { reply: out, isError: false }
    : {
        reply:
          lang === "zh"
            ? "opencode 返回了空回复。"
            : "opencode returned an empty reply.",
        isError: true,
      };
}

/* ------------------------------------------------------------------ */
/* direct OpenAI-compatible backend                                    */
/* ------------------------------------------------------------------ */

interface ApiMsg {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

function chatUrl(baseUrl: string): string {
  let b = baseUrl.trim().replace(/\/+$/, "");
  if (!b) throw new Error("MISSING_BASE");
  if (b.endsWith("/chat/completions")) return b;
  return b + "/chat/completions";
}

const TOOL_DEFS = [
  {
    type: "function",
    function: {
      name: "get_deck",
      description:
        "Read the deck structure: title, sections and pages of deck.json.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description:
        "Read a file inside the deck folder (an HTML page or deck.json).",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Path relative to the deck root, e.g. pages/01.html",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description:
        "Create or overwrite a file in the deck folder. The app hot-reloads it.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path relative to deck root" },
          content: { type: "string", description: "Full file content" },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_page",
      description: "Append a new page to the deck.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          section: {
            type: "string",
            description: "Section id to place the page in (optional)",
          },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "rename_page",
      description: "Change a page's display title.",
      parameters: {
        type: "object",
        properties: {
          file: { type: "string" },
          title: { type: "string" },
        },
        required: ["file", "title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "move_page",
      description:
        "Reorder a page (toIndex is 0-based target position) and/or change its section.",
      parameters: {
        type: "object",
        properties: {
          file: { type: "string" },
          toIndex: { type: "number" },
          section: {
            type: ["string", "null"],
            description: "Section id, or null for ungrouped",
          },
        },
        required: ["file", "toIndex"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_page_notes",
      description: "Set speaker notes for a page.",
      parameters: {
        type: "object",
        properties: {
          file: { type: "string" },
          notes: { type: "string" },
        },
        required: ["file", "notes"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_section",
      description: "Create a TOC section (optionally under a parent section).",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          parent: { type: "string", description: "Parent section id" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_page",
      description: "Delete a page (moved to the recycle bin).",
      parameters: {
        type: "object",
        properties: { file: { type: "string" } },
        required: ["file"],
      },
    },
  },
] as const;

async function runTool(
  name: string,
  args: Record<string, unknown>,
  opts: RunOpts,
): Promise<string> {
  const host = opts.host;
  const deck = host.getDeck();
  if (!deck) return "error: no deck open";
  const m = deck.manifest;
  try {
    switch (name) {
      case "get_deck":
        return JSON.stringify(m, null, 2);
      case "read_file": {
        const path = String(args.path ?? "");
        return await api.readPage(path);
      }
      case "write_file": {
        const path = String(args.path ?? "");
        const content = String(args.content ?? "");
        await api.writePage(path, content);
        host.markTouched(path);
        return `ok: wrote ${path} (${content.length} bytes)`;
      }
      case "create_page": {
        const title = String(args.title ?? "").trim() || "Untitled";
        const template = m.pages.length === 0 ? "title" : "blank";
        const [m2, file] = await api.createPage(title, template, -1);
        if (typeof args.section === "string" && args.section) {
          const withSec: Manifest = {
            ...m2,
            pages: m2.pages.map((p) =>
              p.file === file ? { ...p, section: args.section as string } : p,
            ),
          };
          await api.saveManifest(withSec);
          host.adopt(withSec);
        } else {
          host.adopt(m2);
        }
        host.markTouched(file);
        return `ok: created ${file}`;
      }
      case "rename_page": {
        const file = String(args.file ?? "");
        const title = String(args.title ?? "");
        const next: Manifest = {
          ...m,
          pages: m.pages.map((p) =>
            p.file === file ? { ...p, title } : p,
          ),
        };
        await host.persist(next);
        return `ok: renamed ${file}`;
      }
      case "move_page": {
        const file = String(args.file ?? "");
        const toIndex = Math.max(
          0,
          Math.min(m.pages.length - 1, Number(args.toIndex ?? 0)),
        );
        const from = m.pages.findIndex((p) => p.file === file);
        if (from < 0) return `error: page not found: ${file}`;
        const pages = [...m.pages];
        const [moved] = pages.splice(from, 1);
        const section =
          "section" in args
            ? args.section === null
              ? undefined
              : (args.section as string | undefined)
            : moved.section;
        pages.splice(toIndex, 0, { ...moved, section });
        await host.persist({ ...m, pages });
        return `ok: moved ${file} to index ${toIndex}`;
      }
      case "set_page_notes": {
        const file = String(args.file ?? "");
        const notes = String(args.notes ?? "");
        const next: Manifest = {
          ...m,
          pages: m.pages.map((p) =>
            p.file === file
              ? { ...p, notes: notes.trim() ? notes : undefined }
              : p,
          ),
        };
        await host.persist(next);
        return `ok: notes updated for ${file}`;
      }
      case "create_section": {
        const title = String(args.title ?? "").trim();
        if (!title) return "error: title required";
        const id = `sec-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 7)}`;
        const parent =
          typeof args.parent === "string" && args.parent
            ? args.parent
            : undefined;
        const sections: Section[] = [...m.sections];
        const idx = parent
          ? sections.findIndex((s) => s.id === parent)
          : -1;
        sections.splice(idx >= 0 ? idx + 1 : sections.length, 0, {
          id,
          title,
          parent,
        });
        await host.persist({ ...m, sections });
        return `ok: created section ${id}`;
      }
      case "delete_page": {
        const file = String(args.file ?? "");
        const m2 = await api.deletePage(file);
        host.adopt(m2);
        return `ok: deleted ${file}`;
      }
      default:
        return `error: unknown tool ${name}`;
    }
  } catch (e) {
    return `error: ${String(e)}`;
  }
}

async function runDirect(
  opts: RunOpts,
  deck: Deck,
  page: PageEntry | null,
  html: string,
): Promise<RunResult> {
  const { settings, signal, lang } = opts;
  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    return {
      reply:
        lang === "zh"
          ? "尚未配置模型 API。请打开智能体设置，填写 API 地址、Key 与模型名。"
          : "Model API is not configured. Open agent settings and fill in the base URL, key and model.",
      isError: true,
    };
  }
  const url = chatUrl(settings.baseUrl);
  const headers: [string, string][] = [
    ["content-type", "application/json"],
    ["authorization", `Bearer ${settings.apiKey}`],
  ];

  const messages: ApiMsg[] = [
    {
      role: "system",
      content: systemPrompt(deck, lang, opts.currentPageIndex, html, page),
    },
  ];
  // conversation history (newest turns only)
  const hist = opts.history
    .filter((h) => h.role === "user" || h.role === "assistant")
    .slice(-16);
  for (const h of hist) {
    messages.push({ role: h.role === "user" ? "user" : "assistant", content: h.text });
  }
  messages.push({ role: "user", content: opts.userText });

  for (let i = 0; i < 14; i++) {
    if (signal.aborted) throw new DOMException("aborted", "AbortError");
    opts.onStatus(`llm ${i + 1}`);
    const resp = await api.agentHttp({
      url,
      method: "POST",
      headers,
      body: JSON.stringify({
        model: settings.model,
        messages,
        tools: TOOL_DEFS,
      }),
      timeoutMs: 180_000,
    });
    if (resp.status < 200 || resp.status >= 300) {
      let msg = `HTTP ${resp.status}`;
      try {
        const parsed = JSON.parse(resp.body) as {
          error?: { message?: string };
        };
        if (parsed.error?.message) msg = parsed.error.message;
      } catch {
        if (resp.body) msg += ` ${resp.body.slice(0, 300)}`;
      }
      return { reply: msg, isError: true };
    }
    let data: {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };
    try {
      data = JSON.parse(resp.body);
    } catch {
      return { reply: `bad response: ${resp.body.slice(0, 200)}`, isError: true };
    }
    const msg = data.choices?.[0]?.message;
    if (!msg) return { reply: "empty model response", isError: true };

    if (msg.tool_calls?.length) {
      messages.push({
        role: "assistant",
        content: msg.content ?? null,
        tool_calls: msg.tool_calls.map((tc) => ({
          ...tc,
          type: "function" as const,
        })),
      });
      for (const tc of msg.tool_calls) {
        if (signal.aborted)
          throw new DOMException("aborted", "AbortError");
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc.function.arguments || "{}");
        } catch {
          /* keep empty */
        }
        opts.onStatus(`tool:${tc.function.name}`);
        const out = await runTool(tc.function.name, args, opts);
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: out,
        });
      }
      continue;
    }
    const out = (msg.content ?? "").trim();
    return out
      ? { reply: out, isError: false }
      : { reply: "empty model response", isError: true };
  }
  return {
    reply:
      lang === "zh"
        ? "工具调用轮数达到上限，已停止。"
        : "Tool loop limit reached, stopped.",
    isError: true,
  };
}

/* ------------------------------------------------------------------ */
/* selection transform (editor AI actions)                             */
/* ------------------------------------------------------------------ */

function stripFences(s: string): string {
  let out = s.trim();
  if (out.startsWith("```")) {
    out = out
      .replace(/^```[^\n]*\n/, "")
      .replace(/\n```$/, "")
      .trim();
  }
  return out;
}

export interface TransformOpts {
  settings: AgentSettings;
  /** deck root — opencode session location */
  root: string;
  instruction: string;
  text: string;
  lang: "zh" | "en";
  signal: AbortSignal;
}

export async function transformText(opts: TransformOpts): Promise<string> {
  const { settings, instruction, text, lang, signal } = opts;
  const user = `${instruction}${text}`;

  if (settings.mode === "opencode") {
    const base = settings.opencodeUrl.trim() || (await api.opencodeStart());
    applyOcPassword(base, settings.opencodePassword);
    const map = loadSessionMap(XF_SESSION_KEY);
    let sid: string | undefined = map[opts.root];
    if (sid) {
      const check = await ocHttp(base, "GET", `/api/session/${sid}`).catch(
        () => null,
      );
      if (!check || check.status !== 200) sid = undefined;
    }
    if (!sid) {
      sid = await ocCreateSession(base, opts.root, lang);
      map[opts.root] = sid;
      saveSessionMap(XF_SESSION_KEY, map);
    }
    await ocPrompt(base, sid, user, lang);
    await ocWait(base, sid, signal);
    const resp = await ocHttp(
      base,
      "GET",
      `/api/session/${sid}/message?order=desc&limit=6`,
    );
    if (resp.status !== 200) {
      throw new Error(
        ocError(
          lang === "zh" ? "opencode 读取结果失败" : "opencode messages failed",
          resp.status,
          resp.body,
          lang,
        ),
      );
    }
    const data = JSON.parse(resp.body) as {
      data?: Array<Record<string, unknown>>;
    };
    const assistant = (data.data ?? []).find(
      (m) => m.type === "assistant",
    ) as
      | {
          content?: unknown;
          finish?: string;
          error?: { message?: string } | null;
        }
      | undefined;
    if (!assistant) {
      throw new Error(
        lang === "zh" ? "opencode 没有返回结果" : "opencode returned no result",
      );
    }
    if (assistant.finish === "error") {
      throw new Error(
        assistant.error?.message ||
          (lang === "zh" ? "模型执行失败" : "Model execution failed"),
      );
    }
    const out = stripFences(extractAssistantText(assistant.content));
    if (!out) {
      throw new Error(
        lang === "zh" ? "opencode 返回了空结果" : "opencode returned an empty result",
      );
    }
    return out;
  }

  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    throw new Error(
      lang === "zh"
        ? "尚未配置模型 API。请打开智能体设置填写 API 地址、Key 与模型名。"
        : "Model API is not configured. Open agent settings and fill in the base URL, key and model.",
    );
  }
  const resp = await api.agentHttp({
    url: chatUrl(settings.baseUrl),
    method: "POST",
    headers: [
      ["content-type", "application/json"],
      ["authorization", `Bearer ${settings.apiKey}`],
    ],
    body: JSON.stringify({
      model: settings.model,
      messages: [
        {
          role: "system",
          content:
            lang === "zh"
              ? "你是一个文本改写引擎。只输出改写后的文本本身：不要解释、不要前后缀、不要代码围栏。"
              : "You are a text transformation engine. Output only the transformed text itself: no commentary, no prefixes, no code fences.",
        },
        { role: "user", content: user },
      ],
    }),
    timeoutMs: 120_000,
  });
  if (resp.status < 200 || resp.status >= 300) {
    let msg = `HTTP ${resp.status}`;
    try {
      const parsed = JSON.parse(resp.body) as {
        error?: { message?: string };
      };
      if (parsed.error?.message) msg = parsed.error.message;
    } catch {
      /* keep status */
    }
    throw new Error(msg);
  }
  const data = JSON.parse(resp.body) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const out = stripFences(
    data.choices?.[0]?.message?.content ?? "",
  );
  if (!out) {
    throw new Error(
      lang === "zh" ? "模型返回了空结果" : "Model returned an empty result",
    );
  }
  return out;
}
