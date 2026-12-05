import { useI18n } from "../i18n";
import type { RecentItem } from "../lib/types";

export interface EmptyStateProps {
  recents: RecentItem[];
  example: string | null;
  onOpenFolder: () => void;
  onOpenPath: (path: string) => void;
  onNewDeck: () => void;
}

export default function EmptyState(p: EmptyStateProps) {
  const { t } = useI18n();
  return (
    <div className="empty">
      <div className="empty__inner">
        <div className="empty__mark" />
        <h1>{t("emptyTitle")}</h1>
        <p>{t("emptyDesc")}</p>
        <div className="empty__actions">
          <button className="lbtn lbtn--primary" onClick={p.onOpenFolder}>
            {t("openFolderBtn")}
          </button>
          <button className="lbtn" onClick={p.onNewDeck}>
            {t("newDeck")}
          </button>
          {p.example && (
            <button className="lbtn" onClick={() => p.onOpenPath(p.example!)}>
              {t("viewExample")}
            </button>
          )}
        </div>

        {p.recents.length > 0 && (
          <div className="recents">
            <div className="recents__label">{t("recentLabel")}</div>
            {p.recents.map((r) => (
              <button
                key={r.path}
                className="recent"
                onClick={() => p.onOpenPath(r.path)}
              >
                <span className="recent__title">{r.title}</span>
                <span className="recent__path">{r.path}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
