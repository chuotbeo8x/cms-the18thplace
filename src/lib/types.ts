export type RuleType = 'holiday' | 'promotion' | 'custom';
export type AdjustmentType = 'fixed_price' | 'percent' | 'fixed_delta';

export interface LomRateRule {
  id: string;
  locationId: string;
  spaceId: string | null;
  name: string;
  ruleType: RuleType;
  startDate: string;
  endDate: string;
  daysOfWeek: number[] | null;
  adjustmentType: AdjustmentType;
  adjustmentValue: number;
  minNights: number;
  allowPromotion: boolean;
  priority: number;
}

export interface LomCatalogSpace {
  id: string;
  locationId: string;
  code: string;
  name: string;
  type: string;
  description: string;
  capacity: number;
  includedGuests: number;
  extraGuestFee: number;
  floorZone: string;
  images: string[];
  amenities: string[];
  nightlyRate: number;
  weekendRate: number;
  cleaningFee: number;
  currency: string;
  updatedAt?: string;
}

export interface LomCatalogLocation {
  id: string;
  code: string;
  name: string;
  type: string;
  description: string;
  address: string;
  contactPhone: string;
  coverImageUrl: string;
  timezone: string;
  defaultCheckInTime: string;
  defaultCheckOutTime: string;
  weekendDays: number[];
  updatedAt?: string;
  spaces: LomCatalogSpace[];
  activeRateRules: LomRateRule[];
}

export interface LomCatalogResponse {
  generatedAt: string;
  catalogVersion: string;
  locations: LomCatalogLocation[];
  sourceMode?: 'live' | 'demo_snapshot';
}

export interface LomSpaceCalendarResponse {
  locationId: string;
  spaceId: string;
  timezone: string;
  from: string;
  to: string;
  unavailableDates: string[];
}

export interface LomNightlyBreakdownItem {
  date: string;
  spaceId: string;
  spaceName: string;
  dayOfWeek: number;
  baseKind: 'weekday' | 'weekend' | string;
  baseRate: number;
  afterOverride: number;
  promotionDiscount: number;
  finalRate: number;
  overrideRule: { id: string; name: string; ruleType: string } | null;
  promotionRule: { id: string; name: string; ruleType: string } | null;
}

export interface LomQuoteResult {
  locationId?: string;
  checkIn?: string;
  checkOut?: string;
  startAt?: string;
  endAt?: string;
  nights: number;
  guestCount: number;
  includedGuests: number;
  extraGuests: number;
  roomSubtotal: number;
  extraGuestFeeTotal: number;
  baseAmount: number;
  cleaningFee: number;
  promotionDiscount: number;
  voucherDiscount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  voucherId?: string | null;
  voucherCode: string | null;
  appliedRules: Array<{ id: string; name: string; ruleType: string }>;
  nightlyBreakdown: LomNightlyBreakdownItem[];
}

export interface LomAvailabilitySpace extends LomCatalogSpace {
  quote: LomQuoteResult;
  voucherError: string | null;
}

export interface LomAvailabilityResponse {
  location: {
    id: string;
    code: string;
    name: string;
    timezone: string;
    defaultCheckInTime: string;
    defaultCheckOutTime: string;
    weekendDays: number[];
  };
  checkIn: string;
  checkOut: string;
  guests: number;
  spaces: LomAvailabilitySpace[];
}

export interface LomBookingConfirmation {
  bookingId: string;
  bookingCode: string;
  bookingStatus: 'pending' | string;
  paymentStatus: 'unpaid' | string;
  locationId: string;
  locationName: string;
  spaceIds: string[];
  checkIn: string;
  checkOut: string;
  startAt: string;
  endAt: string;
  guestCount: number;
  pricing: {
    roomSubtotal: number;
    extraGuestFeeTotal: number;
    baseAmount: number;
    cleaningFee: number;
    promotionDiscount: number;
    voucherDiscount: number;
    discountAmount: number;
    totalAmount: number;
    currency: string;
  };
  voucherCode: string | null;
  appliedRules: Array<{ id: string; name: string; ruleType: string }>;
}

export type ColorMode = 'light' | 'dark';
/** Kiểu chữ tiêu đề: có chân (Lora) hoặc không chân (Be Vietnam Pro). Chữ nội dung luôn là Be Vietnam Pro. */
export type HeadingFont = 'serif' | 'sans';
export type TextSize = 'normal' | 'large';
export type CornerStyle = 'square' | 'soft' | 'round';
export type SectionDensity = 'compact' | 'normal' | 'airy';
/** Các màu nền/chữ có thể chỉnh tay ở phần nâng cao; màu chính và màu nhấn đi theo brandColor/accentColor. */
export type ThemeNeutralColorKey = 'bg' | 'surface' | 'surfaceAlt' | 'ink' | 'muted' | 'border';

export type HeaderLayoutId =
  | 'editorial_3col'
  | 'classic_left'
  | 'centered_logo'
  | 'minimal_glass'
  | 'two_tier_announcement';
export type HeaderSurfaceMode = 'auto' | 'overlay' | 'solid' | 'tinted' | 'dark_primary';
export type FooterLayoutId =
  | 'editorial_giant'
  | 'multi_column'
  | 'cta_split'
  | 'minimal_compact';
/** Màu nền chân trang: như nền trang, nhạt, hoặc đậm theo màu thương hiệu. */
export type FooterTone = 'surface' | 'surface_alt' | 'accent_dark';

export interface HeaderNavItem {
  id: string;
  label: string;
  href: string;
  openInNewTab?: boolean;
}

export interface SiteHeaderConfig {
  layout: HeaderLayoutId;
  surfaceMode: HeaderSurfaceMode;
  sticky: boolean;
  logoUrl: string;
  logoAlt: string;
  logoHeightPx: number;
  showTagline: boolean;
  announcement: {
    enabled: boolean;
    badge: string;
    text: string;
    linkLabel: string;
    linkHref: string;
  };
  navItems: HeaderNavItem[];
  autoIncludeLocations: boolean;
  cta: {
    enabled: boolean;
    label: string;
    href: string;
    style: 'primary' | 'outline' | 'accent';
  };
  showPhone: boolean;
  showAdminLink: boolean;
}

export interface FooterLinkItem {
  id: string;
  label: string;
  href: string;
  openInNewTab?: boolean;
}

export interface FooterColumn {
  id: string;
  heading: string;
  links: FooterLinkItem[];
}

export interface FooterSocialLinks {
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  zalo: string;
}

export interface SiteFooterConfig {
  layout: FooterLayoutId;
  tone: FooterTone;
  logoUrl: string;
  description: string;
  columns: FooterColumn[];
  autoIncludeLocationsColumn: boolean;
  socials: FooterSocialLinks;
  showContactBlock: boolean;
  supportHours: string;
  ctaBanner: {
    enabled: boolean;
    title: string;
    subtitle: string;
    buttonLabel: string;
    buttonHref: string;
  };
  copyrightText: string;
  showGiantWordmark: boolean;
  showBackToTop: boolean;
  showAdminLink: boolean;
}

export type HomepageSectionId =
  | 'hero'
  | 'booking_bar'
  | 'story'
  | 'rooms'
  | 'promotions'
  | 'articles'
  | 'contact';

export interface HomepageSectionConfig {
  id: HomepageSectionId;
  enabled: boolean;
  title?: string;
  subtitle?: string;
}

export type BlockType =
  | 'hero'
  | 'booking_bar'
  | 'rooms'
  | 'promotions'
  | 'articles'
  | 'story'
  | 'gallery'
  | 'features'
  | 'testimonials'
  | 'faq'
  | 'rich_text'
  | 'map_embed'
  | 'video_showcase'
  | 'promo_countdown'
  | 'contact'
  | 'spacer_divider';

/** Màu nền một khối: mặc định, nhạt, hoặc đậm theo màu thương hiệu. */
export type BlockTone = 'inherit' | 'surface_alt' | 'accent_dark';
export type BlockPadding = 'none' | 'sm' | 'md' | 'lg';
export type BlockWidth = 'narrow' | 'normal' | 'wide' | 'full';

export interface BlockStyleTokens {
  tone?: BlockTone;
  paddingY?: BlockPadding;
  containerWidth?: BlockWidth;
}

export interface PageBlock {
  instanceId: string;
  type: BlockType;
  enabled: boolean;
  variant: string;
  style?: BlockStyleTokens;
  props: Record<string, unknown>;
}

/** Cài đặt giao diện người dùng chọn. Mọi màu hiển thị được tính từ đây (xem resolveTheme). */
export interface ThemeSettings {
  brandColor: string;
  /** null = dùng chính màu thương hiệu. */
  accentColor: string | null;
  colorMode: ColorMode;
  headingFont: HeadingFont;
  textSize: TextSize;
  corners: CornerStyle;
  density: SectionDensity;
  /** Màu nền/chữ chỉnh tay (nâng cao). Chỉ áp dụng cho chế độ sáng/tối đang chọn. */
  colors: Partial<Record<ThemeNeutralColorKey, string>>;
}

/** Bộ màu và kích thước đã tính xong, dùng để vẽ trang. */
export interface ThemeTokens {
  colorMode: ColorMode;
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  muted: string;
  primary: string;
  primaryInk: string;
  accent: string;
  accentInk: string;
  border: string;
  ring: string;
  destructive: string;
  success: string;
  warning: string;
  headingFont: HeadingFont;
  textSize: TextSize;
  corners: CornerStyle;
  density: SectionDensity;
}

export interface SiteConfig {
  brandName: string;
  tagline: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  storyTitle: string;
  storyMarkdown: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerNote: string;
  theme: ThemeSettings;
  sections: HomepageSectionConfig[];
  blocks?: PageBlock[];
  headerConfig?: SiteHeaderConfig;
  footerConfig?: SiteFooterConfig;
  /** Giao diện đang dùng trên web (xem ThemeVersion). */
  activeThemeVersionId?: string;
  /** Cách web hiện trên Google và khi chia sẻ link. Thuộc về web, không đi theo giao diện. */
  seo?: SiteSeoSettings;
  /** Nút nhắn nhanh (Zalo, Gọi điện, Messenger, WhatsApp). Thuộc về web, không đi theo giao diện. */
  quickContact?: QuickContactSettings;
  updatedAt: string;
}

/** Loại cơ sở báo cho Google. */
export type PropertyKind = 'hotel' | 'resort';

/** Phần "Hiện trên Google" ở Thông tin chung. Ô trống thì lấy theo tên, khẩu hiệu và ảnh bìa. */
export interface SiteSeoSettings {
  title: string;
  description: string;
  shareImageUrl: string;
  propertyKind: PropertyKind;
  /** Mã trong thẻ xác minh HTML của Google Search Console. */
  googleVerification: string;
}

/** Phần "Nút nhắn nhanh" ở Thông tin chung. Ô số trống thì lấy số điện thoại ở phần Liên hệ. */
export interface QuickContactSettings {
  enabled: boolean;
  channels: Record<'zalo' | 'phone' | 'messenger' | 'whatsapp', boolean>;
  zaloPhone: string;
  /** Đường dẫn Zalo OA (https://zalo.me/<mã>). Có thì mở OA thay cho số Zalo. */
  zaloOaUrl: string;
  callPhone: string;
  /** Tên trang Facebook (phần sau facebook.com/). */
  messengerPage: string;
  whatsappPhone: string;
  /** Giờ trả lời theo giờ Việt Nam, từ 0 đến 24. */
  replyFrom: number;
  replyTo: number;
  greeting: string;
}

/**
 * Phần "giao diện" của web: 7 lựa chọn màu và chữ, các khối trang chủ (kèm chữ và ảnh),
 * đầu trang, chân trang. Tên, liên hệ, phòng, bài viết không nằm ở đây.
 */
export interface ThemeDesign {
  theme: ThemeSettings;
  blocks: PageBlock[];
  headerConfig?: SiteHeaderConfig;
  footerConfig?: SiteFooterConfig;
}

/** Một giao diện đã lưu của web. Tối đa MAX_THEME_VERSIONS, luôn có đúng một giao diện đang dùng. */
export interface ThemeVersion {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  design: ThemeDesign;
}

/** Tệp gói giao diện: chép giao diện sang web khác. Không chứa phòng, bài viết, liên hệ. */
export interface ThemePackage {
  kind: string;
  formatVersion: number;
  name: string;
  description: string;
  createdAt: string;
  design: ThemeDesign;
  /** Đường link ảnh dùng trong gói (gói không chép ảnh). */
  images: string[];
}

/** Gói giao diện có sẵn trong repo, kèm mã để chọn. */
export interface BuiltinThemePackage {
  id: string;
  package: ThemePackage;
}

export type StudioSnapshotKind = 'publish' | 'switch' | 'restore';

export interface StudioDraftPayload {
  siteConfig: SiteConfig;
  updatedAt: string;
}

export interface StudioSnapshot {
  id: string;
  label: string;
  createdAt: string;
  siteConfig: SiteConfig;
  /** Đăng bản nháp, đổi giao diện, hay quay lại một dòng cũ. Bản cũ không có thì coi là đăng. */
  kind?: StudioSnapshotKind;
  /** Giao diện được dùng sau lần này. */
  versionId?: string;
  versionName?: string;
}

/** Người sửa một mục: mã và tên hiển thị lúc sửa. Không chứa email. */
export interface EditorRef {
  id: string;
  name: string;
}

export interface RoomEditorialProfile {
  lomSpaceId: string;
  customTitle: string;
  slug: string;
  subtitle: string;
  editorialMarkdown: string;
  highlights: string[];
  galleryUrls: string[];
  videoUrl: string;
  seoTitle: string;
  seoDescription: string;
  featured: boolean;
  sortOrder: number;
  updatedAt: string;
  /** Người lưu lần cuối (chỉ trang quản trị thấy). */
  updatedBy?: EditorRef;
}

export interface CmsPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  coverImageUrl: string;
  bodyMarkdown: string;
  status: 'draft' | 'published';
  locationCode: string;
  attachedSpaceIds: string[];
  seoTitle: string;
  seoDescription: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Người viết bài (chỉ trang quản trị thấy). */
  createdBy?: EditorRef;
  /** Người lưu lần cuối (chỉ trang quản trị thấy). */
  updatedBy?: EditorRef;
}

export interface CmsState {
  siteConfig: SiteConfig;
  roomProfiles: Record<string, RoomEditorialProfile>;
  posts: CmsPost[];
  draft?: StudioDraftPayload | null;
  snapshots?: StudioSnapshot[];
  themeVersions?: ThemeVersion[];
}

export interface MergedSpace extends LomCatalogSpace {
  locationCode: string;
  locationName: string;
  locationAddress: string;
  timezone: string;
  defaultCheckInTime: string;
  defaultCheckOutTime: string;
  weekendDays: number[];
  displayName: string;
  slug: string;
  primaryImageUrl: string;
  galleryUrls: string[];
  hasOwnImages?: boolean;
  hasEditorialProfile: boolean;
  editorial: RoomEditorialProfile | null;
}

export interface MergedLocation extends LomCatalogLocation {
  mergedSpaces: MergedSpace[];
}

export interface ArchivedRoomProfile {
  lomSpaceId: string;
  profile: RoomEditorialProfile;
}

export interface MergedCatalogResult {
  generatedAt: string;
  catalogVersion: string;
  sourceMode: 'live' | 'demo_snapshot';
  locations: MergedLocation[];
  spaces: MergedSpace[];
  archivedProfiles: ArchivedRoomProfile[];
  posts: CmsPost[];
}
