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

export type ThemeId = 'boutique' | 'homestay' | 'minimal' | 'nocturne';
export type ColorMode = 'light' | 'dark';
export type FontPairingId =
  | 'editorial_serif'
  | 'luxury_cormorant'
  | 'warm_humanist'
  | 'modern_sans'
  | 'geometric_jakarta';
export type FontScaleId = 'compact' | 'balanced' | 'editorial_large';
export type RadiusPreset = 'sharp' | 'soft' | 'rounded' | 'pill';
export type ShadowStyle = 'flat' | 'subtle' | 'elevated';
export type SectionDensity = 'cozy' | 'balanced' | 'airy';
export type HeaderStyle = 'overlay' | 'solid';
export type FooterStyle = 'editorial_giant' | 'compact';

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
export type FooterTone = 'surface_alt' | 'surface' | 'paper' | 'accent_dark';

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
  showThemeSwitcher: boolean;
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
  customBg: string;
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

export type BlockTone = 'inherit' | 'paper' | 'surface' | 'surface_alt' | 'accent_dark';
export type BlockPadding = 'none' | 'sm' | 'md' | 'lg';
export type BlockWidth = 'narrow' | 'normal' | 'wide' | 'full';

export interface BlockStyleTokens {
  tone?: BlockTone;
  paddingY?: BlockPadding;
  containerWidth?: BlockWidth;
  customBg?: string;
}

export interface PageBlock {
  instanceId: string;
  type: BlockType;
  enabled: boolean;
  variant: string;
  style?: BlockStyleTokens;
  props: Record<string, unknown>;
}

export interface ThemeTokens {
  id: ThemeId;
  name: string;
  description: string;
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
  fontPairing: FontPairingId;
  fontScale: FontScaleId;
  radius: RadiusPreset;
  shadowStyle: ShadowStyle;
  sectionDensity: SectionDensity;
  headerStyle: HeaderStyle;
  footerStyle: FooterStyle;
}

export type ThemeOverrides = Partial<
  Pick<
    ThemeTokens,
    | 'colorMode'
    | 'bg'
    | 'surface'
    | 'surfaceAlt'
    | 'ink'
    | 'muted'
    | 'primary'
    | 'primaryInk'
    | 'accent'
    | 'accentInk'
    | 'border'
    | 'ring'
    | 'destructive'
    | 'success'
    | 'warning'
    | 'fontPairing'
    | 'fontScale'
    | 'radius'
    | 'shadowStyle'
    | 'sectionDensity'
    | 'headerStyle'
    | 'footerStyle'
  >
>;

export interface SavedThemePreset {
  id: string;
  name: string;
  description: string;
  baseThemeId: ThemeId;
  overrides: ThemeOverrides;
  updatedAt: string;
}

export interface LocationThemeOverride {
  locationCode: string;
  themeId: ThemeId;
  custom?: ThemeOverrides;
  blocks?: PageBlock[];
  headerConfig?: SiteHeaderConfig;
  footerConfig?: SiteFooterConfig;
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
  themeId: ThemeId;
  customTheme: ThemeOverrides;
  sections: HomepageSectionConfig[];
  blocks?: PageBlock[];
  headerConfig?: SiteHeaderConfig;
  footerConfig?: SiteFooterConfig;
  updatedAt: string;
}

export interface StudioDraftPayload {
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  updatedAt: string;
}

export interface StudioSnapshot {
  id: string;
  label: string;
  createdAt: string;
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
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
}

export interface CmsState {
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  roomProfiles: Record<string, RoomEditorialProfile>;
  posts: CmsPost[];
  savedThemes?: SavedThemePreset[];
  draft?: StudioDraftPayload | null;
  snapshots?: StudioSnapshot[];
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
