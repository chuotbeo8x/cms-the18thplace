'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Lock, LogOut, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { formatCurrency } from '@/lib/format';
import { THEME_PRESETS } from '@/lib/themes';
import type {
  CmsPost,
  LocationThemeOverride,
  MergedCatalogResult,
  MergedSpace,
  SiteConfig,
  ThemeId,
} from '@/lib/types';

interface StorageDiagnostics {
  databaseBackend: 'firestore' | 'local_file';
  storageBackend: 'firebase_storage' | 'local_uploads';
  projectId: string | null;
  storageBucket: string | null;
}

interface AdminStatePayload {
  catalog: MergedCatalogResult;
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  storage?: StorageDiagnostics;
}

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  isNonProd: boolean;
  firebaseAuthEnabled?: boolean;
}

type AdminTab = 'rooms' | 'posts' | 'themes' | 'brand';

function buildRoomFormFromSpace(space: MergedSpace) {
  return {
    customTitle: space.editorial?.customTitle ?? '',
    slug: space.editorial?.slug ?? '',
    subtitle: space.editorial?.subtitle ?? '',
    editorialMarkdown: space.editorial?.editorialMarkdown ?? space.description ?? '',
    highlightsText: (space.editorial?.highlights ?? []).join('\n'),
    galleryText: (space.editorial?.galleryUrls ?? space.galleryUrls).join('\n'),
    videoUrl: space.editorial?.videoUrl ?? '',
    seoTitle: space.editorial?.seoTitle ?? '',
    seoDescription: space.editorial?.seoDescription ?? '',
    featured: space.editorial?.featured ?? false,
    sortOrder: String(space.editorial?.sortOrder ?? 100),
  };
}

function blankPostForm() {
  return {
    id: '',
    title: '',
    slug: '',
    excerpt: '',
    category: 'Cẩm nang',
    coverImageUrl: '/images/hero-courtyard.jpg',
    bodyMarkdown: '## Tiêu đề mục\n\nNội dung giới thiệu điểm đến hoặc trải nghiệm tại cơ sở...',
    status: 'published' as 'draft' | 'published',
    locationCode: '',
    attachedSpaceIds: [] as string[],
    seoTitle: '',
    seoDescription: '',
  };
}

export function AdminDashboard({
  initialAuthenticated,
  isNonProd,
  firebaseAuthEnabled = false,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [state, setState] = useState<AdminStatePayload | null>(null);
  const [loadingState, setLoadingState] = useState(initialAuthenticated);
  const [activeTab, setActiveTab] = useState<AdminTab>('rooms');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [selectedSpaceId, setSelectedSpaceId] = useState('');
  const [roomForm, setRoomForm] = useState({
    customTitle: '',
    slug: '',
    subtitle: '',
    editorialMarkdown: '',
    highlightsText: '',
    galleryText: '',
    videoUrl: '',
    seoTitle: '',
    seoDescription: '',
    featured: false,
    sortOrder: '100',
  });
  const [previewRoomMd, setPreviewRoomMd] = useState(false);

  const [selectedPostId, setSelectedPostId] = useState<string>('__new__');
  const [postForm, setPostForm] = useState(blankPostForm);
  const [previewPostMd, setPreviewPostMd] = useState(false);

  const [siteDraft, setSiteDraft] = useState<SiteConfig | null>(null);
  const [locationThemesDraft, setLocationThemesDraft] = useState<Record<string, LocationThemeOverride>>({});

  function applyLoadedPayload(data: AdminStatePayload) {
    setState(data);
    setSiteDraft(data.siteConfig);
    setLocationThemesDraft(data.locationThemes);

    const firstSpace = data.catalog.spaces[0];
    if (firstSpace) {
      setSelectedSpaceId((prev) => {
        const target = data.catalog.spaces.find((s) => s.id === prev) ?? firstSpace;
        setRoomForm(buildRoomFormFromSpace(target));
        return target.id;
      });
    }

    const firstPost = data.catalog.posts[0];
    if (firstPost && selectedPostId === '__new__' && !postForm.title) {
      setSelectedPostId(firstPost.id);
      setPostForm({
        id: firstPost.id,
        title: firstPost.title,
        slug: firstPost.slug,
        excerpt: firstPost.excerpt,
        category: firstPost.category,
        coverImageUrl: firstPost.coverImageUrl,
        bodyMarkdown: firstPost.bodyMarkdown,
        status: firstPost.status,
        locationCode: firstPost.locationCode,
        attachedSpaceIds: firstPost.attachedSpaceIds,
        seoTitle: firstPost.seoTitle,
        seoDescription: firstPost.seoDescription,
      });
    }
  }

  async function reloadState() {
    setLoadingState(true);
    try {
      const res = await fetch('/api/admin/state', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setNotice({ tone: 'err', text: err.message || 'Không tải được dữ liệu CMS / LOM.' });
        return;
      }
      const data = (await res.json()) as AdminStatePayload;
      applyLoadedPayload(data);
    } finally {
      setLoadingState(false);
    }
  }

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    fetch('/api/admin/state', { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setAuthenticated(false);
          setLoadingState(false);
          return;
        }
        const data = (await res.json()) as AdminStatePayload;
        applyLoadedPayload(data);
        setLoadingState(false);
      })
      .catch(() => {
        if (active) setLoadingState(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated]);

  async function handleImageUpload(
    file: File | undefined,
    folder: 'hero' | 'rooms' | 'posts',
    onSuccess: (url: string) => void,
  ) {
    if (!file) return;
    setUploading(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.set('file', file);
      fd.set('folder', folder);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ tone: 'err', text: json.message || 'Không tải ảnh lên được.' });
      } else {
        onSuccess(String(json.url));
        setNotice({
          tone: 'ok',
          text:
            json.backend === 'firebase_storage'
              ? 'Đã tải ảnh lên Firebase Storage thành công.'
              : 'Đã lưu ảnh cục bộ (vì chưa cấu hình FIREBASE_STORAGE_BUCKET).',
        });
      }
    } catch {
      setNotice({ tone: 'err', text: 'Lỗi mạng khi tải ảnh lên máy chủ.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: firebaseAuthEnabled ? email : undefined,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.message || 'Đăng nhập thất bại.');
      } else {
        setPassword('');
        setLoadingState(true);
        setAuthenticated(true);
      }
    } catch {
      setLoginError('Không kết nối được tới máy chủ CMS.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setState(null);
  }

  if (!authenticated) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
        <div className="admin-panel" style={{ width: 'min(440px, 100%)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
            <Lock size={20} aria-hidden="true" />
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Quản trị CMS & Đa Giao Diện</h1>
          </div>
          <p style={{ margin: '0 0 1.25rem', color: '#4b5563', fontSize: '0.9rem' }}>
            Đăng nhập để viết bài giới thiệu, làm đẹp nội dung cho phòng tự sinh từ LOM và tùy biến theme.
          </p>
          {isNonProd && !firebaseAuthEnabled && (
            <div
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                color: '#166534',
                borderRadius: '8px',
                padding: '0.7rem 0.85rem',
                fontSize: '0.82rem',
                marginBottom: '1rem',
              }}
            >
              Môi trường phát triển cục bộ: mật khẩu mặc định là <code>lom-cms-dev</code> (hoặc theo biến <code>CMS_ADMIN_PASSWORD</code>).
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {firebaseAuthEnabled && (
              <div className="field-group">
                <label className="field-label" htmlFor="admin-email">
                  Email tài khoản Firebase Admin
                </label>
                <input
                  id="admin-email"
                  type="email"
                  className="field-input"
                  placeholder="admin@the18thplace.vn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="admin-pw">
                Mật khẩu quản trị
              </label>
              <input
                id="admin-pw"
                type="password"
                className="field-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {loginError && (
              <div className="alert-box alert-error" role="alert">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: '#143628', color: '#fff' }}
              disabled={loggingIn}
            >
              {loggingIn ? 'Đang kiểm tra...' : 'Đăng nhập quản trị'}
            </button>
            <Link href="/" className="btn btn-secondary">
              ← Quay về trang đặt phòng công khai
            </Link>
          </form>
        </div>
      </div>
    );
  }

  const selectedSpace = state?.catalog.spaces.find((s) => s.id === selectedSpaceId) ?? null;

  async function handleSaveRoomProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSpace) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/rooms/${encodeURIComponent(selectedSpace.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customTitle: roomForm.customTitle,
          slug: roomForm.slug,
          subtitle: roomForm.subtitle,
          editorialMarkdown: roomForm.editorialMarkdown,
          highlights: roomForm.highlightsText.split('\n').map((s) => s.trim()).filter(Boolean),
          galleryUrls: roomForm.galleryText.split('\n').map((s) => s.trim()).filter(Boolean),
          videoUrl: roomForm.videoUrl,
          seoTitle: roomForm.seoTitle,
          seoDescription: roomForm.seoDescription,
          featured: roomForm.featured,
          sortOrder: Number(roomForm.sortOrder) || 100,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ tone: 'err', text: json.message || 'Không lưu được nội dung phòng.' });
      } else {
        setNotice({ tone: 'ok', text: `Đã cập nhật bài giới thiệu cho phòng ${selectedSpace.code} (giá gốc LOM vẫn giữ nguyên).` });
        await reloadState();
      }
    } finally {
      setSaving(false);
    }
  }

  function selectPost(post: CmsPost) {
    setSelectedPostId(post.id);
    setPostForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      category: post.category,
      coverImageUrl: post.coverImageUrl,
      bodyMarkdown: post.bodyMarkdown,
      status: post.status,
      locationCode: post.locationCode,
      attachedSpaceIds: post.attachedSpaceIds,
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription,
    });
  }

  async function handleSavePost(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const isNew = !postForm.id;
      const res = await fetch(
        isNew ? '/api/admin/posts' : `/api/admin/posts/${encodeURIComponent(postForm.id)}`,
        {
          method: isNew ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(postForm),
        },
      );
      const json = await res.json();
      if (!res.ok) {
        setNotice({ tone: 'err', text: json.message || 'Không lưu được bài viết.' });
      } else {
        setSelectedPostId(json.post.id);
        setPostForm((prev) => ({ ...prev, id: json.post.id, slug: json.post.slug }));
        setNotice({ tone: 'ok', text: `Đã lưu bài viết "${json.post.title}".` });
        await reloadState();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePost(id: string) {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        setNotice({ tone: 'err', text: 'Không xóa được bài viết.' });
      } else {
        setSelectedPostId('__new__');
        setPostForm(blankPostForm());
        setNotice({ tone: 'ok', text: 'Đã xóa bài viết.' });
        await reloadState();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveThemeAndBrand(e: React.FormEvent) {
    e.preventDefault();
    if (!siteDraft) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteConfig: siteDraft,
          locationThemes: locationThemesDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ tone: 'err', text: json.message || 'Không lưu được giao diện.' });
      } else {
        setNotice({ tone: 'ok', text: 'Đã cập nhật giao diện & thông tin thương hiệu cho website.' });
        await reloadState();
      }
    } finally {
      setSaving(false);
    }
  }

  function moveSection(index: number, delta: -1 | 1) {
    if (!siteDraft) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= siteDraft.sections.length) return;
    const copy = [...siteDraft.sections];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    setSiteDraft({ ...siteDraft, sections: copy });
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="container admin-header-inner">
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>
              CMS Giới Thiệu & Đa Giao Diện — Kết nối LOM
            </div>
            <div style={{ fontSize: '0.8rem', color: '#4b5563' }}>
              Đồng bộ 1 chiều từ LOM · Phiên bản danh mục:{' '}
              <code>{state?.catalog.catalogVersion ?? '...'}</code>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loadingState}
              onClick={() => void reloadState()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Đồng bộ lại từ LOM</span>
            </button>
            <Link href="/" target="_blank" className="btn btn-secondary">
              <ExternalLink size={15} aria-hidden="true" />
              <span>Mở website công khai</span>
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => void handleLogout()}>
              <LogOut size={15} aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingBottom: '3rem' }}>
        <div
          style={{
            marginTop: '1rem',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            fontSize: '0.88rem',
          }}
        >
          <ShieldCheck size={18} aria-hidden="true" />
          <span>
            <strong>Nguyên tắc khóa chặt:</strong> Client/CMS không có chức năng tạo/xóa phòng hay sửa giá. Mọi phòng đều tự sinh từ danh mục đang mở bán của LOM; CMS chỉ bổ sung bài viết mô tả, ảnh đẹp và SEO lên đúng phòng thật.
          </span>
        </div>

        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rooms'}
            className={`admin-tab ${activeTab === 'rooms' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('rooms')}
          >
            1. Phòng tự sinh từ LOM ({state?.catalog.spaces.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'posts'}
            className={`admin-tab ${activeTab === 'posts' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('posts')}
          >
            2. Bài viết giới thiệu ({state?.catalog.posts.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'themes'}
            className={`admin-tab ${activeTab === 'themes' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('themes')}
          >
            3. Multiple Theme & Custom Theme
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'brand'}
            className={`admin-tab ${activeTab === 'brand' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('brand')}
          >
            4. Thương hiệu & Kết nối LOM
          </button>
        </div>

        {notice && (
          <div
            className={`alert-box ${notice.tone === 'ok' ? 'alert-success' : 'alert-error'}`}
            role={notice.tone === 'err' ? 'alert' : 'status'}
            style={{ marginBottom: '1rem' }}
          >
            {notice.text}
          </div>
        )}

        {loadingState && !state ? (
          <div className="admin-panel">Đang đồng bộ danh mục phòng từ LOM...</div>
        ) : null}

        {/* TAB 1: PHONG TU SINH TU LOM */}
        {state && activeTab === 'rooms' && (
          <div className="admin-split">
            <div className="admin-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                Phòng thật trên LOM (chỉ đọc gốc)
              </div>
              {state.catalog.spaces.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  className={`admin-list-item ${selectedSpaceId === sp.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setSelectedSpaceId(sp.id);
                    setRoomForm(buildRoomFormFromSpace(sp));
                    setPreviewRoomMd(false);
                  }}
                >
                  <div style={{ fontWeight: 700 }}>
                    [{sp.locationCode}] {sp.code} — {sp.displayName}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#4b5563' }} className="tabular-nums">
                    {formatCurrency(sp.nightlyRate, sp.currency)} / đêm · {sp.capacity} khách
                    {sp.hasEditorialProfile ? ' · Đã có bài CMS' : ''}
                  </div>
                </button>
              ))}

              {state.catalog.archivedProfiles.length > 0 && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #e5e7eb' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#991b1b' }}>
                    Hồ sơ lưu trữ ({state.catalog.archivedProfiles.length})
                  </div>
                  <p style={{ fontSize: '0.78rem', color: '#6b7280', margin: '0.25rem 0 0' }}>
                    Các phòng đã tắt mở bán trên LOM tự động ẩn khỏi website; nội dung cũ vẫn giữ ở đây để dùng lại khi mở bán trở lại.
                  </p>
                </div>
              )}
            </div>

            {selectedSpace && (
              <div className="admin-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                    Bổ sung nội dung giới thiệu: {selectedSpace.name}
                  </h2>
                  <Link
                    href={`/phong/${encodeURIComponent(selectedSpace.slug)}`}
                    target="_blank"
                    className="btn btn-secondary"
                  >
                    Xem trang phòng →
                  </Link>
                </div>

                <div className="readonly-spec-grid tabular-nums">
                  <div>
                    <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Mã phòng LOM (bị khóa)</div>
                    <strong>{selectedSpace.locationCode} · {selectedSpace.code}</strong>
                  </div>
                  <div>
                    <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Giá thường / Cuối tuần</div>
                    <strong>
                      {formatCurrency(selectedSpace.nightlyRate, selectedSpace.currency)} /{' '}
                      {formatCurrency(selectedSpace.weekendRate, selectedSpace.currency)}
                    </strong>
                  </div>
                  <div>
                    <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Sức chứa / Chuẩn</div>
                    <strong>{selectedSpace.capacity} tối đa · {selectedSpace.includedGuests} chuẩn</strong>
                  </div>
                  <div>
                    <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Phụ thu / Phí dọn</div>
                    <strong>
                      {formatCurrency(selectedSpace.extraGuestFee, selectedSpace.currency)} /{' '}
                      {formatCurrency(selectedSpace.cleaningFee, selectedSpace.currency)}
                    </strong>
                  </div>
                </div>

                <form onSubmit={handleSaveRoomProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  <div className="admin-grid-2">
                    <div className="field-group">
                      <label className="field-label" htmlFor="rm-title">
                        Tên hiển thị Marketing (tùy chọn)
                      </label>
                      <input
                        id="rm-title"
                        className="field-input"
                        placeholder={selectedSpace.name}
                        value={roomForm.customTitle}
                        onChange={(e) => setRoomForm((p) => ({ ...p, customTitle: e.target.value }))}
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor="rm-slug">
                        Đường dẫn SEO (slug)
                      </label>
                      <input
                        id="rm-slug"
                        className="field-input"
                        placeholder={selectedSpace.slug}
                        value={roomForm.slug}
                        onChange={(e) => setRoomForm((p) => ({ ...p, slug: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="rm-sub">
                      Mô tả ngắn đầu trang
                    </label>
                    <input
                      id="rm-sub"
                      className="field-input"
                      value={roomForm.subtitle}
                      onChange={(e) => setRoomForm((p) => ({ ...p, subtitle: e.target.value }))}
                    />
                  </div>

                  <div className="admin-grid-2">
                    <div className="field-group">
                      <label className="field-label" htmlFor="rm-highlights">
                        Điểm nổi bật (mỗi dòng 1 ý)
                      </label>
                      <textarea
                        id="rm-highlights"
                        className="field-textarea"
                        value={roomForm.highlightsText}
                        onChange={(e) => setRoomForm((p) => ({ ...p, highlightsText: e.target.value }))}
                      />
                    </div>
                    <div className="field-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <label className="field-label" htmlFor="rm-gallery">
                          Album ảnh phòng (mỗi dòng 1 URL)
                        </label>
                        <label
                          className="btn btn-secondary"
                          style={{ minHeight: '32px', padding: '0.2rem 0.6rem', fontSize: '0.78rem', cursor: uploading ? 'wait' : 'pointer' }}
                        >
                          <Upload size={14} aria-hidden="true" />
                          <span>{uploading ? 'Đang tải...' : '+ Tải ảnh phòng'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            style={{ display: 'none' }}
                            disabled={uploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.currentTarget.value = '';
                              void handleImageUpload(file, 'rooms', (url) =>
                                setRoomForm((p) => ({
                                  ...p,
                                  galleryText: p.galleryText.trim() ? `${p.galleryText.trim()}\n${url}` : url,
                                })),
                              );
                            }}
                          />
                        </label>
                      </div>
                      <textarea
                        id="rm-gallery"
                        className="field-textarea"
                        value={roomForm.galleryText}
                        onChange={(e) => setRoomForm((p) => ({ ...p, galleryText: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="field-label" htmlFor="rm-md">
                        Bài giới thiệu chi tiết (Markdown an toàn)
                      </label>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '0.25rem 0.65rem', fontSize: '0.8rem' }}
                        onClick={() => setPreviewRoomMd((v) => !v)}
                      >
                        {previewRoomMd ? 'Soạn thảo' : 'Xem trước Markdown'}
                      </button>
                    </div>
                    {previewRoomMd ? (
                      <div className="admin-panel" style={{ background: '#fafafa' }}>
                        <SafeMarkdown markdown={roomForm.editorialMarkdown} />
                      </div>
                    ) : (
                      <textarea
                        id="rm-md"
                        className="field-textarea"
                        style={{ minHeight: '160px' }}
                        value={roomForm.editorialMarkdown}
                        onChange={(e) => setRoomForm((p) => ({ ...p, editorialMarkdown: e.target.value }))}
                      />
                    )}
                  </div>

                  <div className="admin-grid-2">
                    <div className="field-group">
                      <label className="field-label" htmlFor="rm-seo-title">
                        Thẻ SEO Title
                      </label>
                      <input
                        id="rm-seo-title"
                        className="field-input"
                        value={roomForm.seoTitle}
                        onChange={(e) => setRoomForm((p) => ({ ...p, seoTitle: e.target.value }))}
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor="rm-sort">
                        Thứ tự ưu tiên hiển thị
                      </label>
                      <input
                        id="rm-sort"
                        type="number"
                        className="field-input"
                        value={roomForm.sortOrder}
                        onChange={(e) => setRoomForm((p) => ({ ...p, sortOrder: e.target.value }))}
                      />
                    </div>
                  </div>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                    <input
                      type="checkbox"
                      checked={roomForm.featured}
                      onChange={(e) => setRoomForm((p) => ({ ...p, featured: e.target.checked }))}
                    />
                    <span>Ưu tiên nổi bật lên đầu danh sách phòng</span>
                  </label>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ background: '#143628', color: '#fff', alignSelf: 'flex-start' }}
                    disabled={saving}
                  >
                    {saving ? 'Đang lưu...' : 'Lưu nội dung phòng vào CMS'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BAI VIET GIOI THIEU */}
        {state && activeTab === 'posts' && (
          <div className="admin-split">
            <div className="admin-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#143628', color: '#fff' }}
                onClick={() => {
                  setSelectedPostId('__new__');
                  setPostForm(blankPostForm());
                  setPreviewPostMd(false);
                }}
              >
                + Viết bài giới thiệu mới
              </button>

              {state.catalog.posts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  className={`admin-list-item ${selectedPostId === post.id ? 'is-active' : ''}`}
                  onClick={() => selectPost(post)}
                >
                  <div style={{ fontWeight: 700 }}>{post.title}</div>
                  <div style={{ fontSize: '0.78rem', color: '#4b5563' }}>
                    {post.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'} · {post.category}
                    {post.locationCode ? ` · ${post.locationCode}` : ''}
                  </div>
                </button>
              ))}
            </div>

            <div className="admin-panel">
              <form onSubmit={handleSavePost} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  {postForm.id ? 'Chỉnh sửa bài viết' : 'Soạn bài viết giới thiệu mới'}
                </h2>

                <div className="admin-grid-2">
                  <div className="field-group">
                    <label className="field-label" htmlFor="post-title">
                      Tiêu đề bài viết *
                    </label>
                    <input
                      id="post-title"
                      className="field-input"
                      value={postForm.title}
                      onChange={(e) => setPostForm((p) => ({ ...p, title: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="post-slug">
                      Đường dẫn URL (tự sinh nếu bỏ trống)
                    </label>
                    <input
                      id="post-slug"
                      className="field-input"
                      value={postForm.slug}
                      onChange={(e) => setPostForm((p) => ({ ...p, slug: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="admin-grid-2">
                  <div className="field-group">
                    <label className="field-label" htmlFor="post-category">
                      Chuyên mục
                    </label>
                    <input
                      id="post-category"
                      className="field-input"
                      value={postForm.category}
                      onChange={(e) => setPostForm((p) => ({ ...p, category: e.target.value }))}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="post-status">
                      Trạng thái
                    </label>
                    <select
                      id="post-status"
                      className="field-select"
                      value={postForm.status}
                      onChange={(e) =>
                        setPostForm((p) => ({
                          ...p,
                          status: e.target.value === 'published' ? 'published' : 'draft',
                        }))
                      }
                    >
                      <option value="published">Xuất bản công khai</option>
                      <option value="draft">Lưu nháp nội bộ</option>
                    </select>
                  </div>
                </div>

                <div className="admin-grid-2">
                  <div className="field-group">
                    <label className="field-label" htmlFor="post-loc">
                      Gắn theo cơ sở LOM
                    </label>
                    <select
                      id="post-loc"
                      className="field-select"
                      value={postForm.locationCode}
                      onChange={(e) => setPostForm((p) => ({ ...p, locationCode: e.target.value }))}
                    >
                      <option value="">Tất cả cơ sở</option>
                      {state.catalog.locations.map((loc) => (
                        <option key={loc.id} value={loc.code}>
                          {loc.name} ({loc.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="post-cover">
                      Ảnh bìa (URL HTTPS hoặc /images/...)
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <input
                        id="post-cover"
                        className="field-input"
                        style={{ flex: '1 1 200px' }}
                        value={postForm.coverImageUrl}
                        onChange={(e) => setPostForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                      />
                      <label className="btn btn-secondary" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
                        <Upload size={15} aria-hidden="true" />
                        <span>{uploading ? 'Đang tải...' : 'Tải ảnh lên'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          style={{ display: 'none' }}
                          disabled={uploading}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.currentTarget.value = '';
                            void handleImageUpload(file, 'posts', (url) =>
                              setPostForm((p) => ({ ...p, coverImageUrl: url })),
                            );
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="post-excerpt">
                    Đoạn tóm tắt
                  </label>
                  <textarea
                    id="post-excerpt"
                    className="field-textarea"
                    style={{ minHeight: '72px' }}
                    value={postForm.excerpt}
                    onChange={(e) => setPostForm((p) => ({ ...p, excerpt: e.target.value }))}
                  />
                </div>

                <div className="field-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <label className="field-label" htmlFor="post-body">
                      Nội dung bài viết (Markdown) *
                    </label>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                        onClick={() =>
                          setPostForm((p) => ({
                            ...p,
                            bodyMarkdown: `${p.bodyMarkdown}\n\n## Điểm nhấn mới\n`,
                          }))
                        }
                      >
                        + Tiêu đề mục
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                        onClick={() =>
                          setPostForm((p) => ({
                            ...p,
                            bodyMarkdown: `${p.bodyMarkdown}\n\n> Trích dẫn nổi bật...\n`,
                          }))
                        }
                      >
                        + Trích dẫn
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '34px', padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                        onClick={() => setPreviewPostMd((v) => !v)}
                      >
                        {previewPostMd ? 'Soạn thảo' : 'Xem trước'}
                      </button>
                    </div>
                  </div>
                  {previewPostMd ? (
                    <div className="admin-panel" style={{ background: '#fafafa' }}>
                      <SafeMarkdown markdown={postForm.bodyMarkdown} />
                    </div>
                  ) : (
                    <textarea
                      id="post-body"
                      className="field-textarea"
                      style={{ minHeight: '220px' }}
                      value={postForm.bodyMarkdown}
                      onChange={(e) => setPostForm((p) => ({ ...p, bodyMarkdown: e.target.value }))}
                      required
                    />
                  )}
                </div>

                <div className="field-group">
                  <span className="field-label">
                    Nhúng thẻ đặt phòng thật từ LOM vào cuối bài viết
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {state.catalog.spaces.map((sp) => {
                      const checked = postForm.attachedSpaceIds.includes(sp.id);
                      return (
                        <label
                          key={sp.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.4rem 0.75rem',
                            borderRadius: '8px',
                            border: '1px solid #d1d5db',
                            background: checked ? '#ecfdf5' : '#fff',
                            fontSize: '0.84rem',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setPostForm((p) => ({
                                ...p,
                                attachedSpaceIds: e.target.checked
                                  ? [...p.attachedSpaceIds, sp.id]
                                  : p.attachedSpaceIds.filter((id) => id !== sp.id),
                              }))
                            }
                          />
                          <span>
                            [{sp.locationCode}] {sp.code} · {sp.displayName}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ background: '#143628', color: '#fff' }}
                    disabled={saving}
                  >
                    {saving ? 'Đang lưu...' : postForm.id ? 'Cập nhật bài viết' : 'Lưu & tạo bài viết'}
                  </button>
                  {postForm.id && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ color: '#991b1b', borderColor: '#fecaca' }}
                      disabled={saving}
                      onClick={() => void handleDeletePost(postForm.id)}
                    >
                      Xóa bài viết
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: MULTIPLE THEME & CUSTOM THEME */}
        {state && siteDraft && activeTab === 'themes' && (
          <form onSubmit={handleSaveThemeAndBrand} className="admin-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.15rem' }}>
                Chọn giao diện chính (Multiple Theme)
              </h2>
              <div className="cards-grid">
                {Object.values(THEME_PRESETS).map((preset) => {
                  const active = siteDraft.themeId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSiteDraft({ ...siteDraft, themeId: preset.id })}
                      className={`admin-list-item ${active ? 'is-active' : ''}`}
                      style={{ padding: '1rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '1rem' }}>{preset.name}</strong>
                        <span style={{ display: 'inline-flex', gap: '4px' }}>
                          {[preset.bg, preset.primary, preset.accent].map((c) => (
                            <span
                              key={c}
                              style={{
                                width: '16px',
                                height: '16px',
                                borderRadius: '999px',
                                background: c,
                                border: '1px solid #cbd5e1',
                              }}
                            />
                          ))}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.84rem', color: '#4b5563' }}>{preset.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  Tùy biến nâng cao (Custom Theme)
                </h2>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: '36px', fontSize: '0.82rem' }}
                  onClick={() => setSiteDraft({ ...siteDraft, customTheme: {} })}
                >
                  Khôi phục màu gốc của Theme
                </button>
              </div>

              <div className="admin-grid-2">
                {(
                  [
                    ['primary', 'Màu nút & điểm nhấn chính (Primary)'],
                    ['accent', 'Màu nhấn phụ (Accent)'],
                    ['bg', 'Màu nền tổng thể (Background)'],
                    ['surface', 'Màu thẻ nội dung (Surface)'],
                  ] as const
                ).map(([field, label]) => {
                  const presetBase = THEME_PRESETS[siteDraft.themeId];
                  const val = siteDraft.customTheme[field] || presetBase[field];
                  return (
                    <div key={field} className="field-group">
                      <label className="field-label" htmlFor={`color-${field}`}>
                        {label}
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          id={`color-${field}`}
                          type="color"
                          value={val}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              customTheme: { ...siteDraft.customTheme, [field]: e.target.value.toUpperCase() },
                            })
                          }
                          style={{ width: '56px', height: '44px', padding: '2px', borderRadius: '6px', border: '1px solid #d1d5db' }}
                        />
                        <input
                          type="text"
                          className="field-input"
                          value={val}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              customTheme: { ...siteDraft.customTheme, [field]: e.target.value.toUpperCase() },
                            })
                          }
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="field-group">
                  <label className="field-label" htmlFor="font-pairing">
                    Bộ phông chữ
                  </label>
                  <select
                    id="font-pairing"
                    className="field-select"
                    value={siteDraft.customTheme.fontPairing ?? THEME_PRESETS[siteDraft.themeId].fontPairing}
                    onChange={(e) =>
                      setSiteDraft({
                        ...siteDraft,
                        customTheme: {
                          ...siteDraft.customTheme,
                          fontPairing: e.target.value as SiteConfig['customTheme']['fontPairing'],
                        },
                      })
                    }
                  >
                    <option value="editorial_serif">Playfair Display + Be Vietnam Pro (Sang trọng)</option>
                    <option value="warm_humanist">Lora + Be Vietnam Pro (Ấm áp bản địa)</option>
                    <option value="modern_sans">Be Vietnam Pro (Tối giản hiện đại)</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="radius-preset">
                    Độ bo góc thẻ & nút
                  </label>
                  <select
                    id="radius-preset"
                    className="field-select"
                    value={siteDraft.customTheme.radius ?? THEME_PRESETS[siteDraft.themeId].radius}
                    onChange={(e) =>
                      setSiteDraft({
                        ...siteDraft,
                        customTheme: {
                          ...siteDraft.customTheme,
                          radius: e.target.value as SiteConfig['customTheme']['radius'],
                        },
                      })
                    }
                  >
                    <option value="sharp">Vuông vức sắc nét</option>
                    <option value="soft">Bo mềm cân bằng</option>
                    <option value="rounded">Bo tròn thân thiện</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.15rem' }}>
                Theme riêng theo từng mã cơ sở LOM (/co-so/[mã])
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {state.catalog.locations.map((loc) => {
                  const code = loc.code.toUpperCase();
                  const currentOverride = locationThemesDraft[code]?.themeId ?? '';
                  return (
                    <div
                      key={loc.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid #e5e7eb',
                      }}
                    >
                      <div>
                        <strong>{loc.name}</strong> ({code})
                      </div>
                      <select
                        className="field-select"
                        style={{ width: '240px' }}
                        value={currentOverride}
                        onChange={(e) => {
                          const val = e.target.value as ThemeId | '';
                          setLocationThemesDraft((prev) => {
                            const copy = { ...prev };
                            if (!val) delete copy[code];
                            else copy[code] = { locationCode: code, themeId: val };
                            return copy;
                          });
                        }}
                      >
                        <option value="">Dùng chung theme toàn website</option>
                        <option value="boutique">Indochine Boutique</option>
                        <option value="homestay">Nhiệt Đới Mộc Mạc</option>
                        <option value="minimal">Tối Giản Hiện Đại</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.15rem' }}>
                Thứ tự & Bật/Tắt các khối trên Trang chủ
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {siteDraft.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.65rem 0.9rem',
                      borderRadius: '8px',
                      border: '1px solid #e5e7eb',
                    }}
                  >
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                      <input
                        type="checkbox"
                        checked={sec.enabled}
                        onChange={(e) => {
                          const next = [...siteDraft.sections];
                          next[idx] = { ...sec, enabled: e.target.checked };
                          setSiteDraft({ ...siteDraft, sections: next });
                        }}
                      />
                      <strong>{sec.id}</strong>
                    </label>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '36px', padding: '0.25rem 0.6rem' }}
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        aria-label={`Đưa khối ${sec.id} lên`}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '36px', padding: '0.25rem 0.6rem' }}
                        disabled={idx === siteDraft.sections.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        aria-label={`Đưa khối ${sec.id} xuống`}
                      >
                        <ArrowDown size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: '#143628', color: '#fff', alignSelf: 'flex-start' }}
              disabled={saving}
            >
              {saving ? 'Đang áp dụng...' : 'Lưu giao diện & Theme'}
            </button>
          </form>
        )}

        {/* TAB 4: THUONG HIEU & KET NOI LOM */}
        {state && siteDraft && activeTab === 'brand' && (
          <form onSubmit={handleSaveThemeAndBrand} className="admin-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="readonly-spec-grid">
              <div>
                <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Chế độ nguồn LOM</div>
                <strong>
                  {state.catalog.sourceMode === 'live'
                    ? 'Kết nối LOM thời gian thực'
                    : 'Dữ liệu mô phỏng cục bộ (Demo Snapshot)'}
                </strong>
              </div>
              <div>
                <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Cơ sở dữ liệu CMS</div>
                <strong>
                  {state.storage?.databaseBackend === 'firestore'
                    ? `Firebase Firestore (${state.storage.projectId ?? 'đã kết nối'})`
                    : 'Lưu tệp cục bộ (chưa bật Firebase)'}
                </strong>
              </div>
              <div>
                <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Lưu trữ ảnh (Storage)</div>
                <strong>
                  {state.storage?.storageBackend === 'firebase_storage'
                    ? `Firebase Storage (${state.storage.storageBucket})`
                    : 'Thư mục cục bộ (/public/uploads)'}
                </strong>
              </div>
              <div>
                <div style={{ color: '#6b7280', fontSize: '0.75rem' }}>Cơ sở / Phòng từ LOM</div>
                <strong>
                  {state.catalog.locations.length} cơ sở · {state.catalog.spaces.length} phòng
                </strong>
              </div>
            </div>

            <div className="admin-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="br-name">
                  Tên thương hiệu
                </label>
                <input
                  id="br-name"
                  className="field-input"
                  value={siteDraft.brandName}
                  onChange={(e) => setSiteDraft({ ...siteDraft, brandName: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="br-tagline">
                  Khẩu hiệu (Tagline)
                </label>
                <input
                  id="br-tagline"
                  className="field-input"
                  value={siteDraft.tagline}
                  onChange={(e) => setSiteDraft({ ...siteDraft, tagline: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="br-hero-title">
                  Tiêu đề lớn đầu trang chủ
                </label>
                <input
                  id="br-hero-title"
                  className="field-input"
                  value={siteDraft.heroTitle}
                  onChange={(e) => setSiteDraft({ ...siteDraft, heroTitle: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="br-hero-img">
                  Ảnh bìa trang chủ
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input
                    id="br-hero-img"
                    className="field-input"
                    style={{ flex: '1 1 220px' }}
                    value={siteDraft.heroImageUrl}
                    onChange={(e) => setSiteDraft({ ...siteDraft, heroImageUrl: e.target.value })}
                  />
                  <label className="btn btn-secondary" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
                    <Upload size={15} aria-hidden="true" />
                    <span>{uploading ? 'Đang tải...' : 'Tải ảnh lên Firebase Storage'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      style={{ display: 'none' }}
                      disabled={uploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.currentTarget.value = '';
                        void handleImageUpload(file, 'hero', (url) =>
                          setSiteDraft((prev) => (prev ? { ...prev, heroImageUrl: url } : prev)),
                        );
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="br-story">
                Bài giới thiệu câu chuyện thương hiệu (Markdown)
              </label>
              <textarea
                id="br-story"
                className="field-textarea"
                style={{ minHeight: '140px' }}
                value={siteDraft.storyMarkdown}
                onChange={(e) => setSiteDraft({ ...siteDraft, storyMarkdown: e.target.value })}
              />
            </div>

            <div className="admin-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="br-phone">
                  Số điện thoại hỗ trợ
                </label>
                <input
                  id="br-phone"
                  className="field-input"
                  value={siteDraft.contactPhone}
                  onChange={(e) => setSiteDraft({ ...siteDraft, contactPhone: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="br-email">
                  Email liên hệ
                </label>
                <input
                  id="br-email"
                  className="field-input"
                  value={siteDraft.contactEmail}
                  onChange={(e) => setSiteDraft({ ...siteDraft, contactEmail: e.target.value })}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: '#143628', color: '#fff', alignSelf: 'flex-start' }}
              disabled={saving}
            >
              {saving ? 'Đang lưu...' : 'Lưu thông tin thương hiệu'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
