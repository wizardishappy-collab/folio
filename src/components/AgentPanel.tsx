import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../i18n";
import {
  newMsg,
  runAgent,
  type AgentHost,
  type AgentMsg,
} from "../lib/agent";
import {
  loadOcSessions,
  saveOcSessions,
  type AgentSettings,
} from "../lib/agentSettings";
import type { Deck } from "../lib/types";

export interface AgentPanelProps {
  deck: Deck | null;
  index: number;
  settings: AgentSettings;
  host: AgentHost;
  onClose: () => void;
  onOpenSettings: () => void;
  onRunningChange: (running: boolean) => void;
}

const CHAT_KEY = "folio.agent.chat";

function loadChat(root: string | null): AgentMsg[] {
  if (!root) return [];
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw) as { root?: string; msgs?: AgentMsg[] };
    if (v.root === root && Array.isArray(v.msgs)) return v.msgs;
  } catch {
    /* ignore */
  }
  return [];
}

function saveChat(root: string | null, msgs: AgentMsg[]): void {
  if (!root) return;
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify({ root, msgs }));
  } catch {
    /* ignore */
  }
}

export default function AgentPanel(p: AgentPanelProps) {
  const { t, lang } = useI18n();
  const [msgs, setMsgs] = useState<AgentMsg[]>(() => loadChat(p.deck?.root ?? null));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const rootRef = useRef<string | null>(p.deck?.root ?? null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  /* switch deck → fresh chat */
  useEffect(() => {
    const root = p.deck?.root ?? null;
    if (root === rootRef.current) return;
    abortRef.current?.abort();
    rootRef.current = root;
    setMsgs(loadChat(root));
    setInput("");
    setBusy(false);
    setStatus("");
  }, [p.deck?.root]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy]);

  const commit = useCallback((next: AgentMsg[]) => {
    setMsgs(next);
    saveChat(rootRef.current, next);
  }, []);

  const pageTitle =
    p.deck?.manifest.pages[p.index]?.title ?? t("unnamedPage");

  const prompts = useMemo(
    () => ({
      anim: t("qAnimPrompt", { title: pageTitle }),
      translate: t("qTranslatePrompt", {
        target: lang === "zh" ? "English" : "中文",
      }),
      toc: t("qTocPrompt", {}),
      polish: t("qPolishPrompt", {}),
    }),
    [t, lang, pageTitle],
  );

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busy) return;
      const history = msgs;
      const next = [...history, newMsg("user", text)];
      commit(next);
      setInput("");
      setBusy(true);
      p.onRunningChange(true);
      setStatus("");
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const res = await runAgent({
          settings: p.settings,
          host: p.host,
          history,
          userText: text,
          lang,
          currentPageIndex: p.index,
          signal: ac.signal,
          onStatus: setStatus,
        });
        commit([
          ...next,
          newMsg(res.isError ? "error" : "assistant", res.reply),
        ]);
      } catch (e) {
        if (!ac.signal.aborted) {
          commit([...next, newMsg("error", String(e))]);
        }
      } finally {
        setBusy(false);
        setStatus("");
        abortRef.current = null;
        p.onRunningChange(false);
      }
    },
    [busy, msgs, commit, lang, p],
  );

  const runCommand = useCallback(
    (cmd: string) => {
      switch (cmd) {
        case "/help":
          commit([...msgs, newMsg("assistant", t("agentCmdHelp"))]);
          break;
        case "/clear":
          commit([]);
          break;
        case "/new": {
          const root = rootRef.current;
          if (root) {
            const map = loadOcSessions();
            if (map[root]) {
              delete map[root];
              saveOcSessions(map);
            }
          }
          commit([]);
          break;
        }
        case "/anim":
          void send(prompts.anim);
          break;
        case "/translate":
          void send(prompts.translate);
          break;
        case "/toc":
          void send(prompts.toc);
          break;
        case "/polish":
          void send(prompts.polish);
          break;
        default:
          commit([
            ...msgs,
            newMsg("error", t("agentUnknownCmd", { c: cmd })),
          ]);
      }
    },
    [commit, msgs, prompts, send, t],
  );

  const COMMANDS = [
    "/help",
    "/clear",
    "/new",
    "/anim",
    "/translate",
    "/toc",
    "/polish",
  ];
  const slashOpen =
    input.startsWith("/") && !input.includes(" ") && !busy;
  const slashItems = slashOpen
    ? COMMANDS.filter((c) => c.startsWith(input))
    : [];

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (slashOpen) setInput("");
      else inputRef.current?.blur();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (slashOpen && slashItems.length > 0) {
        const cmd = slashItems[0];
        setInput("");
        runCommand(cmd);
        return;
      }
      void send(input);
    }
  };

  const quick = [
    { id: "anim", label: t("qAnim"), run: () => void send(prompts.anim) },
    {
      id: "translate",
      label: t("qTranslate"),
      run: () => void send(prompts.translate),
    },
    { id: "toc", label: t("qToc"), run: () => void send(prompts.toc) },
    {
      id: "polish",
      label: t("qPolish"),
      run: () => void send(prompts.polish),
    },
  ];

  return (
    <aside className="agent">
      <div className="agent__head">
        <span className="agent__title">{t("agent")}</span>
        <div className="agent__actions">
          <button
            className="ibtn"
            title={t("agentNewChat")}
            onClick={() => runCommand("/new")}
            disabled={busy}
          >
            <svg viewBox="0 0 24 24">
              <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />
            </svg>
          </button>
          <button
            className="ibtn"
            title={t("agentSettings")}
            onClick={p.onOpenSettings}
          >
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <button
            className="ibtn"
            title={t("close")}
            onClick={p.onClose}
          >
            <svg viewBox="0 0 24 24">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </button>
        </div>
      </div>

      <div className="agent__chips">
        {quick.map((q) => (
          <button
            key={q.id}
            className="agent__chip"
            disabled={busy || !p.deck}
            onClick={q.run}
          >
            {q.label}
          </button>
        ))}
      </div>

      <div className="agent__msgs" ref={listRef}>
        {msgs.length === 0 ? (
          <div className="agent__empty">
            <div>{t("agentEmpty1")}</div>
            <div className="agent__empty-hint">{t("agentEmpty2")}</div>
          </div>
        ) : (
          msgs.map((m) => (
            <div key={m.id} className={`agent__msg agent__msg--${m.role}`}>
              {m.role !== "user" && (
                <div className="agent__who">
                  {m.role === "error" ? t("agentErr") : "Folio"}
                </div>
              )}
              <div className="agent__bubble">{m.text}</div>
            </div>
          ))
        )}
      </div>

      {busy && (
        <div className="agent__status">
          {t("agentThinking")}
          {status ? ` · ${status}` : ""}
        </div>
      )}

      <div className="agent__input-row">
        {slashOpen && slashItems.length > 0 && (
          <div className="agent__slash">
            {slashItems.map((c) => (
              <div
                key={c}
                className="agent__slash-item"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setInput("");
                  runCommand(c);
                }}
              >
                {c}
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={inputRef}
          className="agent__input"
          rows={2}
          placeholder={t("agentPlaceholder")}
          value={input}
          disabled={busy}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
        />
        {busy ? (
          <button
            className="tbtn tbtn--danger agent__send"
            title={t("agentStop")}
            onClick={() => abortRef.current?.abort()}
          >
            {t("agentStop")}
          </button>
        ) : (
          <button
            className="tbtn tbtn--primary agent__send"
            title={t("agentSend")}
            disabled={!input.trim() || !p.deck}
            onClick={() => void send(input)}
          >
            {t("agentSend")}
          </button>
        )}
      </div>
    </aside>
  );
}
