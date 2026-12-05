import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";

export interface PromptReq {
  title: string;
  label: string;
  placeholder?: string;
  initial?: string;
  okText?: string;
  cancelText?: string;
  onOk: (value: string) => void;
  onCancel: () => void;
}

export default function Prompt({ req }: { req: PromptReq }) {
  const { t } = useI18n();
  const [value, setValue] = useState(req.initial ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        req.onCancel();
      } else if (e.key === "Enter") {
        e.preventDefault();
        req.onOk(value.trim());
      }
    };
    sheetRef.current?.addEventListener("keydown", onKey);
    return () => sheetRef.current?.removeEventListener("keydown", onKey);
  }, [req, value]);

  return (
    <div className="scrim" onMouseDown={req.onCancel}>
      <div
        className="sheet prompt"
        ref={sheetRef}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2>{req.title}</h2>
        <label className="prompt__label">{req.label}</label>
        <input
          ref={inputRef}
          className="prompt__input"
          value={value}
          placeholder={req.placeholder}
          onChange={(e) => setValue(e.target.value)}
        />
        <div className="prompt__actions">
          <button className="tbtn" onClick={req.onCancel}>
            {req.cancelText ?? t("cancel")}
          </button>
          <button
            className="tbtn tbtn--primary"
            onClick={() => req.onOk(value.trim())}
          >
            {req.okText ?? t("ok")}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ChoiceOption {
  label: string;
  value: string;
  primary?: boolean;
  danger?: boolean;
}

export interface ChoiceReq {
  title: string;
  message?: string;
  options: ChoiceOption[];
  onPick: (value: string) => void;
  onCancel: () => void;
}

/** Generic option dialog (append / replace / cancel, open / import, …). */
export function Choice({ req }: { req: ChoiceReq }) {
  const { t } = useI18n();
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        req.onCancel();
      }
    };
    sheetRef.current?.addEventListener("keydown", onKey);
    return () => sheetRef.current?.removeEventListener("keydown", onKey);
  }, [req]);

  return (
    <div className="scrim" onMouseDown={req.onCancel}>
      <div
        className="sheet sheet--choice"
        ref={sheetRef}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2>{req.title}</h2>
        {req.message && <p className="sheet__msg">{req.message}</p>}
        <div className="prompt__actions">
          {req.options.map((o) => (
            <button
              key={o.value}
              className={`tbtn${o.primary ? " tbtn--primary" : ""}${
                o.danger ? " tbtn--danger" : ""
              }`}
              onClick={() => req.onPick(o.value)}
            >
              {o.label}
            </button>
          ))}
          <button className="tbtn" onClick={req.onCancel}>
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
