import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as postVersion } from '@/app/api/admin/theme/versions/route';
import {
  DELETE as deleteVersionRoute,
  POST as activateVersionRoute,
} from '@/app/api/admin/theme/versions/[id]/route';
import { ADMIN_SESSION_COOKIE, createSessionToken } from '@/lib/auth';
import {
  activateThemeVersion,
  createThemeVersion,
  deleteThemeVersion,
  getCmsState,
  getStudioWorkspaceData,
  getThemeVersionPreviewSite,
  getThemeVersionsData,
  publishStudioConfig,
  restoreStudioSnapshot,
  saveSiteConfig,
  ThemeVersionError,
  updateThemeVersion,
} from '@/lib/cms-store';
import { THEME_HUES, THEME_NEUTRALS, isThemeHue } from '@/lib/themes';
import {
  buildThemePackage,
  collectDesignImages,
  designFromSite,
  isExternalImage,
  MAX_THEME_PACKAGE_BYTES,
  MAX_THEME_VERSIONS,
  parseThemePackage,
  parseThemePackageText,
  THEME_PACKAGE_KIND,
  themePackageFileName,
} from '@/lib/theme-versions';
import type { ThemeDesign, ThemeHue } from '@/lib/types';
import { BUILTIN_THEME_PACKAGES } from '@/theme-packages';

let tempDir: string;
let prevDataFile: string | undefined;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-theme-versions-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
});

afterAll(async () => {
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  await fs.rm(tempDir, { recursive: true, force: true });
});

function adminRequest(url: string, method: string, body?: unknown) {
  const token = createSessionToken()!;
  return new Request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function withBrand(design: ThemeDesign, brandColor: ThemeHue): ThemeDesign {
  return { ...design, theme: { ...design.theme, brandColor } };
}

describe('Gói giao diện', () => {
  it('xuất rồi nhập lại giữ nguyên giao diện', async () => {
    const site = (await getCmsState()).siteConfig;
    const design = withBrand(designFromSite(site), 'rose');
    const pkg = buildThemePackage({ name: 'Bản Tết', design }, { description: 'Thử' });
    const parsed = parseThemePackageText(JSON.stringify(pkg), site);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.package.name).toBe('Bản Tết');
    expect(parsed.package.design.theme.brandColor).toBe('rose');
    expect(parsed.package.design.blocks).toHaveLength(design.blocks.length);
    expect(JSON.stringify(pkg).length).toBeLessThan(200_000);
  });

  it('gói không chứa tên, liên hệ, phòng hay bài viết', async () => {
    const site = (await getCmsState()).siteConfig;
    const pkg = buildThemePackage({ name: 'A', design: designFromSite(site) });
    const text = JSON.stringify(pkg);
    expect(text).not.toContain(site.contactPhone);
    expect(text).not.toContain(site.contactEmail);
    expect(Object.keys(pkg).sort()).toEqual(
      ['createdAt', 'description', 'design', 'formatVersion', 'images', 'kind', 'name'].sort(),
    );
  });

  it('từ chối tệp hỏng, sai loại, phiên bản mới hơn hoặc quá lớn', () => {
    expect(parseThemePackageText('không phải json')).toEqual({ ok: false, error: 'package_bad_file' });
    expect(parseThemePackage([])).toEqual({ ok: false, error: 'package_bad_file' });
    expect(parseThemePackage({ kind: 'khac', formatVersion: 1 })).toEqual({ ok: false, error: 'package_wrong_kind' });
    expect(parseThemePackage({ kind: THEME_PACKAGE_KIND, formatVersion: 99, design: {} })).toEqual({
      ok: false,
      error: 'package_newer_format',
    });
    expect(parseThemePackage({ kind: THEME_PACKAGE_KIND, formatVersion: 1, design: { blocks: 'x' } })).toEqual({
      ok: false,
      error: 'package_bad_file',
    });
    expect(parseThemePackageText('x'.repeat(MAX_THEME_PACKAGE_BYTES + 1))).toEqual({
      ok: false,
      error: 'package_too_large',
    });
  });

  it('lọc dữ liệu lạ trong gói bằng hàm kiểm tra khi lưu', () => {
    const parsed = parseThemePackage({
      kind: THEME_PACKAGE_KIND,
      formatVersion: 1,
      name: '  Gói   lạ  ',
      design: {
        theme: { brandColor: 'javascript:alert(1)', corners: 'kim-cuong' },
        blocks: [{ type: 'khong_co', props: {} }],
      },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.package.name).toBe('Gói lạ');
    expect(isThemeHue(parsed.package.design.theme.brandColor)).toBe(true);
    expect(parsed.package.design.blocks.every((b) => b.type !== ('khong_co' as never))).toBe(true);
  });

  it('liệt kê ảnh và nhận ra ảnh lấy từ web khác', async () => {
    const site = (await getCmsState()).siteConfig;
    const design = designFromSite(site);
    const hero = design.blocks.find((b) => b.type === 'hero')!;
    hero.props.imageUrl = 'https://cdn.example.com/a.jpg';
    const images = collectDesignImages(design);
    expect(images).toContain('https://cdn.example.com/a.jpg');
    expect(images.filter(isExternalImage)).toEqual(['https://cdn.example.com/a.jpg']);
    expect(isExternalImage('/images/hero-courtyard.jpg')).toBe(false);
  });

  it('đặt tên tệp không dấu', () => {
    expect(themePackageFileName('Bản Tết Đà Lạt')).toBe('ban-tet-da-lat.theme.json');
  });

  it('các gói có sẵn trong repo đọc được và chỉ dùng dải màu Tailwind', () => {
    expect(BUILTIN_THEME_PACKAGES.map((p) => p.id)).toEqual(['goc', 'nang-am']);
    for (const { package: pkg } of BUILTIN_THEME_PACKAGES) {
      expect(pkg.design.blocks.length).toBeGreaterThan(0);
      expect(THEME_HUES).toContain(pkg.design.theme.brandColor);
      expect(pkg.design.theme.accentColor === null || THEME_HUES.includes(pkg.design.theme.accentColor)).toBe(true);
      expect(THEME_NEUTRALS).toContain(pkg.design.theme.neutralColor);
    }
  });
});

describe('Nhiều giao diện trong một web', () => {
  it('lần đầu tự tạo một giao diện đang dùng từ web hiện tại', async () => {
    const data = await getThemeVersionsData();
    expect(data.versions).toHaveLength(1);
    expect(data.activeId).toBe(data.versions[0].id);
    expect((await getCmsState()).siteConfig.activeThemeVersionId).toBe(data.activeId);
  });

  it('nhân bản, đổi màu, xem thử mà web thật không đổi', async () => {
    const before = await getThemeVersionsData();
    const original = before.versions[0];
    const liveColor = (await getCmsState()).siteConfig.theme.brandColor;

    const { version: copy } = await createThemeVersion({ name: 'Bản Tết', design: original.design });
    await updateThemeVersion(copy.id, { design: withBrand(copy.design, 'red') });

    expect((await getCmsState()).siteConfig.theme.brandColor).toBe(liveColor);
    const preview = await getThemeVersionPreviewSite(copy.id);
    expect(preview?.theme.brandColor).toBe('red');
    expect(preview?.contactPhone).toBe((await getCmsState()).siteConfig.contactPhone);
  });

  it('không sửa thẳng và không xoá được giao diện đang dùng', async () => {
    const data = await getThemeVersionsData();
    const active = data.versions.find((v) => v.id === data.activeId)!;
    await expect(deleteThemeVersion(active.id)).rejects.toMatchObject({ code: 'version_in_use' });
    await expect(updateThemeVersion(active.id, { design: active.design })).rejects.toBeInstanceOf(
      ThemeVersionError,
    );
    const renamed = await updateThemeVersion(active.id, { name: 'Bản thường' });
    expect(renamed.versions.find((v) => v.id === active.id)?.name).toBe('Bản thường');
  });

  it('dùng giao diện khác: web đổi, Lịch sử có dòng mới, bấm dòng cũ thì quay lại', async () => {
    await publishStudioConfig({ snapshotLabel: 'Bản đầu' });
    const data = await getThemeVersionsData();
    const firstId = data.activeId;
    const tet = data.versions.find((v) => v.name === 'Bản Tết')!;
    const phone = (await getCmsState()).siteConfig.contactPhone;

    const result = await activateThemeVersion(tet.id);
    expect(result.data.activeId).toBe(tet.id);
    expect(result.state.siteConfig.theme.brandColor).toBe('red');
    expect(result.state.siteConfig.contactPhone).toBe(phone);
    expect(result.snapshot).toMatchObject({ kind: 'switch', versionId: tet.id, versionName: 'Bản Tết' });

    const workspace = await getStudioWorkspaceData();
    expect(workspace.snapshots[0].id).toBe(result.snapshot.id);
    expect(workspace.draft).toBeNull();
    const older = workspace.snapshots.find((s) => s.label === 'Bản đầu')!;

    const restored = await restoreStudioSnapshot(older.id, 'publish');
    expect(restored?.mode).toBe('publish');
    const after = await getThemeVersionsData();
    expect(after.activeId).toBe(firstId);
    expect((await getCmsState()).siteConfig.theme.brandColor).not.toBe('red');
    // Giao diện Tết vẫn còn, giữ màu đã chỉnh.
    expect(after.versions.find((v) => v.id === tet.id)?.design.theme.brandColor).toBe('red');
  });

  it('đăng bản nháp chỉ đổi giao diện, không ghi đè thông tin chung đã sửa sau đó', async () => {
    const workspace = await getStudioWorkspaceData();
    await saveSiteConfig({ siteConfig: { contactPhone: '0900 000 001' } });
    await publishStudioConfig({
      siteConfig: { ...workspace.siteConfig, contactPhone: '000', theme: { ...workspace.siteConfig.theme, density: 'airy' } },
    });
    const site = (await getCmsState()).siteConfig;
    expect(site.contactPhone).toBe('0900 000 001');
    expect(site.theme.density).toBe('airy');
  });

  it('đến bản thứ 21 thì báo đã đủ', async () => {
    const data = await getThemeVersionsData();
    const design = data.versions[0].design;
    for (let i = data.versions.length; i < MAX_THEME_VERSIONS; i += 1) {
      await createThemeVersion({ name: `Bản ${i + 1}`, design });
    }
    expect((await getThemeVersionsData()).versions).toHaveLength(MAX_THEME_VERSIONS);
    await expect(createThemeVersion({ name: 'Thừa', design })).rejects.toMatchObject({
      code: 'too_many_versions',
    });
  });

  it('xoá rồi hoàn tác thì giao diện quay lại với mã cũ', async () => {
    const data = await getThemeVersionsData();
    const target = data.versions.find((v) => v.id !== data.activeId && v.name.startsWith('Bản 2'))!;
    const { deleted } = await deleteThemeVersion(target.id);
    expect((await getThemeVersionsData()).versions.some((v) => v.id === target.id)).toBe(false);
    const { version } = await createThemeVersion({ name: deleted.name, design: deleted.design, id: deleted.id });
    expect(version.id).toBe(target.id);
  });
});

describe('Đường dẫn quản trị cho giao diện', () => {
  it('tệp gói sai loại bị từ chối với mã lỗi dễ dịch', async () => {
    const res = await postVersion(
      adminRequest('http://localhost/api/admin/theme/versions', 'POST', {
        source: 'file',
        package: { kind: 'khac' },
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'package_wrong_kind' });
  });

  it('đủ 20 giao diện thì tạo mới bị từ chối', async () => {
    const res = await postVersion(
      adminRequest('http://localhost/api/admin/theme/versions', 'POST', { source: 'package', sourceId: 'goc' }),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'too_many_versions' });
  });

  it('xoá một giao diện, nhập gói có sẵn, rồi dùng nó', async () => {
    const data = await getThemeVersionsData();
    const spare = data.versions.find((v) => v.id !== data.activeId)!;
    const del = await deleteVersionRoute(
      adminRequest(`http://localhost/api/admin/theme/versions/${spare.id}`, 'DELETE'),
      { params: Promise.resolve({ id: spare.id }) },
    );
    expect(del.status).toBe(200);

    const created = await postVersion(
      adminRequest('http://localhost/api/admin/theme/versions', 'POST', { source: 'package', sourceId: 'nang-am' }),
    );
    expect(created.status).toBe(201);
    const { version } = (await created.json()) as { version: { id: string; name: string } };
    expect(version.name).toBe('Nắng ấm');

    const used = await activateVersionRoute(
      adminRequest(`http://localhost/api/admin/theme/versions/${version.id}`, 'POST'),
      { params: Promise.resolve({ id: version.id }) },
    );
    expect(used.status).toBe(200);
    const body = (await used.json()) as { activeId: string; siteConfig: { headerConfig?: { layout: string } } };
    expect(body.activeId).toBe(version.id);
    expect(body.siteConfig.headerConfig?.layout).toBe('centered_logo');
  });

  it('không đăng nhập thì không làm được gì', async () => {
    const res = await postVersion(
      new Request('http://localhost/api/admin/theme/versions', { method: 'POST', body: '{}' }),
    );
    expect(res.status).toBe(401);
  });
});
