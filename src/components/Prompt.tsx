import { useEffect, useRef, useState } from "react";

export interface PromptProps {
  title: string;
  label: string;
  placeholder?: string;
  initial?: string;
  okLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export default function Prompt(p: PromptProps) {
  const [value, setValue] = useState(p.initial ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  const submit = () => {
    const v = value.trim();
    if (!v) return;
    p.onSubmit(v);
  };

  return (
    <div
      className="scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) p.onCancel();
      }}
    >
      <div
        className="sheet prompt"
        role="dialog"
        aria-modal="true"
        aria-label={p.title}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            p.onCancel();
          }
        }}
      >
        <h2>{p.title}</h2>
        <label className="prompt__label">{p.label}</label>
        <input
          ref={inputRef}
          className="prompt__input"
          value={value}
          placeholder={p.placeholder ?? ""}
          onChange={(e) => setValue(e.target.value)}
        />
        <div className="prompt__actions">
          <button className="tbtn" onClick={p.onCancel}>
            取消
          </button>
          <button className="lbtn lbtn--primary" onClick={submit}>
            {p.okLabel ?? "确定"}
          </button>
        </div>
      </div>
    </div>
  );
}
