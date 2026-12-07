'use client';

import { useState } from 'react';
import {
  LayoutTemplate,
  Link2,
  PanelBottom,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  FOOTER_LAYOUT_OPTIONS,
  MAX_FOOTER_COLUMNS,
  MAX_FOOTER_LINKS_PER_COLUMN,
  sanitizeLinkHref,
  sanitizeSocialUrl,
  type FooterColumn,
  type FooterLayoutId,
  type FooterLinkItem,
  type FooterTone,
  type SiteFooterConfig,
} from '@/lib/chrome-config';
import { sanitizeUrl } from '@/lib/format';
import { HexColorInput } from './HexColorInput';
import { SortableNestedList } from './SortableNestedList';
import type { StudioScope } from './protocol';

interface FooterInspectorPanelProps {
  footerConfig: SiteFooterConfig;
  scope: StudioScope;
  scopeLocationName?: string;
  hasCustomLocationFooter: boolean;
  onToggleCustomLocationFooter: (enable: boolean) => void;
  onChangeFooterConfig: (next: SiteFooterConfig) => void;
  onResetDefault: () => void;
  onNotice: (notice: { tone: 'ok' | 'err'; text: string }) => void;
}

type FooterTab = 'layout' | 'columns';

function makeColId(): string {
  return `col_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

function makeLinkId(): string {
  return `lnk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

const SOCIAL_FIELDS: Array<{
  key: keyof SiteFooterConfig['socials'];
  label: string;
  placeholder: string;
}> = [
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/...' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/...' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@...' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@...' },
  { key: 'zalo', label: 'Zalo OA', placeholder: 'https://zalo.me/...' },
];

export function FooterInspectorPanel({
  footerConfig,
  scope,
  scopeLocationName,
  hasCustomLocationFooter,
  onToggleCustomLocationFooter,
  onChangeFooterConfig,
  onResetDefault,
  onNotice,
}: FooterInspectorPanelProps) {
  const [tab, setTab] = useState<FooterTab>('layout');
  const [uploading, setUploading] = useState(false);
  const isLocationScope = scope !== 'home';
  const locCode = isLocationScope ? scope.toUpperCase() : '';

  function patchConfig(partial: Partial<SiteFooterConfig>) {
    onChangeFooterConfig({
      ...footerConfig,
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
        onNotice({ tone: 'err', text: json.message || 'Không tải ảnh logo footer lên được.' });
      } else {
        patchConfig({ logoUrl: String(json.url) });
        onNotice({ tone: 'ok', text: 'Đã tải logo chân trang lên thành công.' });
      }
    } catch {
      onNotice({ tone: 'err', text: 'Lỗi kết nối khi tải ảnh logo footer.' });
    } finally {
      setUploading(false);
    }
  }

  return (
    <aside className="studio-col studio-col-right" aria-label="Tùy chỉnh Chân trang (Footer)">
      <div className="studio-inspector-head">
        <div>
          <div className="studio-inspector-title-row">
            <PanelBottom size={15} aria-hidden="true" />
            <strong>Chân trang (Footer)</strong>
          </div>
          <div className="studio-inspector-sub">
            {isLocationScope
              ? `Phạm vi cơ sở ${locCode} — ${hasCustomLocationFooter ? 'Dùng Footer riêng' : 'Dùng chung toàn website'}`
              : 'Áp dụng mặc định cho toàn bộ website'}
          </div>
        </div>
        <div className="studio-inspector-quick">
          <button
            type="button"
            className="studio-icon-btn"
            title="Khôi phục mặc định Footer"
            aria-label="Khôi phục mặc định Footer"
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
          <span>Bố cục &amp; CTA</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'columns'}
          className={`studio-subtab${tab === 'columns' ? ' is-active' : ''}`}
          onClick={() => setTab('columns')}
        >
          <Link2 size={13} aria-hidden="true" />
          <span>Cột link &amp; MXH</span>
        </button>
      </div>

      <div className="studio-col-scroll">
        <div className="studio-stack">
          {isLocationScope && (
            <div className="studio-scope-banner">
              <div>
                <strong>Footer cho cơ sở {locCode}</strong>
                <div style={{ fontSize: '0.74rem', color: '#4b5563' }}>
                  {scopeLocationName || locCode}{' '}
                  {hasCustomLocationFooter
                    ? 'đang sử dụng cấu hình Footer riêng.'
                    : 'đang kế thừa Footer chung toàn site.'}
                </div>
              </div>
              <label className="studio-checkbox">
                <input
                  type="checkbox"
                  checked={hasCustomLocationFooter}
                  onChange={(e) => onToggleCustomLocationFooter(e.target.checked)}
                />
                <span>Dùng Footer riêng cho cơ sở này</span>
              </label>
            </div>
          )}

          {tab === 'layout' ? (
            <>
              <div className="studio-field">
                <span className="studio-label">1. Kiểu bố cục Footer (4 mẫu)</span>
                <div className="studio-variant-list">
                  {FOOTER_LAYOUT_OPTIONS.map((opt) => {
                    const active = footerConfig.layout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`studio-variant-pill${active ? ' is-active' : ''}`}
                        onClick={() => patchConfig({ layout: opt.id as FooterLayoutId })}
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
                <label className="studio-label" htmlFor="ftr-tone">
                  Tông nền chân trang
                </label>
                <select
                  id="ftr-tone"
                  className="studio-select"
                  value={footerConfig.tone}
                  onChange={(e) => patchConfig({ tone: e.target.value as FooterTone })}
                >
                  <option value="surface_alt">Nền phụ dịu mắt (Surface Alt)</option>
                  <option value="surface">Nền thẻ chính (Surface)</option>
                  <option value="paper">Nền trang (Paper / Background)</option>
                  <option value="accent_dark">Nền màu chủ đạo đậm (Accent Dark)</option>
                </select>
              </div>

              <div className="studio-field">
                <div className="studio-group-head">
                  <label className="studio-label" htmlFor="ftr-custom-bg">
                    Màu nền Hex riêng cho Footer
                  </label>
                  {footerConfig.customBg && (
                    <button
                      type="button"
                      className="studio-link-btn"
                      onClick={() => patchConfig({ customBg: '' })}
                    >
                      Xóa màu riêng
                    </button>
                  )}
                </div>
                <HexColorInput
                  id="ftr-custom-bg"
                  value={footerConfig.customBg}
                  pickerFallback="#EFE8DA"
                  allowEmpty
                  placeholder="Để trống để theo Tông nền"
                  ariaLabel="Màu nền Hex riêng cho Footer"
                  onCommit={(hex) => patchConfig({ customBg: hex })}
                />
              </div>

              {/* Brand & Logo */}
              <div className="studio-group">
                <div className="studio-group-head">
                  <span className="studio-group-title">Thương hiệu &amp; Mô tả</span>
                  <label className="studio-btn-xs" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
                    <Upload size={11} aria-hidden="true" />
                    <span>{uploading ? 'Đang tải...' : 'Tải logo'}</span>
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
                  <label className="studio-label">URL logo Footer (tùy chọn)</label>
                  <input
                    className="studio-input-sm"
                    placeholder="Để trống để dùng tên thương hiệu"
                    value={footerConfig.logoUrl}
                    onChange={(e) => patchConfig({ logoUrl: e.target.value })}
                  />
                  {sanitizeUrl(footerConfig.logoUrl) && (
                    <div className="studio-img-preview" style={{ padding: '0.5rem', background: '#f8fafc' }}>
                      <img
                        src={sanitizeUrl(footerConfig.logoUrl)}
                        alt="Footer logo"
                        style={{ height: '40px', width: 'auto', objectFit: 'contain', marginInline: 'auto' }}
                      />
                    </div>
                  )}
                </div>

                <div className="studio-field">
                  <label className="studio-label">Mô tả ngắn dưới thương hiệu</label>
                  <textarea
                    className="studio-textarea"
                    rows={2}
                    value={footerConfig.description}
                    onChange={(e) => patchConfig({ description: e.target.value })}
                  />
                </div>
              </div>

              {/* CTA Banner (cho cta_split) */}
              <div className="studio-group">
                <div className="studio-group-title">Banner CTA đầu Footer (cho kiểu CTA Split)</div>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={footerConfig.ctaBanner.enabled}
                    onChange={(e) =>
                      patchConfig({
                        ctaBanner: { ...footerConfig.ctaBanner, enabled: e.target.checked },
                      })
                    }
                  />
                  <span>Hiển thị khung CTA nổi bật ở kiểu CTA Split</span>
                </label>
                <div className="studio-field">
                  <label className="studio-label">Tiêu đề CTA</label>
                  <input
                    className="studio-input-sm"
                    value={footerConfig.ctaBanner.title}
                    onChange={(e) =>
                      patchConfig({
                        ctaBanner: { ...footerConfig.ctaBanner, title: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="studio-field">
                  <label className="studio-label">Mô tả phụ CTA</label>
                  <textarea
                    className="studio-textarea"
                    rows={2}
                    value={footerConfig.ctaBanner.subtitle}
                    onChange={(e) =>
                      patchConfig({
                        ctaBanner: { ...footerConfig.ctaBanner, subtitle: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="studio-grid-2">
                  <div className="studio-field">
                    <label className="studio-label">Chữ nút CTA</label>
                    <input
                      className="studio-input-sm"
                      value={footerConfig.ctaBanner.buttonLabel}
                      onChange={(e) =>
                        patchConfig({
                          ctaBanner: { ...footerConfig.ctaBanner, buttonLabel: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="studio-field">
                    <label className="studio-label">Đường dẫn CTA</label>
                    <input
                      className="studio-input-sm"
                      value={footerConfig.ctaBanner.buttonHref}
                      onChange={(e) =>
                        patchConfig({
                          ctaBanner: { ...footerConfig.ctaBanner, buttonHref: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Contact & Bottom Bar */}
              <div className="studio-group">
                <div className="studio-group-title">Liên hệ, Bản quyền &amp; Wordmark</div>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={footerConfig.showContactBlock}
                    onChange={(e) => patchConfig({ showContactBlock: e.target.checked })}
                  />
                  <span>Hiển thị cột thông tin liên hệ (địa chỉ, hotline, email)</span>
                </label>

                <div className="studio-field">
                  <label className="studio-label">Giờ hỗ trợ lễ tân</label>
                  <input
                    className="studio-input-sm"
                    value={footerConfig.supportHours}
                    onChange={(e) => patchConfig({ supportHours: e.target.value })}
                  />
                </div>

                <div className="studio-field">
                  <label className="studio-label">
                    Dòng bản quyền (hỗ trợ <code>{'{year}'}</code> và <code>{'{brand}'}</code>)
                  </label>
                  <input
                    className="studio-input-sm"
                    value={footerConfig.copyrightText}
                    onChange={(e) => patchConfig({ copyrightText: e.target.value })}
                  />
                </div>

                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={footerConfig.showGiantWordmark}
                    onChange={(e) => patchConfig({ showGiantWordmark: e.target.checked })}
                  />
                  <span>Hiện Wordmark khổ lớn (cho kiểu Editorial Wordmark)</span>
                </label>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={footerConfig.showBackToTop}
                    onChange={(e) => patchConfig({ showBackToTop: e.target.checked })}
                  />
                  <span>Hiện nút &ldquo;Trở về đầu trang&rdquo;</span>
                </label>
                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={footerConfig.showAdminLink}
                    onChange={(e) => patchConfig({ showAdminLink: e.target.checked })}
                  />
                  <span>Hiện liên kết &ldquo;Quản trị CMS&rdquo;</span>
                </label>
              </div>
            </>
          ) : (
            <>
              {/* Columns */}
              <div className="studio-group">
                <div className="studio-group-title">
                  Các cột liên kết ({footerConfig.columns.length}/{MAX_FOOTER_COLUMNS})
                </div>

                <label className="studio-checkbox">
                  <input
                    type="checkbox"
                    checked={footerConfig.autoIncludeLocationsColumn}
                    onChange={(e) => patchConfig({ autoIncludeLocationsColumn: e.target.checked })}
                  />
                  <span>Tự thêm cột danh sách cơ sở LOM</span>
                </label>

                <SortableNestedList<FooterColumn>
                  listKey="footer-columns"
                  items={footerConfig.columns}
                  addLabel="Thêm cột liên kết"
                  onAdd={() => {
                    if (footerConfig.columns.length >= MAX_FOOTER_COLUMNS) {
                      onNotice({
                        tone: 'err',
                        text: `Footer hỗ trợ tối đa ${MAX_FOOTER_COLUMNS} cột liên kết tùy chỉnh.`,
                      });
                      return;
                    }
                    patchConfig({
                      columns: [
                        ...footerConfig.columns,
                        {
                          id: makeColId(),
                          heading: `Cột ${footerConfig.columns.length + 1}`,
                          links: [{ id: makeLinkId(), label: 'Trang chủ', href: '/' }],
                        },
                      ],
                    });
                  }}
                  onReorder={(nextCols) => patchConfig({ columns: nextCols })}
                  onDelete={(colIdx) => {
                    const copy = [...footerConfig.columns];
                    copy.splice(colIdx, 1);
                    patchConfig({ columns: copy });
                  }}
                  renderFields={(col, colIdx) => {
                    const updateCol = (nextCol: FooterColumn) => {
                      const copy = footerConfig.columns.map((c, i) => (i === colIdx ? nextCol : c));
                      patchConfig({ columns: copy });
                    };
                    return (
                      <div className="studio-stack" style={{ gap: '0.5rem' }}>
                        <div className="studio-field">
                          <label className="studio-label">Tiêu đề cột</label>
                          <input
                            className="studio-input-sm"
                            value={col.heading}
                            onChange={(e) => updateCol({ ...col, heading: e.target.value })}
                          />
                        </div>

                        <SortableNestedList<FooterLinkItem>
                          listKey={`footer-links-${col.id}`}
                          items={col.links}
                          addLabel="Thêm link"
                          onAdd={() => {
                            if (col.links.length >= MAX_FOOTER_LINKS_PER_COLUMN) {
                              onNotice({
                                tone: 'err',
                                text: `Mỗi cột tối đa ${MAX_FOOTER_LINKS_PER_COLUMN} liên kết.`,
                              });
                              return;
                            }
                            updateCol({
                              ...col,
                              links: [
                                ...col.links,
                                { id: makeLinkId(), label: 'Liên kết mới', href: '/phong' },
                              ],
                            });
                          }}
                          onReorder={(nextLinks) => updateCol({ ...col, links: nextLinks })}
                          onDelete={(linkIdx) => {
                            const nextLinks = [...col.links];
                            nextLinks.splice(linkIdx, 1);
                            updateCol({ ...col, links: nextLinks });
                          }}
                          renderFields={(lnk, linkIdx) => {
                            const updateLink = (patch: Partial<FooterLinkItem>) => {
                              const nextLinks = col.links.map((item, j) =>
                                j === linkIdx ? { ...item, ...patch } : item,
                              );
                              updateCol({ ...col, links: nextLinks });
                            };
                            const safeHref = lnk.href ? sanitizeLinkHref(lnk.href, '') : '';
                            return (
                              <>
                                <div className="studio-grid-2">
                                  <div className="studio-field">
                                    <label className="studio-label">Nhãn</label>
                                    <input
                                      className="studio-input-sm"
                                      value={lnk.label}
                                      onChange={(e) => updateLink({ label: e.target.value })}
                                    />
                                  </div>
                                  <div className="studio-field">
                                    <label className="studio-label">URL</label>
                                    <input
                                      className="studio-input-sm"
                                      value={lnk.href}
                                      onChange={(e) => updateLink({ href: e.target.value })}
                                    />
                                  </div>
                                </div>
                                {lnk.href && !safeHref && (
                                  <div className="studio-validation-msg is-warn">
                                    URL không hợp lệ.
                                  </div>
                                )}
                              </>
                            );
                          }}
                        />
                      </div>
                    );
                  }}
                />
              </div>

              {/* Social Links */}
              <div className="studio-group">
                <div className="studio-group-title">Mạng xã hội (chỉ nhận https://)</div>
                {SOCIAL_FIELDS.map(({ key, label, placeholder }) => {
                  const val = footerConfig.socials[key];
                  const isInvalid = Boolean(val.trim()) && !sanitizeSocialUrl(val);
                  return (
                    <div key={key} className="studio-field">
                      <label className="studio-label" htmlFor={`ftr-soc-${key}`}>
                        {label}
                      </label>
                      <input
                        id={`ftr-soc-${key}`}
                        className="studio-input-sm"
                        placeholder={placeholder}
                        value={val}
                        onChange={(e) =>
                          patchConfig({
                            socials: { ...footerConfig.socials, [key]: e.target.value },
                          })
                        }
                      />
                      {isInvalid && (
                        <div className="studio-validation-msg is-warn">
                          Chỉ chấp nhận đường dẫn https:// hoặc http:// hợp lệ.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div style={{ paddingTop: '0.65rem', borderTop: '1px solid #e5e7eb' }}>
            <button type="button" className="studio-btn-sm" onClick={onResetDefault}>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Khôi phục mặc định Footer</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
