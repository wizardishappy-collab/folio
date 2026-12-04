import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { EdgePayload, FrameMetrics, ScrollPos } from "../lib/types";

export interface PageFrameProps {
  url: string;
  num: number;
  active: boolean;
  variant: string;
  scrollKey?: string;
  scrollMem?: MutableRefObject<Map<string, ScrollPos>>;
  onMetrics?: (m: FrameMetrics) => void;
  onEdge?: (e: EdgePayload) => void;
  onLink?: (href: string) => void;
  onReady?: () => void;
  onEsc?: () => void;
}

const SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads";

export default function PageFrame(props: PageFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const propsRef = useRef(props);
  propsRef.current = props;

  const post = (msg: Record<string, unknown>) => {
    try {
      frameRef.current?.contentWindow?.postMessage(msg, "*");
    } catch {
      /* frame gone */
    }
  };

  const restore = () => {
    const { scrollKey, scrollMem } = propsRef.current;
    if (!scrollMem || !scrollKey) return;
    const mem = scrollMem.current.get(scrollKey);
    if (mem && (mem.x > 0 || mem.y > 0)) {
      post({ folioCmd: 1, cmd: "scrollTo", x: mem.x, y: mem.y });
    }
  };

  const markReady = (withRestore: boolean) => {
    if (withRestore) restore();
    if (readyRef.current) return;
    readyRef.current = true;
    setReady(true);
    propsRef.current.onReady?.();
  };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const d = e.data as
        | { folio?: number; t?: string }
        | undefined;
      if (!d || d.folio !== 1) return;
      const win = frameRef.current?.contentWindow;
      if (!win || e.source !== win) return;
      const p = propsRef.current;
      switch (d.t) {
        case "ready":
          markReady(true);
          break;
        case "m": {
          const m = d as unknown as FrameMetrics;
          if (p.active && p.scrollMem && p.scrollKey) {
            p.scrollMem.current.set(p.scrollKey, { x: m.x, y: m.y });
          }
          p.onMetrics?.(m);
          break;
        }
        case "w":
          if (p.active) p.onEdge?.(d as unknown as EdgePayload);
          break;
        case "link":
          p.onLink?.((d as { href?: string }).href ?? "");
          break;
        case "esc":
          p.onEsc?.();
          break;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (props.active) post({ folioCmd: 1, cmd: "ping" });
  }, [props.active]);

  useEffect(() => {
    return () => {
      readyRef.current = false;
    };
  }, [props.url]);

  const handleLoad = () => {
    restore();
    window.setTimeout(() => markReady(false), 240);
  };

  return (
    <div className={props.variant}>
      <iframe
        ref={frameRef}
        className="frame__iframe"
        src={props.url}
        title={`page-${props.num}`}
        sandbox={SANDBOX}
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
      />
      {!ready && (
        <div className="frame__skel">
          {String(props.num).padStart(2, "0")}
        </div>
      )}
    </div>
  );
}
