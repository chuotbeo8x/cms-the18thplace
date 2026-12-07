'use client';

import { useState } from 'react';
import {
  LayoutTemplate,
  Megaphone,
  PanelTop,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  HEADER_LAYOUT_OPTIONS,
  MAX_HEADER_NAV_ITEMS,
  sanitizeLinkHref,
  type HeaderLayoutId,
  type HeaderNavItem,
  type HeaderSurfaceMode,
  type SiteHeaderConfig,
} from '@/lib/chrome-config';
import { sanitizeUrl } from '@/lib/format';
import { SortableNestedList } from './SortableNestedList';
import type { StudioScope } from './protocol';

interface HeaderInspectorPanelProps {
  headerConfig: SiteHeaderConfig;
  scope: StudioScope;
  scopeLocationName?: string;
  hasCustomLocationHeader: boolean;
  onToggleCustomLocationHeader: (enable: boolean) => void;
  onChangeHeaderConfig: (next: SiteHeaderConfig) => void;
  onResetDefault: () => void;
  onNotice: (notice: { tone: 'ok' | 'err'; text: string }) => void;
}

type HeaderTab = 'layout' | 'brand';

function makeNavItemId(): string {
  return `nav_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

export function HeaderInspectorPanel({
  headerConfig,
  scope,
  scopeLocationName,
  hasCustomLocationHeader,
  onToggleCustomLocationHeader,
  onChangeHeaderConfig,
  onResetDefault,
  onNotice,
}: HeaderInspectorPanelProps) {
  const [tab, setTab] = useState<HeaderTab>('layout');
  const [uploading, setUploading] = useState(false);
  const isLocationScope = scope !== 'home';
  const locCode = isLocationScope ? scope.toUpperCase() : '';

  function patchConfig(partial: Partial<SiteHeaderConfig>) {
    onChangeHeaderConfig({
      ...headerConfig,
      ...partial,
    });
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set('file', file);
      fd.set('folder', 'blocks');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        onNotice({ tone: 'err', text: json.message || 'Không tải ảnh logo lên được.' });
      } else {
        patchConfig({ logoUrl: String(json.url) });
        onNotice({ tone: 'ok', text: 'Đã tải logo đầu trang lên thành công.' });
      }
    } catch {
      onNotice({ tone: 'err', text: 'Lỗi kết nối khi tải ảnh logo.' });
    } finally {
      setUploading(false);
    }
  }

  return (
    <aside className="studio-col studio-col-right" aria-label="Tùy chỉnh Đầu trang (Header)">
      <div className="studio-inspector-head">
        <div>
          <div className="studio-inspector-title-row">
            <PanelTop size={15} aria-hidden="true" />
            <strong>Đầu trang (Header)</strong>
          </div>
          <div className="studio-inspector-sub">
            {isLocationScope
              ? `Phạm vi cơ sở ${locCode} — ${hasCustomLocationHeader ? 'Dùng Header riêng' : 'Dùng chung toàn website'}`
              : 'Áp dụng mặc định cho toàn bộ website'}
          </div>
        </div>
        <div className="studio-inspector-quick">
          <button
            type="button"
            className="studio-icon-btn"
            title="Khôi phục mặc định Header"
            aria-label="Khôi phục mặc định Header"
            onClick={onResetDefault}
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="studio-subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'layout'}
          className={`studio-subtab${tab === 'layout' ? ' is-active' : ''}`}
          onClick={() => setTab('layout')}
        >
          <LayoutTemplate size={13} aria-hidden="true" />
          <span>Bố cục &amp; Menu</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'brand'}
          className={`studio-subtab${tab === 'brand' ? ' is-active' : ''}`}
          onClick={() => setTab('brand')}
        >
          <Megaphone size={13} aria-hidden="true" />
          <span>Logo, CTA &amp; Tiện ích</span>
        </button>
      </div>

      <div className="studio-col-scroll">
        <div className="studio-stack">
          {isLocationScope && (
            <div className="studio-scope-banner">
              <div>
                <strong>Header cho cơ sở {locCode}</strong>
                <div style={{ fontSize: '0.74rem', color: '#4b5563' }}>
                  {scopeLocationName || locCode}{' '}
                  {hasCustomLocationHeader
                    ? 'đang sử dụng cấu hình Header riêng.'
                    : 'đang kế thừa Header chung toàn site.'}
                </div>
              </div>
              <label className="studio-checkbox">
                <input
                  type="checkbox"
                  checked={hasCustomLocationHeader}
                  onChange={(e) => onToggleCustomLocationHeader(e.target.checked)}
                />
                <span>Dùng Header riêng cho cơ sở này</span>
              </label>
            </div>
          )}

          {tab === 'layout' ? (
            <>
              <div className="studio-field">
                <span className="studio-label">1. Kiểu bố cục Header (5 mẫu)</span>
                <div className="studio-variant-list">
                  {HEADER_LAYOUT_OPTIONS.map((opt) => {
                    const active = headerConfig.layout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`studio-variant-pill${active ? ' is-active' : ''}`}
                        onClick={() => patchConfig({ layout: opt.id as HeaderLayoutId })}
                      >
                        <div style={{ fontWeight: 600 }}>{opt.label}</div>
                        <div style={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 400, marginTop: '2px' }}>
                          {opt.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="studio-field">
                <label className="studio-label" htmlFor="hdr-surface">
                  Chế độ nền Header
                </label>
                <select
                  id="hdr-surface"
                  className="studio-select"
                  value={headerConfig.surfaceMode}
                  onChange={(e) => patchConfig({ surfaceMode: e.target.value as HeaderSurfaceMode })}
                >
                  <option value="auto">Tự động theo Theme &amp; Hero</option>
                  <option value="overlay">Trong suốt phủ lên Hero (Overlay)</option>
                  <option value="solid">Nền thẻ sáng/tối (Solid)</option>
                  <option value="tinted">Nền ấm nhẹ (Tinted Surface Alt)</option>
                  <option value="dark_primary">Nền màu chủ đạo (Dark Primary)</option>
                </select>
              </div>

              <label className="studio-checkbox">
                <input
                  type="checkbox"
                  checked={headerConfig.sticky}
                  onChange={(e) => patchConfig({ sticky: e.target.checked })}
                />
                <span>Ghim thanh Header cố định khi cuộn (Sticky)</span>
              </label>

              <div className="studio-group" style={{ paddingTop: '0.5rem', borderTop: '1px solid #e5e7eb' }}>
                <div className="studio-group-head">
                  <span className="studio-group-title">
                    2. Menu điều hướng ({headerConfig.navItems.length}/{MAX_HEADER_NAV_ITEMS})
                  </span>
                </div>

                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.autoIncludeLocations}
                    onChange={(e) => patchConfig({ autoIncludeLocations: e.target.checked })}
                  />
                  <span>Tự đồng bộ danh sách cơ sở LOM vào Menu</span>
                </label>

                <SortableNestedList<HeaderNavItem>
                  listKey="header-nav-items"
                  items={headerConfig.navItems}
                  addLabel="Thêm mục Menu"
                  onAdd={() => {
                    if (headerConfig.navItems.length >= MAX_HEADER_NAV_ITEMS) {
                      onNotice({
                        tone: 'err',
                        text: `Header hỗ trợ tối đa ${MAX_HEADER_NAV_ITEMS} mục điều hướng.`,
                      });
                      return;
                    }
                    patchConfig({
                      navItems: [
                        ...headerConfig.navItems,
                        { id: makeNavItemId(), label: 'Mục mới', href: '/phong' },
                      ],
                    });
                  }}
                  onReorder={(nextItems) => patchConfig({ navItems: nextItems })}
                  onDelete={(idx) => {
                    const copy = [...headerConfig.navItems];
                    copy.splice(idx, 1);
                    patchConfig({ navItems: copy });
                  }}
                  renderFields={(item, idx) => {
                    const updateItem = (patch: Partial<HeaderNavItem>) => {
                      const copy = headerConfig.navItems.map((n, i) =>
                        i === idx ? { ...n, ...patch } : n,
                      );
                      patchConfig({ navItems: copy });
                    };
                    const safeHref = item.href ? sanitizeLinkHref(item.href, '') : '';
                    return (
                      <>
                        <div className="studio-grid-2">
                          <div className="studio-field">
                            <label className="studio-label">Nhãn menu</label>
                            <input
                              className="studio-input-sm"
                              value={item.label}
                              onChange={(e) => updateItem({ label: e.target.value })}
                            />
                          </div>
                          <div className="studio-field">
                            <label className="studio-label">Đường dẫn (URL)</label>
                            <input
                              className="studio-input-sm"
                              placeholder="/phong hoặc #lien-he"
                              value={item.href}
                              onChange={(e) => updateItem({ href: e.target.value })}
                            />
                          </div>
                        </div>
                        {item.href && !safeHref && (
                          <div className="studio-validation-msg is-warn">
                            URL không hợp lệ (chỉ hỗ trợ /, #, tel: hoặc http(s)://).
                          </div>
                        )}
                        <label className="studio-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(item.openInNewTab)}
                            onChange={(e) => updateItem({ openInNewTab: e.target.checked })}
                          />
                          <span>Mở trong tab mới</span>
                        </label>
                      </>
                    );
                  }}
                />
              </div>
            </>
          ) : (
            <>
              {/* Logo & Tagline */}
              <div className="studio-group">
                <div className="studio-group-head">
                  <span className="studio-group-title">Logo thương hiệu</span>
                  <label className="studio-btn-xs" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
                    <Upload size={11} aria-hidden="true" />
                    <span>{uploading ? 'Đang tải...' : 'Tải ảnh logo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      style={{ display: 'none' }}
                      disabled={uploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.currentTarget.value = '';
                        void handleLogoUpload(file);
                      }}
                    />
                  </label>
                </div>

                <div className="studio-field">
                  <label className="studio-label" htmlFor="hdr-logo-url">
                    URL ảnh logo (để trống để dùng chữ Wordmark)
                  </label>
                  <input
                    id="hdr-logo-url"
                    className="studio-input-sm"
                    placeholder="/uploads/... hoặc https://..."
                    value={headerConfig.logoUrl}
                    onChange={(e) => patchConfig({ logoUrl: e.target.value })}
                  />
                  {sanitizeUrl(headerConfig.logoUrl) && (
                    <div className="studio-img-preview" style={{ padding: '0.5rem', background: '#f8fafc' }}>
                      <img
                        src={sanitizeUrl(headerConfig.logoUrl)}
                        alt={headerConfig.logoAlt || 'Logo'}
                        style={{ height: `${headerConfig.logoHeightPx}px`, width: 'auto', objectFit: 'contain', marginInline: 'auto' }}
                      />
                    </div>
                  )}
                </div>

                <div className="studio-grid-2">
                  <div className="studio-field">
                    <label className="studio-label" htmlFor="hdr-logo-alt">
                      Mô tả ảnh (Alt)
                    </label>
                    <input
                      id="hdr-logo-alt"
                      className="studio-input-sm"
                      value={headerConfig.logoAlt}
                      onChange={(e) => patchConfig({ logoAlt: e.target.value })}
                    />
                  </div>
                  <div className="studio-field">
                    <label className="studio-label" htmlFor="hdr-logo-h">
                      Chiều cao ({headerConfig.logoHeightPx}px)
                    </label>
                    <input
                      id="hdr-logo-h"
                      type="range"
                      min={24}
                      max={64}
                      value={headerConfig.logoHeightPx}
                      onChange={(e) => patchConfig({ logoHeightPx: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.showTagline}
                    onChange={(e) => patchConfig({ showTagline: e.target.checked })}
                  />
                  <span>Hiển thị khẩu hiệu (Tagline) dưới tên thương hiệu</span>
                </label>
              </div>

              {/* Announcement Bar */}
              <div className="studio-group">
                <div className="studio-group-title">Thanh thông báo trên cùng</div>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.announcement.enabled}
                    onChange={(e) =>
                      patchConfig({
                        announcement: { ...headerConfig.announcement, enabled: e.target.checked },
                      })
                    }
                  />
                  <span>Bật thanh thông báo (luôn bật ở kiểu 2 tầng)</span>
                </label>

                <div className="studio-grid-2">
                  <div className="studio-field">
                    <label className="studio-label">Nhãn nổi bật</label>
                    <input
                      className="studio-input-sm"
                      value={headerConfig.announcement.badge}
                      onChange={(e) =>
                        patchConfig({
                          announcement: { ...headerConfig.announcement, badge: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="studio-field">
                    <label className="studio-label">Nhãn liên kết</label>
                    <input
                      className="studio-input-sm"
                      value={headerConfig.announcement.linkLabel}
                      onChange={(e) =>
                        patchConfig({
                          announcement: { ...headerConfig.announcement, linkLabel: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="studio-field">
                  <label className="studio-label">Nội dung thông báo</label>
                  <input
                    className="studio-input-sm"
                    value={headerConfig.announcement.text}
                    onChange={(e) =>
                      patchConfig({
                        announcement: { ...headerConfig.announcement, text: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="studio-field">
                  <label className="studio-label">Đích liên kết thông báo</label>
                  <input
                    className="studio-input-sm"
                    value={headerConfig.announcement.linkHref}
                    onChange={(e) =>
                      patchConfig({
                        announcement: { ...headerConfig.announcement, linkHref: e.target.value },
                      })
                    }
                  />
                </div>
              </div>

              {/* CTA Button */}
              <div className="studio-group">
                <div className="studio-group-title">Nút kêu gọi hành động (CTA)</div>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.cta.enabled}
                    onChange={(e) =>
                      patchConfig({
                        cta: { ...headerConfig.cta, enabled: e.target.checked },
                      })
                    }
                  />
                  <span>Hiển thị nút CTA bên phải Header</span>
                </label>

                <div className="studio-grid-2">
                  <div className="studio-field">
                    <label className="studio-label">Chữ trên nút</label>
                    <input
                      className="studio-input-sm"
                      value={headerConfig.cta.label}
                      onChange={(e) =>
                        patchConfig({ cta: { ...headerConfig.cta, label: e.target.value } })
                      }
                    />
                  </div>
                  <div className="studio-field">
                    <label className="studio-label">Đường dẫn CTA</label>
                    <input
                      className="studio-input-sm"
                      value={headerConfig.cta.href}
                      onChange={(e) =>
                        patchConfig({ cta: { ...headerConfig.cta, href: e.target.value } })
                      }
                    />
                  </div>
                </div>

                <div className="studio-field">
                  <label className="studio-label">Kiểu nút CTA</label>
                  <select
                    className="studio-select"
                    value={headerConfig.cta.style}
                    onChange={(e) =>
                      patchConfig({
                        cta: {
                          ...headerConfig.cta,
                          style: e.target.value as SiteHeaderConfig['cta']['style'],
                        },
                      })
                    }
                  >
                    <option value="primary">Nền màu chủ đạo (Primary)</option>
                    <option value="accent">Nền màu nhấn (Accent)</option>
                    <option value="outline">Viền thanh mảnh (Outline)</option>
                  </select>
                </div>
              </div>

              {/* Utility toggles */}
              <div className="studio-group">
                <div className="studio-group-title">Tiện ích hiển thị</div>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.showPhone}
                    onChange={(e) => patchConfig({ showPhone: e.target.checked })}
                  />
                  <span>Hiện số hotline trên thanh Header</span>
                </label>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.showThemeSwitcher}
                    onChange={(e) => patchConfig({ showThemeSwitcher: e.target.checked })}
                  />
                  <span>Hiện thanh chuyển nhanh 4 giao diện (Theme Switcher)</span>
                </label>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={headerConfig.showAdminLink}
                    onChange={(e) => patchConfig({ showAdminLink: e.target.checked })}
                  />
                  <span>Hiện nút &ldquo;Quản trị CMS&rdquo;</span>
                </label>
              </div>
            </>
          )}

          <div style={{ paddingTop: '0.65rem', borderTop: '1px solid #e5e7eb' }}>
            <button type="button" className="studio-btn-sm" onClick={onResetDefault}>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Khôi phục mặc định Header</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
