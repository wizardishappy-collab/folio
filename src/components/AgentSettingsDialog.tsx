import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import type { AgentSettings } from "../lib/agentSettings";

export interface AgentSettingsDialogProps {
  settings: AgentSettings;
  mcpUrl: string | null;
  version?: string;
  onSave: (s: AgentSettings) => void;
  onClose: () => void;
}

export default function AgentSettingsDialog(p: AgentSettingsDialogProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<AgentSettings>({ ...p.settings });
  const [copied, setCopied] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheetRef.current?.focus();
  }, []);

  const set = <K extends keyof AgentSettings>(k: K, v: AgentSettings[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const copyMcp = async () => {
    if (!p.mcpUrl) return;
    try {
      await navigator.clipboard.writeText(p.mcpUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className="scrim"
      onMouseDown={(e) => {
        e.stopPropagation();
        p.onClose();
      }}
    >
      <div
        className="sheet agent-set"
        ref={sheetRef}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            p.onClose();
          }
        }}
      >
        <h2>{t("agentSettings")}</h2>

        <div className="agent-set__field">
          <label>{t("agentMode")}</label>
          <div className="seg">
            <button
              className={`seg__btn${draft.mode === "opencode" ? " is-on" : ""}`}
              onClick={() => set("mode", "opencode")}
            >
              {t("agentModeOc")}
            </button>
            <button
              className={`seg__btn${draft.mode === "api" ? " is-on" : ""}`}
              onClick={() => set("mode", "api")}
            >
              {t("agentModeApi")}
            </button>
          </div>
        </div>

        {draft.mode === "opencode" ? (
          <>
            <div className="agent-set__field">
              <label>{t("agentOcUrl")}</label>
              <input
                className="agent-set__input"
                placeholder={t("agentOcUrlPh")}
                value={draft.opencodeUrl}
                onChange={(e) => set("opencodeUrl", e.target.value)}
              />
            </div>
            <div className="agent-set__field">
              <label>{t("agentOcPassword")}</label>
              <input
                className="agent-set__input"
                type="password"
                placeholder={t("agentOcPasswordPh")}
                value={draft.opencodePassword}
                onChange={(e) => set("opencodePassword", e.target.value)}
              />
              <div className="agent-set__hint">{t("agentOcPasswordHint")}</div>
            </div>
          </>
        ) : (
          <>
            <div className="agent-set__field">
              <label>{t("agentApiBase")}</label>
              <input
                className="agent-set__input"
                placeholder={t("agentApiBasePh")}
                value={draft.baseUrl}
                onChange={(e) => set("baseUrl", e.target.value)}
              />
            </div>
            <div className="agent-set__field">
              <label>{t("agentApiKey")}</label>
              <input
                className="agent-set__input"
                type="password"
                placeholder="sk-…"
                value={draft.apiKey}
                onChange={(e) => set("apiKey", e.target.value)}
              />
            </div>
            <div className="agent-set__field">
              <label>{t("agentModel")}</label>
              <input
                className="agent-set__input"
                placeholder={t("agentModelPh")}
                value={draft.model}
                onChange={(e) => set("model", e.target.value)}
              />
            </div>
          </>
        )}

        <div className="agent-set__field">
          <label>{t("agentMcp")}</label>
          <div className="agent-set__mcp">
            <input
              className="agent-set__input"
              readOnly
              value={p.mcpUrl ?? ""}
              onFocus={(e) => e.target.select()}
            />
            <button className="tbtn" onClick={() => void copyMcp()}>
              {copied ? t("agentCopied") : t("agentCopy")}
            </button>
          </div>
          <div className="agent-set__hint">{t("agentMcpHint")}</div>
        </div>

        <div className="agent-set__foot">
          <span className="agent-set__version">
            Folio{p.version ? ` v${p.version}` : ""}
          </span>
        </div>

        <div className="prompt__actions">
          <button className="tbtn" onClick={p.onClose}>
            {t("cancel")}
          </button>
          <button
            className="tbtn tbtn--primary"
            onClick={() => p.onSave(draft)}
          >
            {t("save")}
          </button>
        </div>
      </div>
    </div>
  );
}
