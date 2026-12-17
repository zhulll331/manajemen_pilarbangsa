export type PublicNavItemIconKey =
  | 'users'
  | 'briefcase'
  | 'archive'
  | 'calendar'
  | 'sparkles'
  | 'newspaper'
  | 'qr'
  | 'bot';

export interface PublicNavLinkItem {
  href: string;
  label: string;
  description: string;
  icon: PublicNavItemIconKey;
}

export interface PublicNavCategory {
  id: 'organisasi' | 'kegiatan' | 'layanan';
  label: string;
  headline: string;
  ctaLabel: string;
  ctaHref: string;
  items: PublicNavLinkItem[];
}

export const PUBLIC_NAV_CATEGORIES: PublicNavCategory[] = [
  {
    id: 'organisasi',
    label: 'Organisasi',
    headline: 'Mengenal UKM Pilar Bangsa',
    ctaLabel: 'Tentang Kami',
    ctaHref: '/tentang-kami',
    items: [
      {
        href: '/tentang-kami',
        label: 'Tentang Kami',
        description: 'Profil, visi, misi & struktur UKM',
        icon: 'users',
      },
      {
        href: '/program-kerja',
        label: 'Program Kerja',
        description: 'Roadmap & transparansi proker periode aktif',
        icon: 'briefcase',
      },
      {
        href: '/arsip',
        label: 'Arsip UKM',
        description: 'Dokumen resmi, SK & publikasi organisasi',
        icon: 'archive',
      },
    ],
  },
  {
    id: 'kegiatan',
    label: 'Kegiatan',
    headline: 'Agenda, liputan & dokumentasi',
    ctaLabel: 'Semua Kegiatan',
    ctaHref: '/kegiatan',
    items: [
      {
        href: '/kegiatan',
        label: 'Agenda & Kegiatan',
        description: 'Jadwal, pendaftaran & laporan kegiatan resmi',
        icon: 'calendar',
      },
      {
        href: '/twibbon',
        label: 'Twibbon',
        description: 'Bingkai kampanye digital siap pakai',
        icon: 'sparkles',
      },
      {
        href: '/#berita-ukm',
        label: 'Berita UKM',
        description: 'Kabar terkini & liputan aktivitas anggota',
        icon: 'newspaper',
      },
    ],
  },
  {
    id: 'layanan',
    label: 'Layanan Digital',
    headline: 'Ekosistem digital terpadu UKM',
    ctaLabel: 'Buka QR Generator',
    ctaHref: '/qr',
    items: [
      {
        href: '/qr',
        label: 'QR Code Generator',
        description: 'Buat kode QR instan untuk kebutuhan acara',
        icon: 'qr',
      },
      {
        href: '/#pilar-ai',
        label: 'Asisten AI Pilar',
        description: 'Tanya AD/ART, proker & info organisasi',
        icon: 'bot',
      },
    ],
  },
];

export function isPublicNavItemActive(pathname: string, href: string): boolean {
  if (!pathname || !href || href.startsWith('/#') || href.includes('#')) {
    return false;
  }
  return pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
}

export function isPublicNavCategoryActive(
  pathname: string,
  category: PublicNavCategory
): boolean {
  return category.items.some((item) => isPublicNavItemActive(pathname, item.href));
}

export const NAVBAR_SCROLL_THRESHOLD_PX = 32;

export function isPublicHomePath(pathname?: string | null): boolean {
  return pathname === '/' || pathname === '' || pathname == null;
}

export function shouldUseHeroOverlayNavbar({
  pathname,
  scrollY,
  isMobileMenuOpen,
}: {
  pathname?: string | null;
  scrollY: number;
  isMobileMenuOpen: boolean;
}): boolean {
  return (
    isPublicHomePath(pathname) &&
    scrollY <= NAVBAR_SCROLL_THRESHOLD_PX &&
    !isMobileMenuOpen
  );
}
