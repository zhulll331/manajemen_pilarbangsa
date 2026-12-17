import test from 'node:test';
import assert from 'node:assert/strict';

import { isHeroVideoUrl } from '../src/lib/heroSlides.ts';
import {
  PUBLIC_NAV_CATEGORIES,
  isPublicNavCategoryActive,
  isPublicNavItemActive,
  shouldUseHeroOverlayNavbar,
} from '../src/lib/navigation/publicNav.ts';

test('isHeroVideoUrl detects direct video URLs including fragments and query strings', () => {
  assert.equal(
    isHeroVideoUrl(
      'https://storage.googleapis.com/gdm-deepmind-com-prod-public/media/AiCikdWJgE5wUhE2/nano-banana____key-visual__1920x1080.webm#t=0.1'
    ),
    true
  );
  assert.equal(isHeroVideoUrl('https://cdn.example.com/banner/clip.MP4?token=abc'), true);
  assert.equal(isHeroVideoUrl('https://cdn.example.com/banner/clip.ogg'), true);

  assert.equal(
    isHeroVideoUrl(
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1400&q=80'
    ),
    false
  );
  assert.equal(isHeroVideoUrl('https://drive.google.com/file/d/12345/view'), false);
  assert.equal(isHeroVideoUrl(''), false);
  assert.equal(isHeroVideoUrl(null), false);
  assert.equal(isHeroVideoUrl(undefined), false);
});

test('PUBLIC_NAV_CATEGORIES defines 3 categories with all expected public and dashboard routes', () => {
  assert.deepEqual(
    PUBLIC_NAV_CATEGORIES.map((category) => category.id),
    ['organisasi', 'kegiatan', 'layanan']
  );

  const allHrefs = PUBLIC_NAV_CATEGORIES.flatMap((category) =>
    category.items.map((item) => item.href)
  );
  assert.deepEqual(allHrefs, [
    '/tentang-kami',
    '/program-kerja',
    '/arsip',
    '/kegiatan',
    '/twibbon',
    '/#berita-ukm',
    '/qr',
    '/#pilar-ai',
  ]);

  assert.equal(allHrefs.includes('/login'), false);
  assert.equal(
    PUBLIC_NAV_CATEGORIES.some((category) => category.ctaHref === '/login'),
    false
  );
});

test('isPublicNavItemActive and isPublicNavCategoryActive match routes without false-matching hashes', () => {
  assert.equal(isPublicNavItemActive('/', '/kegiatan'), false);
  assert.equal(isPublicNavItemActive('/', '/#berita-ukm'), false);
  assert.equal(isPublicNavItemActive('/', '/#pilar-ai'), false);

  assert.equal(isPublicNavItemActive('/kegiatan', '/kegiatan'), true);
  assert.equal(isPublicNavItemActive('/kegiatan/diklat-2026', '/kegiatan'), true);
  assert.equal(isPublicNavItemActive('/twibbon/harlah-2026', '/twibbon'), true);
  assert.equal(isPublicNavItemActive('/qr', '/qr'), true);

  const organisasiCategory = PUBLIC_NAV_CATEGORIES[0];
  const kegiatanCategory = PUBLIC_NAV_CATEGORIES[1];
  const layananCategory = PUBLIC_NAV_CATEGORIES[2];

  assert.equal(isPublicNavCategoryActive('/tentang-kami', organisasiCategory), true);
  assert.equal(isPublicNavCategoryActive('/tentang-kami', kegiatanCategory), false);
  assert.equal(isPublicNavCategoryActive('/twibbon/harlah', kegiatanCategory), true);
  assert.equal(isPublicNavCategoryActive('/qr', layananCategory), true);
  assert.equal(isPublicNavCategoryActive('/', layananCategory), false);
});

test('shouldUseHeroOverlayNavbar stays transparent at top of homepage and turns frosted on scroll or inner routes', () => {
  assert.equal(
    shouldUseHeroOverlayNavbar({ pathname: '/', scrollY: 0, isMobileMenuOpen: false }),
    true
  );
  assert.equal(
    shouldUseHeroOverlayNavbar({ pathname: '/', scrollY: 16, isMobileMenuOpen: false }),
    true
  );
  assert.equal(
    shouldUseHeroOverlayNavbar({ pathname: '/', scrollY: 80, isMobileMenuOpen: false }),
    false
  );
  assert.equal(
    shouldUseHeroOverlayNavbar({ pathname: '/', scrollY: 0, isMobileMenuOpen: true }),
    false
  );
  assert.equal(
    shouldUseHeroOverlayNavbar({ pathname: '/kegiatan', scrollY: 0, isMobileMenuOpen: false }),
    false
  );
});
