'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Paintbrush,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { BLOCK_REGISTRY, FEATURE_ICON_OPTIONS } from '@/lib/blocks/registry';
import { sanitizeMapEmbedUrl, sanitizeVideoEmbedUrl } from '@/lib/blocks/schema';
import { sanitizeHexColor } from '@/lib/themes';
import type {
  BlockPadding,
  BlockStyleTokens,
  BlockTone,
  BlockWidth,
  MergedLocation,
  PageBlock,
} from '@/lib/types';
import { SortableNestedList } from './SortableNestedList';

interface BlockInspectorPanelProps {
  block: PageBlock | null;
  locations: MergedLocation[];
  onUpdateBlock: (instanceId: string, updater: (prev: PageBlock) => PageBlock) => void;
  onToggleEnabled: (instanceId: string) => void;
  onDuplicateBlock: (instanceId: string) => void;
  onDeleteBlock: (instanceId: string) => void;
  onResetBlockDefault: (instanceId: string) => void;
  onNotice: (notice: { tone: 'ok' | 'err'; text: string }) => void;
}

type InspectorTab = 'content' | 'style';

interface GalleryItem {
  id: string;
  imageUrl: string;
  caption: string;
  tag: string;
}

interface FeatureItem {
  id: string;
  icon: string;
  title: string;
  description: string;
}

interface TestimonialItem {
  id: string;
  quote: string;
  author: string;
  roleOrStay: string;
  locationCode: string;
  rating: number;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

function getStr(props: Record<string, unknown>, key: string): string {
  return typeof props[key] === 'string' ? (props[key] as string) : '';
}

function getNum(props: Record<string, unknown>, key: string, fallback: number): number {
  const n = Number(props[key]);
  return Number.isFinite(n) ? n : fallback;
}

function getBool(props: Record<string, unknown>, key: string, fallback: boolean): boolean {
  return typeof props[key] === 'boolean' ? (props[key] as boolean) : fallback;
}

function getArr<T>(props: Record<string, unknown>, key: string): T[] {
  return Array.isArray(props[key]) ? (props[key] as T[]) : [];
}

export function BlockInspectorPanel({
  block,
  locations,
  onUpdateBlock,
  onToggleEnabled,
  onDuplicateBlock,
  onDeleteBlock,
  onResetBlockDefault,
  onNotice,
}: BlockInspectorPanelProps) {
  const [tab, setTab] = useState<InspectorTab>('content');
  const [uploading, setUploading] = useState(false);
  const [previewMd, setPreviewMd] = useState(false);

  if (!block) {
    return (
      <aside className="studio-col studio-col-right" aria-label="Thuộc tính khối">
        <div className="studio-col-scroll">
          <div className="studio-empty-panel" style={{ marginTop: '2rem' }}>
            <SlidersHorizontal size={22} aria-hidden="true" />
            <div style={{ fontWeight: 600 }}>Chưa chọn khối nào</div>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#6b7280' }}>
              Hãy bấm vào một khối trong cột <strong>Khối trang</strong> bên trái hoặc bấm trực tiếp lên khối trong khung xem trước để chỉnh sửa nội dung và giao diện.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const meta = BLOCK_REGISTRY[block.type];
  const props = block.props;
  const style: BlockStyleTokens = block.style ?? {};
  const isLomDataLocked =
    block.type === 'rooms' ||
    block.type === 'promotions' ||
    block.type === 'booking_bar' ||
    block.type === 'articles';

  function setProp(key: string, value: unknown) {
    if (!block) return;
    onUpdateBlock(block.instanceId, (prev) => ({
      ...prev,
      props: { ...prev.props, [key]: value },
    }));
  }

  function setStyleField<K extends keyof BlockStyleTokens>(
    key: K,
    value: BlockStyleTokens[K] | undefined,
  ) {
    if (!block) return;
    onUpdateBlock(block.instanceId, (prev) => {
      const nextStyle: BlockStyleTokens = { ...(prev.style ?? {}) };
      if (value === undefined || value === '') {
        delete nextStyle[key];
      } else {
        nextStyle[key] = value;
      }
      return {
        ...prev,
        style: Object.keys(nextStyle).length > 0 ? nextStyle : undefined,
      };
    });
  }

  async function uploadBlockImage(file: File | undefined, onSuccess: (url: string) => void) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set('file', file);
      fd.set('folder', 'blocks');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        onNotice({ tone: 'err', text: json.message || 'Không tải ảnh lên được.' });
      } else {
        onSuccess(String(json.url));
        onNotice({ tone: 'ok', text: 'Đã tải ảnh khối lên thành công.' });
      }
    } catch {
      onNotice({ tone: 'err', text: 'Lỗi kết nối khi tải ảnh lên máy chủ.' });
    } finally {
      setUploading(false);
    }
  }

  function renderImageField(label: string, value: string, onChange: (next: string) => void) {
    return (
      <div className="studio-field">
        <div className="studio-group-head">
          <span className="studio-label">{label}</span>
          <label className="studio-btn-xs" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
            <Upload size={11} aria-hidden="true" />
            <span>{uploading ? 'Đang tải...' : 'Tải ảnh lên'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: 'none' }}
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.currentTarget.value = '';
                void uploadBlockImage(file, onChange);
              }}
            />
          </label>
        </div>
        <input
          type="text"
          className="studio-input-sm"
          placeholder="/images/... hoặc https://..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && (
          <div className="studio-img-preview">
            <img src={value} alt={label} />
          </div>
        )}
      </div>
    );
  }

  function renderLocationSelect(label: string, propKey: string, emptyLabel = 'Tất cả cơ sở LOM') {
    return (
      <div className="studio-field">
        <label className="studio-label" htmlFor={`insp-${block?.instanceId}-${propKey}`}>
          {label}
        </label>
        <select
          id={`insp-${block?.instanceId}-${propKey}`}
          className="studio-select"
          value={getStr(props, propKey)}
          onChange={(e) => setProp(propKey, e.target.value)}
        >
          <option value="">{emptyLabel}</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.code.toUpperCase()}>
              {loc.name} ({loc.code.toUpperCase()})
            </option>
          ))}
        </select>
      </div>
    );
  }

  function renderContentFields() {
    if (!block) return null;

    switch (block.type) {
      case 'hero':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Huy hiệu phía trên (Badge)</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'badge')}
                onChange={(e) => setProp('badge', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Tiêu đề chính (H1)</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả ngắn</label>
              <textarea
                className="studio-textarea"
                rows={3}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            {renderImageField('Ảnh bìa Hero', getStr(props, 'imageUrl'), (url) =>
              setProp('imageUrl', url),
            )}
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Nút CTA chính</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'primaryCtaText')}
                  onChange={(e) => setProp('primaryCtaText', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Link CTA chính</label>
                <input
                  className="studio-input-sm"
                  placeholder="#tim-phong"
                  value={getStr(props, 'primaryCtaHref')}
                  onChange={(e) => setProp('primaryCtaHref', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Nút CTA phụ</label>
                <input
                  className="studio-input-sm"
                  placeholder="Để trống để hiện số phòng"
                  value={getStr(props, 'secondaryCtaText')}
                  onChange={(e) => setProp('secondaryCtaText', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Link CTA phụ</label>
                <input
                  className="studio-input-sm"
                  placeholder="/phong"
                  value={getStr(props, 'secondaryCtaHref')}
                  onChange={(e) => setProp('secondaryCtaHref', e.target.value)}
                />
              </div>
            </div>
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">
                  Độ tối lớp phủ ({getNum(props, 'overlayOpacity', 52)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={85}
                  value={getNum(props, 'overlayOpacity', 52)}
                  onChange={(e) => setProp('overlayOpacity', Number(e.target.value))}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Căn lề nội dung</label>
                <select
                  className="studio-select"
                  value={props.align === 'center' ? 'center' : 'left'}
                  onChange={(e) => setProp('align', e.target.value)}
                >
                  <option value="left">Căn trái Editorial</option>
                  <option value="center">Căn giữa</option>
                </select>
              </div>
            </div>
          </div>
        );

      case 'booking_bar':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề (khi ở dạng Thẻ tiêu chuẩn)</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả hướng dẫn</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            {renderLocationSelect(
              'Cơ sở chọn sẵn mặc định',
              'defaultLocationCode',
              'Tự chọn cơ sở đầu tiên từ LOM',
            )}
          </div>
        );

      case 'rooms':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề khối</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            {renderLocationSelect('Lọc phòng theo cơ sở LOM', 'locationCode')}
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Số cột lưới phòng</label>
                <select
                  className="studio-select"
                  value={String(getNum(props, 'columns', 2))}
                  onChange={(e) => setProp('columns', Number(e.target.value) === 3 ? 3 : 2)}
                >
                  <option value="2">2 cột (Editorial rộng)</option>
                  <option value="3">3 cột (Hiển thị nhiều)</option>
                </select>
              </div>
              <div className="studio-field">
                <label className="studio-label">Số phòng tối đa (1–24)</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  className="studio-input-sm"
                  value={getNum(props, 'maxItems', 6)}
                  onChange={(e) => setProp('maxItems', Math.min(24, Math.max(1, Number(e.target.value) || 6)))}
                />
              </div>
            </div>
            <label className="studio-checkbox">
              <input
                type="checkbox"
                checked={getBool(props, 'showProperties', true)}
                onChange={(e) => setProp('showProperties', e.target.checked)}
              />
              <span>Hiển thị thẻ ảnh cơ sở phía trên lưới phòng</span>
            </label>
            <label className="studio-checkbox">
              <input
                type="checkbox"
                checked={getBool(props, 'showCta', true)}
                onChange={(e) => setProp('showCta', e.target.checked)}
              />
              <span>Hiển thị nút &ldquo;Xem tất cả phòng&rdquo;</span>
            </label>
            {getBool(props, 'showCta', true) && (
              <div className="studio-field">
                <label className="studio-label">Nhãn nút CTA (tùy chọn)</label>
                <input
                  className="studio-input-sm"
                  placeholder="Để trống để tự đếm số phòng"
                  value={getStr(props, 'ctaLabel')}
                  onChange={(e) => setProp('ctaLabel', e.target.value)}
                />
              </div>
            )}
          </div>
        );

      case 'promotions':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề khối</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            {renderLocationSelect('Lọc ưu đãi theo cơ sở LOM', 'locationCode')}
            <div className="studio-field">
              <label className="studio-label">Số quy tắc hiển thị tối đa (1–12)</label>
              <input
                type="number"
                min={1}
                max={12}
                className="studio-input-sm"
                value={getNum(props, 'maxItems', 6)}
                onChange={(e) => setProp('maxItems', Math.min(12, Math.max(1, Number(e.target.value) || 6)))}
              />
            </div>
          </div>
        );

      case 'articles':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề khối</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            {renderLocationSelect('Lọc bài viết theo cơ sở', 'locationCode')}
            <div className="studio-field">
              <label className="studio-label">Số bài tối đa (1–12)</label>
              <input
                type="number"
                min={1}
                max={12}
                className="studio-input-sm"
                value={getNum(props, 'maxItems', 3)}
                onChange={(e) => setProp('maxItems', Math.min(12, Math.max(1, Number(e.target.value) || 3)))}
              />
            </div>
          </div>
        );

      case 'story':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề câu chuyện</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <div className="studio-group-head">
                <span className="studio-label">Nội dung Markdown an toàn</span>
                <button
                  type="button"
                  className="studio-btn-xs"
                  onClick={() => setPreviewMd((v) => !v)}
                >
                  {previewMd ? 'Soạn thảo' : 'Xem trước Markdown'}
                </button>
              </div>
              {previewMd ? (
                <div className="studio-md-preview">
                  <SafeMarkdown markdown={getStr(props, 'markdown')} />
                </div>
              ) : (
                <textarea
                  className="studio-textarea"
                  rows={6}
                  value={getStr(props, 'markdown')}
                  onChange={(e) => setProp('markdown', e.target.value)}
                />
              )}
            </div>
            {renderImageField('Ảnh minh họa (để trống dùng ảnh LOM)', getStr(props, 'imageUrl'), (url) =>
              setProp('imageUrl', url),
            )}
            <label className="studio-checkbox">
              <input
                type="checkbox"
                checked={getBool(props, 'showLocations', true)}
                onChange={(e) => setProp('showLocations', e.target.checked)}
              />
              <span>Hiển thị danh sách cơ sở LOM &amp; giờ nhận/trả</span>
            </label>
          </div>
        );

      case 'rich_text':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Nhãn nhỏ phía trên (Eyebrow)</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'eyebrow')}
                onChange={(e) => setProp('eyebrow', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Tiêu đề mục</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <div className="studio-group-head">
                <span className="studio-label">Nội dung Markdown an toàn</span>
                <button
                  type="button"
                  className="studio-btn-xs"
                  onClick={() => setPreviewMd((v) => !v)}
                >
                  {previewMd ? 'Soạn thảo' : 'Xem trước Markdown'}
                </button>
              </div>
              {previewMd ? (
                <div className="studio-md-preview">
                  <SafeMarkdown markdown={getStr(props, 'markdown')} />
                </div>
              ) : (
                <textarea
                  className="studio-textarea"
                  rows={6}
                  value={getStr(props, 'markdown')}
                  onChange={(e) => setProp('markdown', e.target.value)}
                />
              )}
            </div>
            {renderImageField('Ảnh minh họa (tùy chọn)', getStr(props, 'imageUrl'), (url) =>
              setProp('imageUrl', url),
            )}
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Nhãn nút CTA</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'ctaLabel')}
                  onChange={(e) => setProp('ctaLabel', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Đường dẫn CTA</label>
                <input
                  className="studio-input-sm"
                  placeholder="/phong"
                  value={getStr(props, 'ctaHref')}
                  onChange={(e) => setProp('ctaHref', e.target.value)}
                />
              </div>
            </div>
          </div>
        );

      case 'gallery': {
        const items = getArr<GalleryItem>(props, 'items');
        const setItems = (next: GalleryItem[]) => setProp('items', next);
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề album</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả album</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            <SortableNestedList<GalleryItem>
              listKey={`gallery-${block.instanceId}`}
              items={items}
              addLabel="Thêm ảnh"
              onAdd={() =>
                setItems([
                  ...items,
                  {
                    id: `gal_${Date.now().toString(36)}`,
                    imageUrl: '/images/room-deluxe.jpg',
                    caption: 'Góc không gian mới',
                    tag: 'Không gian',
                  },
                ])
              }
              onReorder={setItems}
              onDelete={(idx) => setItems(items.filter((_, i) => i !== idx))}
              renderFields={(item, idx) => (
                <div className="studio-stack" style={{ gap: '0.45rem' }}>
                  {renderImageField('Ảnh', item.imageUrl, (url) => {
                    const copy = [...items];
                    copy[idx] = { ...item, imageUrl: url };
                    setItems(copy);
                  })}
                  <input
                    className="studio-input-sm"
                    placeholder="Chú thích ảnh"
                    value={item.caption ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, caption: e.target.value };
                      setItems(copy);
                    }}
                  />
                  <input
                    className="studio-input-sm"
                    placeholder="Nhãn góc ảnh (vd: Sân vườn)"
                    value={item.tag ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, tag: e.target.value };
                      setItems(copy);
                    }}
                  />
                </div>
              )}
            />
          </div>
        );
      }

      case 'features': {
        const items = getArr<FeatureItem>(props, 'items');
        const setItems = (next: FeatureItem[]) => setProp('items', next);
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề mục</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            <SortableNestedList<FeatureItem>
              listKey={`features-${block.instanceId}`}
              items={items}
              addLabel="Thêm tiện ích"
              onAdd={() =>
                setItems([
                  ...items,
                  {
                    id: `feat_${Date.now().toString(36)}`,
                    icon: 'sparkles',
                    title: 'Tiện ích mới',
                    description: 'Mô tả ngắn về tiện ích dành cho khách lưu trú.',
                  },
                ])
              }
              onReorder={setItems}
              onDelete={(idx) => setItems(items.filter((_, i) => i !== idx))}
              renderFields={(item, idx) => (
                <div className="studio-stack" style={{ gap: '0.45rem' }}>
                  <select
                    className="studio-select"
                    value={item.icon || 'sparkles'}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, icon: e.target.value };
                      setItems(copy);
                    }}
                  >
                    {FEATURE_ICON_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    className="studio-input-sm"
                    placeholder="Tên tiện ích"
                    value={item.title ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, title: e.target.value };
                      setItems(copy);
                    }}
                  />
                  <textarea
                    className="studio-textarea"
                    rows={2}
                    placeholder="Mô tả ngắn"
                    value={item.description ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, description: e.target.value };
                      setItems(copy);
                    }}
                  />
                </div>
              )}
            />
          </div>
        );
      }

      case 'testimonials': {
        const items = getArr<TestimonialItem>(props, 'items');
        const setItems = (next: TestimonialItem[]) => setProp('items', next);
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề mục</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            <SortableNestedList<TestimonialItem>
              listKey={`testimonials-${block.instanceId}`}
              items={items}
              addLabel="Thêm đánh giá"
              onAdd={() =>
                setItems([
                  ...items,
                  {
                    id: `rev_${Date.now().toString(36)}`,
                    quote: 'Không gian sạch đẹp, nhân viên chu đáo và đặt phòng rất thuận tiện.',
                    author: 'Khách lưu trú',
                    roleOrStay: 'Lưu trú cuối tuần',
                    locationCode: locations[0]?.code.toUpperCase() || '',
                    rating: 5,
                  },
                ])
              }
              onReorder={setItems}
              onDelete={(idx) => setItems(items.filter((_, i) => i !== idx))}
              renderFields={(item, idx) => (
                <div className="studio-stack" style={{ gap: '0.45rem' }}>
                  <textarea
                    className="studio-textarea"
                    rows={3}
                    placeholder="Nội dung nhận xét"
                    value={item.quote ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, quote: e.target.value };
                      setItems(copy);
                    }}
                  />
                  <div className="studio-grid-2">
                    <input
                      className="studio-input-sm"
                      placeholder="Tên khách"
                      value={item.author ?? ''}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...item, author: e.target.value };
                        setItems(copy);
                      }}
                    />
                    <select
                      className="studio-select"
                      value={String(item.rating ?? 5)}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...item, rating: Number(e.target.value) };
                        setItems(copy);
                      }}
                    >
                      <option value="5">5 sao ★★★★★</option>
                      <option value="4">4 sao ★★★★</option>
                      <option value="3">3 sao ★★★</option>
                      <option value="2">2 sao ★★</option>
                      <option value="1">1 sao ★</option>
                    </select>
                  </div>
                  <div className="studio-grid-2">
                    <input
                      className="studio-input-sm"
                      placeholder="Nhãn lưu trú (vd: 3 đêm · Suite)"
                      value={item.roleOrStay ?? ''}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...item, roleOrStay: e.target.value };
                        setItems(copy);
                      }}
                    />
                    <input
                      className="studio-input-sm"
                      placeholder="Mã cơ sở (vd: HN)"
                      value={item.locationCode ?? ''}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx] = { ...item, locationCode: e.target.value.toUpperCase() };
                        setItems(copy);
                      }}
                    />
                  </div>
                </div>
              )}
            />
          </div>
        );
      }

      case 'faq': {
        const items = getArr<FaqItem>(props, 'items');
        const setItems = (next: FaqItem[]) => setProp('items', next);
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề mục</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            <SortableNestedList<FaqItem>
              listKey={`faq-${block.instanceId}`}
              items={items}
              addLabel="Thêm câu hỏi"
              onAdd={() =>
                setItems([
                  ...items,
                  {
                    id: `faq_${Date.now().toString(36)}`,
                    question: 'Câu hỏi mới của khách đặt phòng?',
                    answer: 'Nội dung giải đáp rõ ràng và ngắn gọn.',
                  },
                ])
              }
              onReorder={setItems}
              onDelete={(idx) => setItems(items.filter((_, i) => i !== idx))}
              renderFields={(item, idx) => (
                <div className="studio-stack" style={{ gap: '0.45rem' }}>
                  <input
                    className="studio-input-sm"
                    placeholder="Câu hỏi"
                    value={item.question ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, question: e.target.value };
                      setItems(copy);
                    }}
                  />
                  <textarea
                    className="studio-textarea"
                    rows={3}
                    placeholder="Câu trả lời"
                    value={item.answer ?? ''}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx] = { ...item, answer: e.target.value };
                      setItems(copy);
                    }}
                  />
                </div>
              )}
            />
          </div>
        );
      }

      case 'map_embed': {
        const rawEmbed = getStr(props, 'embedUrl');
        const address = getStr(props, 'address');
        const sanitizedEmbed = sanitizeMapEmbedUrl(rawEmbed, address);
        const rawProvidedButRejected = Boolean(rawEmbed.trim()) && sanitizeMapEmbedUrl(rawEmbed) === '';
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề khối</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả phụ</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Địa chỉ cơ sở</label>
              <input
                className="studio-input-sm"
                value={address}
                onChange={(e) => setProp('address', e.target.value)}
              />
            </div>
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Giờ phục vụ</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'hours')}
                  onChange={(e) => setProp('hours', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Số hotline</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'phone')}
                  onChange={(e) => setProp('phone', e.target.value)}
                />
              </div>
            </div>
            <div className="studio-field">
              <label className="studio-label">URL Google Maps Embed (tùy chọn)</label>
              <input
                className="studio-input-sm"
                placeholder="https://www.google.com/maps/embed?..."
                value={rawEmbed}
                onChange={(e) => setProp('embedUrl', e.target.value)}
              />
              {rawProvidedButRejected ? (
                <div className="studio-validation-msg is-warn">
                  <AlertTriangle size={12} />
                  <span>Chỉ chấp nhận URL google.com/maps/embed hoặc maps.google.com/...output=embed. Đang tự dùng địa chỉ thay thế.</span>
                </div>
              ) : sanitizedEmbed ? (
                <div className="studio-validation-msg is-ok">
                  <CheckCircle2 size={12} />
                  <span>Liên kết Google Maps nhúng hợp lệ và an toàn.</span>
                </div>
              ) : null}
            </div>
            <div className="studio-field">
              <label className="studio-label">Ghi chú di chuyển</label>
              <textarea
                className="studio-textarea"
                rows={2}
                value={getStr(props, 'note')}
                onChange={(e) => setProp('note', e.target.value)}
              />
            </div>
          </div>
        );
      }

      case 'video_showcase': {
        const rawVideo = getStr(props, 'videoUrl');
        const safeVideo = sanitizeVideoEmbedUrl(rawVideo);
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Nhãn nhỏ (Eyebrow)</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'eyebrow')}
                onChange={(e) => setProp('eyebrow', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Tiêu đề video</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả ngắn</label>
              <textarea
                className="studio-textarea"
                rows={3}
                value={getStr(props, 'description')}
                onChange={(e) => setProp('description', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Liên kết YouTube hoặc Vimeo</label>
              <input
                className="studio-input-sm"
                placeholder="https://www.youtube.com/watch?v=... hoặc https://vimeo.com/..."
                value={rawVideo}
                onChange={(e) => setProp('videoUrl', e.target.value)}
              />
              {rawVideo.trim() && !safeVideo ? (
                <div className="studio-validation-msg is-warn">
                  <AlertTriangle size={12} />
                  <span>Liên kết chưa hợp lệ. Chỉ hỗ trợ tên miền YouTube hoặc Vimeo chính thức.</span>
                </div>
              ) : safeVideo ? (
                <div className="studio-validation-msg is-ok">
                  <CheckCircle2 size={12} />
                  <span>Đã chuẩn hóa nhúng an toàn: {safeVideo}</span>
                </div>
              ) : null}
            </div>
            {renderImageField('Ảnh bìa dự phòng (khi chưa gắn video)', getStr(props, 'posterUrl'), (url) =>
              setProp('posterUrl', url),
            )}
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Nhãn nút CTA</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'ctaLabel')}
                  onChange={(e) => setProp('ctaLabel', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Link CTA</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'ctaHref')}
                  onChange={(e) => setProp('ctaHref', e.target.value)}
                />
              </div>
            </div>
          </div>
        );
      }

      case 'promo_countdown':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Nhãn nổi bật (Badge)</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'badge')}
                onChange={(e) => setProp('badge', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Tiêu đề ưu đãi</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả điều kiện</label>
              <textarea
                className="studio-textarea"
                rows={3}
                value={getStr(props, 'description')}
                onChange={(e) => setProp('description', e.target.value)}
              />
            </div>
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Ngày kết thúc (YYYY-MM-DD)</label>
                <input
                  type="date"
                  className="studio-input-sm tabular-nums"
                  value={getStr(props, 'endAt').slice(0, 10)}
                  onChange={(e) => setProp('endAt', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Mã ưu đãi LOM</label>
                <input
                  className="studio-input-sm"
                  placeholder="WELCOME10"
                  value={getStr(props, 'voucherCode')}
                  onChange={(e) => setProp('voucherCode', e.target.value.toUpperCase())}
                />
              </div>
            </div>
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Nhãn nút CTA</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'ctaLabel')}
                  onChange={(e) => setProp('ctaLabel', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Link CTA</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'ctaHref')}
                  onChange={(e) => setProp('ctaHref', e.target.value)}
                />
              </div>
            </div>
          </div>
        );

      case 'contact':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Tiêu đề kêu gọi</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'title')}
                onChange={(e) => setProp('title', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">Mô tả ngắn</label>
              <textarea
                className="studio-textarea"
                rows={3}
                value={getStr(props, 'subtitle')}
                onChange={(e) => setProp('subtitle', e.target.value)}
              />
            </div>
            {renderImageField('Ảnh nền Banner (tùy chọn)', getStr(props, 'imageUrl'), (url) =>
              setProp('imageUrl', url),
            )}
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Nhãn nút chính</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'primaryCtaLabel')}
                  onChange={(e) => setProp('primaryCtaLabel', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Link nút chính</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'primaryCtaHref')}
                  onChange={(e) => setProp('primaryCtaHref', e.target.value)}
                />
              </div>
            </div>
            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label">Hotline (để trống dùng chung)</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'phone')}
                  onChange={(e) => setProp('phone', e.target.value)}
                />
              </div>
              <div className="studio-field">
                <label className="studio-label">Email liên hệ</label>
                <input
                  className="studio-input-sm"
                  value={getStr(props, 'email')}
                  onChange={(e) => setProp('email', e.target.value)}
                />
              </div>
            </div>
            <div className="studio-field">
              <label className="studio-label">Địa chỉ</label>
              <input
                className="studio-input-sm"
                value={getStr(props, 'address')}
                onChange={(e) => setProp('address', e.target.value)}
              />
            </div>
          </div>
        );

      case 'spacer_divider':
        return (
          <div className="studio-stack">
            <div className="studio-field">
              <label className="studio-label">Chữ giữa đường kẻ (kiểu Có điểm nhấn)</label>
              <input
                className="studio-input-sm"
                placeholder="Để trống sẽ hiện ký hiệu ✦"
                value={getStr(props, 'label')}
                onChange={(e) => setProp('label', e.target.value)}
              />
            </div>
            <div className="studio-field">
              <label className="studio-label">
                Chiều cao đệm: {getNum(props, 'heightPx', 32)}px
              </label>
              <input
                type="range"
                min={8}
                max={160}
                step={4}
                value={getNum(props, 'heightPx', 32)}
                onChange={(e) => setProp('heightPx', Number(e.target.value))}
              />
            </div>
          </div>
        );
    }
  }

  return (
    <aside className="studio-col studio-col-right" aria-label="Trình chỉnh sửa khối">
      <div className="studio-inspector-head">
        <div>
          <div className="studio-inspector-title-row">
            <strong>{meta?.label ?? block.type}</strong>
            {meta?.isLomBound && <span className="studio-lom-badge">LOM</span>}
          </div>
          <div className="studio-inspector-sub">{meta?.description}</div>
        </div>

        <div className="studio-inspector-quick">
          <button
            type="button"
            className="studio-icon-btn"
            title={block.enabled ? 'Ẩn khối' : 'Hiện khối'}
            onClick={() => onToggleEnabled(block.instanceId)}
          >
            {block.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
          {meta?.allowMultiple !== false && (
            <button
              type="button"
              className="studio-icon-btn"
              title="Nhân bản khối"
              onClick={() => onDuplicateBlock(block.instanceId)}
            >
              <Copy size={14} />
            </button>
          )}
          <button
            type="button"
            className="studio-icon-btn is-danger"
            title="Xóa khối"
            onClick={() => onDeleteBlock(block.instanceId)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="studio-subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'content'}
          className={`studio-subtab${tab === 'content' ? ' is-active' : ''}`}
          onClick={() => setTab('content')}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>Nội dung</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'style'}
          className={`studio-subtab${tab === 'style' ? ' is-active' : ''}`}
          onClick={() => setTab('style')}
        >
          <Paintbrush size={13} aria-hidden="true" />
          <span>Giao diện khối</span>
        </button>
      </div>

      <div className="studio-col-scroll">
        {tab === 'content' ? (
          <div className="studio-stack">
            {isLomDataLocked && (
              <div className="studio-lom-lock-note">
                <Lock size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  <strong>Khóa đồng bộ 1 chiều từ LOM:</strong> Dữ liệu phòng, lịch trống, giá đêm, đợt Lễ và bài viết lấy trực tiếp từ hệ thống gốc. Tại đây bạn chỉ cấu hình cách trưng bày, bộ lọc cơ sở và tiêu đề.
                </span>
              </div>
            )}
            {renderContentFields()}
          </div>
        ) : (
          <div className="studio-stack">
            <div className="studio-field">
              <span className="studio-label">Biến thể bố cục (Variant)</span>
              <div className="studio-variant-list">
                {(meta?.variants ?? []).map((v) => {
                  const active = block.variant === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`studio-variant-pill${active ? ' is-active' : ''}`}
                      onClick={() =>
                        onUpdateBlock(block.instanceId, (prev) => ({
                          ...prev,
                          variant: v.id,
                        }))
                      }
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="studio-field">
              <label className="studio-label" htmlFor="insp-tone">
                Tông nền khối (Tone)
              </label>
              <select
                id="insp-tone"
                className="studio-select"
                value={style.tone ?? 'inherit'}
                onChange={(e) => setStyleField('tone', e.target.value as BlockTone)}
              >
                <option value="inherit">Mặc định theo Theme</option>
                <option value="paper">Nền trang (Paper)</option>
                <option value="surface">Nền sáng nổi (Surface)</option>
                <option value="surface_alt">Nền ấm tương phản nhẹ (Surface Alt)</option>
                <option value="accent_dark">Nền đậm chủ đạo (Accent Dark)</option>
              </select>
            </div>

            <div className="studio-field">
              <div className="studio-group-head">
                <label className="studio-label" htmlFor="insp-custom-bg">
                  Màu nền Hex riêng cho khối
                </label>
                {style.customBg && (
                  <button
                    type="button"
                    className="studio-link-btn"
                    onClick={() => setStyleField('customBg', undefined)}
                  >
                    Xóa màu riêng
                  </button>
                )}
              </div>
              <div className="studio-color-inputs">
                <input
                  id="insp-custom-bg"
                  type="color"
                  className="studio-color-picker"
                  value={style.customBg || '#F8F5EF'}
                  onChange={(e) => setStyleField('customBg', e.target.value.toUpperCase())}
                />
                <input
                  type="text"
                  className="studio-input-sm tabular-nums"
                  placeholder="Để trống để theo Tone"
                  value={style.customBg ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim().toUpperCase();
                    if (!val) {
                      setStyleField('customBg', undefined);
                    } else {
                      const clean = sanitizeHexColor(val, '');
                      if (clean) setStyleField('customBg', clean);
                    }
                  }}
                />
              </div>
            </div>

            <div className="studio-grid-2">
              <div className="studio-field">
                <label className="studio-label" htmlFor="insp-pad">
                  Khoảng đệm dọc
                </label>
                <select
                  id="insp-pad"
                  className="studio-select"
                  value={style.paddingY ?? ''}
                  onChange={(e) =>
                    setStyleField(
                      'paddingY',
                      e.target.value ? (e.target.value as BlockPadding) : undefined,
                    )
                  }
                >
                  <option value="">Mặc định</option>
                  <option value="none">Không đệm (0)</option>
                  <option value="sm">Gọn (SM)</option>
                  <option value="md">Cân bằng (MD)</option>
                  <option value="lg">Thoáng rộng (LG)</option>
                </select>
              </div>

              <div className="studio-field">
                <label className="studio-label" htmlFor="insp-width">
                  Độ rộng khung chứa
                </label>
                <select
                  id="insp-width"
                  className="studio-select"
                  value={style.containerWidth ?? ''}
                  onChange={(e) =>
                    setStyleField(
                      'containerWidth',
                      e.target.value ? (e.target.value as BlockWidth) : undefined,
                    )
                  }
                >
                  <option value="">Mặc định</option>
                  <option value="narrow">Hẹp đọc sâu (Narrow)</option>
                  <option value="normal">Chuẩn (Normal)</option>
                  <option value="wide">Rộng (Wide)</option>
                  <option value="full">Toàn khung (Full)</option>
                </select>
              </div>
            </div>

            <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #e5e7eb' }}>
              <button
                type="button"
                className="studio-btn-sm"
                onClick={() => onResetBlockDefault(block.instanceId)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Đặt lại mặc định khối</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
