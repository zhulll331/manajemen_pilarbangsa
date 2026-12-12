import React from 'react';

export function HeroSliderSkeleton() {
  return (
    <div
      role="status"
      aria-label="Memuat sorotan beranda"
      className="relative w-full min-h-[100svh] h-[100dvh] md:h-[clamp(600px,100svh,960px)] md:min-h-[600px] flex items-center justify-center overflow-hidden bg-[#0b0d12]"
    >
      <div className="relative z-10 w-full max-w-4xl mx-auto px-5 sm:px-8 pt-24 pb-24 flex flex-col items-center text-center space-y-6 animate-pulse">
        <div className="h-8 w-44 rounded-full bg-white/12 border border-white/15" />
        <div className="space-y-3 w-full max-w-2xl flex flex-col items-center">
          <div className="h-11 sm:h-14 w-4/5 rounded-2xl bg-white/15" />
          <div className="h-11 sm:h-14 w-3/5 rounded-2xl bg-white/10" />
        </div>
        <div className="space-y-2.5 w-full max-w-xl flex flex-col items-center">
          <div className="h-4 w-full rounded-full bg-white/10" />
          <div className="h-4 w-4/5 rounded-full bg-white/10" />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
          <div className="h-12 w-48 rounded-full bg-white/25" />
          <div className="h-12 w-44 rounded-full bg-white/12 border border-white/20" />
        </div>
      </div>
    </div>
  );
}
