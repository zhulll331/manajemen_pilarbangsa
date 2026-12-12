import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HeroSlideItem, splitHeroTitle } from '@/lib/heroSlides';

interface HeroCtaLinkProps {
  href: string;
  className: string;
  children: React.ReactNode;
}

function HeroCtaLink({ href, className, children }: HeroCtaLinkProps) {
  const isExternal = /^https?:\/\//i.test(href);
  if (isExternal) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function HeroSlideContent({ slide }: { slide: HeroSlideItem }) {
  const { primaryLine, accentLine } = splitHeroTitle(slide.title);

  return (
    <div className="flex flex-col items-center text-center space-y-5 sm:space-y-6">
      {slide.badge && (
        <div className="pb-hero-stagger pb-hero-stagger-1 inline-flex items-center gap-2 rounded-full bg-white/12 backdrop-blur-md border border-white/25 px-4 py-1.5 text-xs font-medium tracking-wide text-white/95 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden="true" />
          <span>{slide.badge}</span>
        </div>
      )}

      <h1 className="pb-hero-stagger pb-hero-stagger-2 text-4xl sm:text-6xl lg:text-[4.5rem] font-bold tracking-[-0.03em] leading-[1.06] text-white [text-shadow:0_4px_30px_rgba(0,0,0,0.38)] text-balance">
        <span className="block">{primaryLine}</span>
        {accentLine && <span className="block text-white/95 mt-1">{accentLine}</span>}
      </h1>

      {slide.description && (
        <p className="pb-hero-stagger pb-hero-stagger-3 max-w-[21rem] sm:max-w-2xl mx-auto text-base sm:text-lg lg:text-xl text-white/88 leading-relaxed font-normal [text-shadow:0_2px_18px_rgba(0,0,0,0.38)] line-clamp-3 text-pretty">
          {slide.description}
        </p>
      )}

      <div className="pb-hero-stagger pb-hero-stagger-4 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-3.5 pt-2 w-full sm:w-auto">
        <HeroCtaLink
          href={slide.cta_primary_href}
          className="inline-flex items-center justify-center gap-2 min-h-[48px] min-w-[200px] sm:min-w-0 px-7 py-3 rounded-full bg-white hover:bg-gray-100 text-gray-950 font-semibold text-sm sm:text-[15px] shadow-[0_12px_32px_rgba(0,0,0,0.24)] transition-all hover:scale-[1.02] motion-reduce:hover:scale-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span>{slide.cta_primary_label}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </HeroCtaLink>

        {slide.cta_secondary_label && slide.cta_secondary_href && (
          <HeroCtaLink
            href={slide.cta_secondary_href}
            className="inline-flex items-center justify-center min-h-[48px] min-w-[200px] sm:min-w-0 px-7 py-3 rounded-full bg-white/14 hover:bg-white/24 text-white border border-white/30 backdrop-blur-md font-semibold text-sm sm:text-[15px] transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <span>{slide.cta_secondary_label}</span>
          </HeroCtaLink>
        )}
      </div>
    </div>
  );
}
