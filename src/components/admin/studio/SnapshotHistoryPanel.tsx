'use client';

import { History, RotateCcw, UploadCloud } from 'lucide-react';
import type { StudioSnapshot } from '@/lib/types';

interface SnapshotHistoryPanelProps {
  snapshots: StudioSnapshot[];
  busy: boolean;
  onRestoreSnapshot: (snapshotId: string, mode: 'draft' | 'publish') => Promise<void>;
}

function formatSnapshotDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(ts));
}

export function SnapshotHistoryPanel({
  snapshots,
  busy,
  onRestoreSnapshot,
}: SnapshotHistoryPanelProps) {
  if (snapshots.length === 0) {
    return (
      <div className="studio-empty-panel">
        <History size={22} aria-hidden="true" />
        <div style={{ fontWeight: 600 }}>Chưa có lịch sử xuất bản</div>
        <p style={{ margin: 0, fontSize: '0.8rem', color: '#6b7280' }}>
          Mỗi lần bạn bấm <strong>Xuất bản ra website</strong>, Studio sẽ tự động lưu một bản chụp (tối đa 10 bản gần nhất) để bạn khôi phục bất kỳ lúc nào.
        </p>
      </div>
    );
  }

  return (
    <div className="studio-stack">
      <div className="studio-section-hint">
        Hiển thị tối đa 10 bản đã xuất bản gần nhất. Bạn có thể nạp lại vào bản nháp để xem thử hoặc xuất bản ngay lập tức.
      </div>

      {snapshots.map((snap) => {
        const brandColor = snap.siteConfig.theme?.brandColor;
        const blockCount = snap.siteConfig.blocks?.length ?? snap.siteConfig.sections.length;

        return (
          <div key={snap.id} className="studio-card">
            <div className="studio-card-head">
              <strong className="studio-card-title">{snap.label}</strong>
              {brandColor && (
                <span
                  className="studio-color-dot"
                  style={{ background: brandColor }}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="studio-card-meta tabular-nums">
              <span>{formatSnapshotDate(snap.createdAt)}</span>
              <span>·</span>
              <span>{blockCount} khối trang chủ</span>
            </div>

            <div className="studio-card-actions">
              <button
                type="button"
                className="studio-btn-sm"
                disabled={busy}
                onClick={() => void onRestoreSnapshot(snap.id, 'draft')}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Khôi phục vào nháp</span>
              </button>
              <button
                type="button"
                className="studio-btn-sm is-primary"
                disabled={busy}
                onClick={() => void onRestoreSnapshot(snap.id, 'publish')}
              >
                <UploadCloud size={13} aria-hidden="true" />
                <span>Khôi phục &amp; Xuất bản</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
