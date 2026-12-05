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

export type ThemeId = 'boutique' | 'homestay' | 'minimal';
export type FontPairingId = 'editorial_serif' | 'warm_humanist' | 'modern_sans';
export type RadiusPreset = 'sharp' | 'soft' | 'rounded';
export type HeaderStyle = 'overlay' | 'solid';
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

export interface ThemeTokens {
  id: ThemeId;
  name: string;
  description: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  muted: string;
  primary: string;
  primaryInk: string;
  accent: string;
  border: string;
  fontPairing: FontPairingId;
  radius: RadiusPreset;
  headerStyle: HeaderStyle;
}

export type ThemeOverrides = Partial<
  Pick<
    ThemeTokens,
    | 'bg'
    | 'surface'
    | 'surfaceAlt'
    | 'ink'
    | 'muted'
    | 'primary'
    | 'primaryInk'
    | 'accent'
    | 'border'
    | 'fontPairing'
    | 'radius'
    | 'headerStyle'
  >
>;

export interface LocationThemeOverride {
  locationCode: string;
  themeId: ThemeId;
  custom?: ThemeOverrides;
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
  updatedAt: string;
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
