import type { RecentItem } from "../lib/types";

export interface EmptyStateProps {
  recents: RecentItem[];
  example: string | null;
  onOpenFolder: () => void;
  onOpenPath: (path: string) => void;
}

export default function EmptyState(p: EmptyStateProps) {
  return (
    <div className="empty">
      <div className="empty__inner">
        <div className="empty__mark" />
        <h1>把 HTML 变成演示文稿</h1>
        <p>
          每一页都是文件系统里的一个 HTML 文件 —— 没有格式限制，
          想怎么排版就怎么排版。打开一个文件夹，或直接把文件夹拖进窗口。
        </p>
        <div className="empty__actions">
          <button className="lbtn lbtn--primary" onClick={p.onOpenFolder}>
            打开文件夹
          </button>
          {p.example && (
            <button className="lbtn" onClick={() => p.onOpenPath(p.example!)}>
              查看示例演示
            </button>
          )}
        </div>

        {p.recents.length > 0 && (
          <div className="recents">
            <div className="recents__label">最近打开</div>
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
