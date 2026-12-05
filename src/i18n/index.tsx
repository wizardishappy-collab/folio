import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { zh, type Dict } from "./zh";
import { en } from "./en";
import { fr } from "./fr";
import { de } from "./de";
import { es } from "./es";

export type Lang = "zh" | "en" | "fr" | "de" | "es";
export type { Dict };

const dicts: Record<Lang, Dict> = { zh, en, fr, de, es };
const LANG_KEY = "folio.lang";

interface I18nCtx {
  lang: Lang;
  t: (k: keyof Dict, v?: Record<string, string | number>) => string;
  setLang: (l: Lang) => void;
}

const I18nContext = createContext<I18nCtx | null>(null);

function detect(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (
      saved === "zh" ||
      saved === "en" ||
      saved === "fr" ||
      saved === "de" ||
      saved === "es"
    )
      return saved;
  } catch {
    /* ignore */
  }
  const l = navigator.language?.toLowerCase() ?? "";
  if (l.startsWith("zh")) return "zh";
  if (l.startsWith("fr")) return "fr";
  if (l.startsWith("de")) return "de";
  if (l.startsWith("es")) return "es";
  return "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detect);

  useEffect(() => {
    const htmlLang: Record<Lang, string> = {
      zh: "zh-CN",
      en: "en",
      fr: "fr",
      de: "de",
      es: "es",
    };
    document.documentElement.lang = htmlLang[lang];
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const t = useCallback(
    (k: keyof Dict, v?: Record<string, string | number>) => {
      let s: string = dicts[lang][k] ?? String(k);
      if (v) {
        for (const [key, val] of Object.entries(v)) {
          s = s.split(`{${key}}`).join(String(val));
        }
      }
      return s;
    },
    [lang],
  );

  const value = useMemo<I18nCtx>(
    () => ({ lang, t, setLang: setLangState }),
    [lang, t],
  );

  return (
    <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
  );
}

export function useI18n(): I18nCtx {
  const c = useContext(I18nContext);
  if (!c) throw new Error("useI18n must be used inside <I18nProvider>");
  return c;
}
