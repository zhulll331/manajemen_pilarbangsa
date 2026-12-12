'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import {
  FALLBACK_HERO_SLIDE,
  HeroSlideItem,
  isTableMissingError,
  mapHeroSlideRow,
  mapLegacyBannerToHeroSlide,
} from '@/lib/heroSlides';
import { HeroSlideContent } from './hero/HeroSlideContent';
import { HeroSlideMedia } from './hero/HeroSlideMedia';
import { HeroSliderSkeleton } from './hero/HeroSliderSkeleton';
import './hero/hero-banner.css';

const AUTOPLAY_INTERVAL_MS = 5500;
const SWIPE_THRESHOLD_PX = 45;

export function HeroSlider({ initialSlides }: { initialSlides?: HeroSlideItem[] }) {
  const hasInitialSlides = Boolean(initialSlides && initialSlides.length > 0);
  const [slides, setSlides] = useState<HeroSlideItem[]>(
    hasInitialSlides && initialSlides ? initialSlides : []
  );
  const [isLoading, setIsLoading] = useState(!hasInitialSlides);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (hasInitialSlides) return;

    let cancelled = false;
    async function loadSlides() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('hero_slides')
          .select(
            'id, image_url, badge, title, description, cta_primary_label, cta_primary_href, cta_secondary_label, cta_secondary_href, sort_order, is_active, created_at'
          )
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });

        if (cancelled) return;

        if (!error && Array.isArray(data) && data.length > 0) {
          setSlides(data.map((row, idx) => mapHeroSlideRow(row as Record<string, unknown>, idx)));
        } else if (error && isTableMissingError(error)) {
          const { data: legacyData, error: legacyError } = await supabase
            .from('banners')
            .select('id, title, subtitle, description, image_url, badge, created_at')
            .order('id', { ascending: true });

          if (!cancelled && !legacyError && Array.isArray(legacyData) && legacyData.length > 0) {
            setSlides(
              legacyData.map((row, idx) =>
                mapLegacyBannerToHeroSlide(row as Record<string, unknown>, idx)
              )
            );
          } else if (!cancelled) {
            setSlides([FALLBACK_HERO_SLIDE]);
          }
        } else {
          setSlides([FALLBACK_HERO_SLIDE]);
        }
      } catch {
        if (!cancelled) {
          setSlides([FALLBACK_HERO_SLIDE]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadSlides();
    return () => {
      cancelled = true;
    };
  }, [hasInitialSlides]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => setPrefersReducedMotion(mediaQuery.matches);
    syncPreference();

    mediaQuery.addEventListener('change', syncPreference);
    return () => mediaQuery.removeEventListener('change', syncPreference);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      setIsTabHidden(document.visibilityState !== 'visible');
    };
    handleVisibilityChange();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const safeIndex = slides.length > 0 ? currentIndex % slides.length : 0;
  const isAutoplayPaused = slides.length <= 1 || isTabHidden;

  const goToSlide = useCallback(
    (targetIndex: number, userTriggered = true) => {
      if (slides.length === 0) return;
      const normalized = ((targetIndex % slides.length) + slides.length) % slides.length;
      setCurrentIndex(normalized);
      if (userTriggered) {
        setHasUserInteracted(true);
        const targetSlide = slides[normalized];
        setAnnouncement(
          `Slide ${normalized + 1} dari ${slides.length}: ${targetSlide?.title ?? ''}`
        );
      }
    },
    [slides]
  );

  const nextSlide = useCallback(
    (userTriggered = true) => {
      goToSlide(safeIndex + 1, userTriggered);
    },
    [goToSlide, safeIndex]
  );

  const prevSlide = useCallback(
    (userTriggered = true) => {
      goToSlide(safeIndex - 1, userTriggered);
    },
    [goToSlide, safeIndex]
  );

  useEffect(() => {
    if (isAutoplayPaused) return;

    const timer = window.setTimeout(() => {
      nextSlide(false);
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [isAutoplayPaused, safeIndex, nextSlide]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1 || slides.length <= 1) {
      touchStartRef.current = null;
      return;
    }

    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        nextSlide(true);
      } else {
        prevSlide(true);
      }
    }
  };

  if (isLoading) {
    return <HeroSliderSkeleton />;
  }

  const activeSlides = slides.length > 0 ? slides : [FALLBACK_HERO_SLIDE];
  const activeSlide = activeSlides[safeIndex] ?? FALLBACK_HERO_SLIDE;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Sorotan Pilar Bangsa Digital Office"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="pb-hero-shell"
    >
      {/* Latar penuh (foto atau video) + dark scrim halus */}
      <HeroSlideMedia
        slides={activeSlides}
        currentIndex={safeIndex}
        isPaused={isTabHidden}
        prefersReducedMotion={prefersReducedMotion}
      />

      {/* Konten terpusat bergaya sinematik modern */}
      <div className="relative z-10 w-full max-w-4xl mx-auto px-5 sm:px-8 pt-20 pb-12 sm:pt-24 sm:pb-12">
        <div
          key={activeSlide.id}
          role="group"
          aria-roledescription="slide"
          aria-label={`Slide ${safeIndex + 1} dari ${activeSlides.length}`}
          aria-live="off"
        >
          <HeroSlideContent slide={activeSlide} />
        </div>
      </div>

      {/* Status live region untuk perubahan slide interaktif */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {hasUserInteracted ? announcement : ''}
      </p>
    </section>
  );
}
