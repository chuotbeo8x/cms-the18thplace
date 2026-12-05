-- Lược đồ PostgreSQL cho hệ thống CMS & Website đặt phòng ngoài (tách biệt khỏi LOM)
-- Nguyên tắc cốt lõi: Client/CMS KHÔNG có bảng tạo phòng riêng;
-- bảng cms_room_profiles CHỈ lưu nội dung truyền thông mở rộng gắn với lom_space_id thật do LOM cung cấp.

create table if not exists public.cms_site_config (
  id text primary key default 'default',
  brand_name text not null,
  tagline text not null,
  story_title text not null,
  story_markdown text not null,
  hero_badge text not null default '',
  hero_title text not null default '',
  hero_subtitle text not null default '',
  hero_image_url text not null default '/images/hero-courtyard.jpg',
  contact_email text not null default '',
  contact_phone text not null default '',
  contact_address text not null default '',
  footer_note text not null default '',
  theme_id text not null default 'boutique' check (theme_id in ('boutique', 'homestay', 'minimal')),
  custom_theme_json jsonb not null default '{}'::jsonb,
  sections_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.cms_location_themes (
  location_code text primary key,
  theme_id text not null check (theme_id in ('boutique', 'homestay', 'minimal')),
  custom_theme_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Khóa chặt theo lom_space_id thật từ LOM — tuyệt đối không lưu giá, sức chứa hay tạo phòng ảo.
create table if not exists public.cms_room_profiles (
  lom_space_id uuid primary key,
  custom_title text not null default '',
  slug text not null default '',
  subtitle text not null default '',
  editorial_markdown text not null default '',
  highlights jsonb not null default '[]'::jsonb,
  gallery_urls jsonb not null default '[]'::jsonb,
  video_url text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  featured boolean not null default false,
  sort_order integer not null default 100,
  updated_at timestamptz not null default now()
);

create table if not exists public.cms_posts (
  id text primary key,
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  category text not null default 'Cẩm nang',
  cover_image_url text not null default '',
  body_markdown text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  location_code text not null default '',
  attached_space_ids uuid[] not null default array[]::uuid[],
  seo_title text not null default '',
  seo_description text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cms_posts_status_idx on public.cms_posts(status, published_at desc);
