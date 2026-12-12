'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  FALLBACK_HERO_SLIDE,
  HeroSlideItem,
  isHeroVideoUrl,
  normalizeHeroImageUrl,
  shouldUnoptimizeHeroImage,
} from '@/lib/heroSlides';

interface HeroSlideMediaProps {
  slides: HeroSlideItem[];
  currentIndex: number;
  isPaused?: boolean;
  prefersReducedMotion?: boolean;
}

function HeroVideoElement({
  src,
  isActive,
  isPriority,
  isPaused,
  prefersReducedMotion,
  onError,
}: {
  src: string;
  isActive: boolean;
  isPriority: boolean;
  isPaused: boolean;
  prefersReducedMotion: boolean;
  onError: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isActive || isPaused || prefersReducedMotion) {
      video.pause();
      return;
    }

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Browser dapat membatasi autoplay sebelum interaksi; video tetap muted & siap diputar
      });
    }
  }, [isActive, isPaused, prefersReducedMotion]);

  return (
    <video
      ref={videoRef}
      src={src}
      autoPlay={!prefersReducedMotion && isActive}
      muted
      loop
      playsInline
      preload={isPriority ? 'auto' : 'metadata'}
      aria-hidden="true"
      onError={onError}
      className="pb-hero-media-el"
    />
  );
}

export function HeroSlideMedia({
  slides,
  currentIndex,
  isPaused = false,
  prefersReducedMotion = false,
}: HeroSlideMediaProps) {
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});

  return (
    <div className="pb-hero-media-stage" aria-hidden="true">
      {slides.map((slide, index) => {
        const isActive = index === currentIndex;
        const normalizedUrl = normalizeHeroImageUrl(slide.image_url);
        const failKey = `${slide.id}:${normalizedUrl}`;
        const hasFailed = Boolean(failedKeys[failKey]);
        const effectiveUrl = hasFailed ? FALLBACK_HERO_SLIDE.image_url : normalizedUrl;
        const isVideo = !hasFailed && isHeroVideoUrl(effectiveUrl);

        return (
          <div
            key={slide.id}
            className={`pb-hero-media-layer ${
              isActive ? 'pb-hero-media-layer--active' : ''
            }`}
          >
            {isVideo ? (
              <HeroVideoElement
                src={effectiveUrl}
                isActive={isActive}
                isPriority={index === 0}
                isPaused={isPaused}
                prefersReducedMotion={prefersReducedMotion}
                onError={() => {
                  setFailedKeys((prev) => ({ ...prev, [failKey]: true }));
                }}
              />
            ) : (
              <Image
                src={effectiveUrl}
                alt=""
                fill
                loading={index === 0 ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : 'low'}
                unoptimized={shouldUnoptimizeHeroImage(effectiveUrl)}
                sizes="100vw"
                className="pb-hero-media-el pb-hero-media-img"
                onError={() => {
                  if (!hasFailed) {
                    setFailedKeys((prev) => ({ ...prev, [failKey]: true }));
                  }
                }}
              />
            )}
          </div>
        );
      })}

      <div className="pb-hero-scrim" />
    </div>
  );
}
