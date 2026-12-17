"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Users,
  Briefcase,
  Archive,
  Calendar,
  Sparkles,
  Newspaper,
  QrCode,
  Bot,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  PUBLIC_NAV_CATEGORIES,
  PublicNavCategory,
  PublicNavItemIconKey,
  isPublicHomePath,
  isPublicNavCategoryActive,
  isPublicNavItemActive,
  shouldUseHeroOverlayNavbar,
} from "@/lib/navigation/publicNav";

function renderNavIcon(key: PublicNavItemIconKey) {
  switch (key) {
    case "users":
      return <Users size={18} className="text-[#E31837]" aria-hidden="true" />;
    case "briefcase":
      return <Briefcase size={18} className="text-blue-600" aria-hidden="true" />;
    case "archive":
      return <Archive size={18} className="text-amber-600" aria-hidden="true" />;
    case "calendar":
      return <Calendar size={18} className="text-emerald-600" aria-hidden="true" />;
    case "sparkles":
      return <Sparkles size={18} className="text-[#E31837]" aria-hidden="true" />;
    case "newspaper":
      return <Newspaper size={18} className="text-indigo-600" aria-hidden="true" />;
    case "qr":
      return <QrCode size={18} className="text-gray-900" aria-hidden="true" />;
    case "bot":
      return <Bot size={18} className="text-blue-600" aria-hidden="true" />;
  }
}

interface MegaState {
  path: string;
  id: PublicNavCategory["id"] | null;
  pinned: boolean;
}

export function PublikNavbar() {
  const pathname = usePathname();
  const isHome = isPublicHomePath(pathname);

  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const isMobileMenuOpen = menuOpenPath === pathname;

  const [megaState, setMegaState] = useState<MegaState>({
    path: pathname,
    id: null,
    pinned: false,
  });
  const openCategoryId = megaState.path === pathname ? megaState.id : null;
  const pinnedCategoryId =
    megaState.path === pathname && megaState.pinned ? megaState.id : null;

  const [isNavigating, setIsNavigating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  const headerContainerRef = useRef<HTMLElement>(null);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const triggerRefs = useRef<
    Partial<Record<PublicNavCategory["id"], HTMLButtonElement | null>>
  >({});

  const clearHoverTimer = useCallback(() => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const closeMegaMenu = useCallback(
    (restoreFocusTo?: PublicNavCategory["id"] | null) => {
      clearHoverTimer();
      setMegaState({ path: pathname, id: null, pinned: false });
      if (restoreFocusTo) {
        triggerRefs.current[restoreFocusTo]?.focus();
      }
    },
    [clearHoverTimer, pathname]
  );

  // Sinkronkan posisi scroll aktual via passive scroll listener (hindari false-trigger IntersectionObserver saat Suspense stream tersembunyi)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncScroll = () => {
      const nextY = window.scrollY || document.documentElement.scrollTop || 0;
      setScrollY(nextY);
    };

    const rafId = window.requestAnimationFrame(syncScroll);
    const settleTimer = window.setTimeout(syncScroll, 120);
    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", syncScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", syncScroll);
    };
  }, [pathname]);

  // Tutup mega-menu / menu mobile dengan Escape atau klik di luar header
  useEffect(() => {
    if (!isMobileMenuOpen && !openCategoryId) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (openCategoryId) {
          closeMegaMenu(openCategoryId);
        }
        if (isMobileMenuOpen) {
          setMenuOpenPath(null);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (
        headerContainerRef.current &&
        e.target instanceof Node &&
        !headerContainerRef.current.contains(e.target)
      ) {
        closeMegaMenu();
        setMenuOpenPath(null);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isMobileMenuOpen, openCategoryId, closeMegaMenu]);

  // Selesaikan progress bar navigasi setelah rute berubah
  useEffect(() => {
    progressTimersRef.current.forEach(clearTimeout);
    progressTimersRef.current = [];
    const finishTimer = setTimeout(() => {
      setProgress(100);
    }, 0);
    const resetTimer = setTimeout(() => {
      setIsNavigating(false);
      setProgress(0);
    }, 200);
    return () => {
      clearTimeout(finishTimer);
      clearTimeout(resetTimer);
    };
  }, [pathname]);

  useEffect(() => {
    return () => {
      clearHoverTimer();
    };
  }, [clearHoverTimer]);

  const handleLinkClick = (href: string) => {
    clearHoverTimer();
    setMegaState({ path: pathname, id: null, pinned: false });
    setMenuOpenPath(null);

    if (pathname === href || href.startsWith("/#")) {
      return;
    }
    progressTimersRef.current.forEach(clearTimeout);
    setIsNavigating(true);
    setProgress(30);

    const step1 = setTimeout(() => setProgress(70), 100);
    const step2 = setTimeout(() => setProgress(90), 300);
    progressTimersRef.current = [step1, step2];
  };

  const handleCategoryPointerEnter = (
    categoryId: PublicNavCategory["id"],
    pointerType: string
  ) => {
    if (
      pointerType === "touch" ||
      typeof window === "undefined" ||
      !window.matchMedia("(hover: hover)").matches
    ) {
      return;
    }
    clearHoverTimer();
    setMegaState((prev) => {
      const samePath = prev.path === pathname;
      const keepPinned = samePath && prev.pinned && prev.id === categoryId;
      return { path: pathname, id: categoryId, pinned: keepPinned };
    });
  };

  const handleCategoryPointerLeave = (categoryId: PublicNavCategory["id"]) => {
    clearHoverTimer();
    if (pinnedCategoryId === categoryId) return;
    hoverCloseTimerRef.current = setTimeout(() => {
      setMegaState((prev) => {
        if (prev.path === pathname && prev.id === categoryId && !prev.pinned) {
          return { path: pathname, id: null, pinned: false };
        }
        return prev;
      });
    }, 140);
  };

  const handleTriggerClick = (categoryId: PublicNavCategory["id"]) => {
    clearHoverTimer();
    setMegaState((prev) => {
      const isCurrentlyOpen = prev.path === pathname && prev.id === categoryId;
      const isCurrentlyPinned = isCurrentlyOpen && prev.pinned;

      // Jika sedang hover-preview lalu diklik, pin menu agar tetap terbuka
      if (isCurrentlyOpen && !isCurrentlyPinned) {
        return { path: pathname, id: categoryId, pinned: true };
      }
      // Jika sudah ter-pin, toggle tutup
      if (isCurrentlyPinned) {
        return { path: pathname, id: null, pinned: false };
      }
      // Jika sebelumnya tertutup, buka & pin
      return { path: pathname, id: categoryId, pinned: true };
    });
  };

  const isOverlayHero = shouldUseHeroOverlayNavbar({
    pathname,
    scrollY,
    isMobileMenuOpen,
  });

  return (
    <>
      {isNavigating && (
        <div
          className="fixed top-0 left-0 right-0 z-[100] h-0.5 bg-transparent overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="h-full bg-gradient-to-r from-[#E31837] via-[#FFD700] to-[#008000] transition-all duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <header
        ref={headerContainerRef}
        className={`${
          isHome ? "fixed top-0 left-0 right-0" : "sticky top-0"
        } z-50 w-full transition-[background-color,border-color,box-shadow,color] duration-300 motion-reduce:transition-none [overflow-anchor:none] ${
          isOverlayHero
            ? "bg-gradient-to-b from-black/55 via-black/22 to-transparent border-b border-transparent text-white"
            : "bg-white/85 backdrop-blur-xl border-b border-gray-200/75 text-gray-950 shadow-[0_4px_24px_rgba(15,23,42,0.06)]"
        }`}
      >
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          {/* Kiri: 1 tombol brand ringkas (logo kecil Pilar Bangsa + nama) + 3 kategori hover menu */}
          <div className="flex items-center gap-6 lg:gap-8">
            <Link
              href="/"
              prefetch={true}
              onClick={() => handleLinkClick("/")}
              className={`inline-flex items-center gap-2.5 rounded-full py-1.5 pr-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${
                isOverlayHero
                  ? "text-white focus-visible:outline-white"
                  : "text-gray-950 focus-visible:outline-gray-950"
              }`}
            >
              <span
                className={`w-7 h-7 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 ring-1 transition-all duration-300 motion-reduce:transition-none ${
                  isOverlayHero
                    ? "ring-white/30 shadow-xs"
                    : "ring-gray-200/80"
                }`}
              >
                <Image
                  src="/logo_pilar.svg"
                  alt=""
                  width={24}
                  height={24}
                  loading="eager"
                  className="w-full h-full object-contain rounded-full"
                />
              </span>
              <span className="font-semibold tracking-tight text-[17px] whitespace-nowrap">
                Pilar Bangsa
              </span>
            </Link>

            {/* Navigasi Desktop dengan Hover Frosted-Glass Mega-Menu */}
            <nav aria-label="Utama" className="hidden md:block">
              <ul className="flex items-center gap-1.5">
                {PUBLIC_NAV_CATEGORIES.map((category) => {
                  const isOpen = openCategoryId === category.id;
                  const isCategoryActive = isPublicNavCategoryActive(
                    pathname,
                    category
                  );
                  const panelId = `publik-nav-panel-${category.id}`;

                  return (
                    <li
                      key={category.id}
                      className="lg:relative"
                      onPointerEnter={(e) =>
                        handleCategoryPointerEnter(category.id, e.pointerType)
                      }
                      onPointerLeave={() =>
                        handleCategoryPointerLeave(category.id)
                      }
                      onBlur={(e) => {
                        if (
                          e.relatedTarget instanceof Node &&
                          !e.currentTarget.contains(e.relatedTarget)
                        ) {
                          closeMegaMenu();
                        }
                      }}
                    >
                      <button
                        ref={(el) => {
                          triggerRefs.current[category.id] = el;
                        }}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => handleTriggerClick(category.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                          isOverlayHero
                            ? "focus-visible:outline-white"
                            : "focus-visible:outline-gray-950"
                        } ${
                          isOpen
                            ? isOverlayHero
                              ? "bg-gray-950/92 text-white ring-1 ring-white/20 shadow-sm"
                              : "bg-gray-950 text-white shadow-sm"
                            : isOverlayHero
                              ? "text-white/90 hover:text-white hover:bg-white/12"
                              : isCategoryActive
                                ? "bg-gray-100 text-gray-950 font-semibold"
                                : "text-gray-700 hover:text-gray-950 hover:bg-gray-900/5"
                        }`}
                      >
                        <span>{category.label}</span>
                        {isCategoryActive && !isOpen && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isOverlayHero ? "bg-white" : "bg-[#E31837]"
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <ChevronDown
                          size={14}
                          aria-hidden="true"
                          className={`transition-transform duration-200 motion-reduce:transition-none ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {/* Floating Frosted-Glass Mega-Menu Card */}
                      <div
                        id={panelId}
                        hidden={!isOpen}
                        className={`absolute left-5 lg:left-0 top-[calc(100%+0.5rem)] lg:top-[calc(100%+0.75rem)] w-[min(560px,calc(100vw-2.5rem))] rounded-[28px] bg-white/88 backdrop-blur-2xl border border-white/80 ring-1 ring-black/8 shadow-[0_24px_64px_rgba(15,23,42,0.18)] p-5 sm:p-6 text-gray-950 z-50 before:content-[''] before:absolute before:-top-4 before:inset-x-0 before:h-4 ${
                          isOpen
                            ? "opacity-100 translate-y-0 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"
                            : "opacity-0 -translate-y-1 pointer-events-none"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-900/10">
                          <p className="text-base sm:text-[17px] font-semibold tracking-tight text-gray-950">
                            {category.headline}
                          </p>
                          <Link
                            href={category.ctaHref}
                            prefetch={true}
                            onClick={() => handleLinkClick(category.ctaHref)}
                            className="inline-flex items-center gap-1 rounded-full border border-gray-900/15 bg-white/75 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950"
                          >
                            <span>{category.ctaLabel}</span>
                            <ChevronRight size={13} aria-hidden="true" />
                          </Link>
                        </div>

                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {category.items.map((item) => {
                            const isActive = isPublicNavItemActive(
                              pathname,
                              item.href
                            );
                            return (
                              <li key={item.href}>
                                <Link
                                  href={item.href}
                                  prefetch={true}
                                  aria-current={isActive ? "page" : undefined}
                                  onClick={() => handleLinkClick(item.href)}
                                  className={`group/item flex items-start gap-3.5 rounded-2xl p-3 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950 ${
                                    isActive
                                      ? "bg-white ring-1 ring-gray-900/15 shadow-xs"
                                      : "hover:bg-white/75"
                                  }`}
                                >
                                  <span className="w-10 h-10 rounded-xl bg-white border border-gray-200/90 shadow-2xs flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform motion-reduce:transition-none">
                                    {renderNavIcon(item.icon)}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-2">
                                      <span className="text-sm font-semibold text-gray-950 truncate">
                                        {item.label}
                                      </span>
                                      {isActive && (
                                        <span className="inline-flex items-center rounded-full bg-gray-950 px-2 py-0.5 text-[10px] font-semibold text-white">
                                          Aktif
                                        </span>
                                      )}
                                    </span>
                                    <span className="block text-xs text-gray-600 leading-snug mt-0.5 line-clamp-2">
                                      {item.description}
                                    </span>
                                  </span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Kanan: Bersih pada desktop; hanya tombol menu pada layar seluler */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() =>
                setMenuOpenPath(isMobileMenuOpen ? null : pathname)
              }
              className={`md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isOverlayHero
                  ? "text-white hover:bg-white/15 focus-visible:outline-white"
                  : "text-gray-800 hover:bg-gray-100 focus-visible:outline-gray-950"
              }`}
              aria-label={isMobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="publik-mobile-menu"
            >
              {isMobileMenuOpen ? (
                <X size={22} aria-hidden="true" />
              ) : (
                <Menu size={22} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Panel Menu Seluler: Terkelompok berdasarkan 3 kategori */}
        {isMobileMenuOpen && (
          <nav
            id="publik-mobile-menu"
            aria-label="Utama Seluler"
            className="md:hidden w-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-gray-200/80 bg-white/95 backdrop-blur-xl text-gray-950 shadow-xl"
          >
            <div className="px-5 py-5 space-y-6">
              {PUBLIC_NAV_CATEGORIES.map((category) => (
                <div key={category.id} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      {category.label}
                    </p>
                    <Link
                      href={category.ctaHref}
                      prefetch={true}
                      onClick={() => handleLinkClick(category.ctaHref)}
                      className="text-xs font-semibold text-gray-700 hover:text-gray-950 inline-flex items-center gap-0.5"
                    >
                      <span>{category.ctaLabel}</span>
                      <ChevronRight size={12} aria-hidden="true" />
                    </Link>
                  </div>

                  <ul className="space-y-1.5">
                    {category.items.map((item) => {
                      const isActive = isPublicNavItemActive(
                        pathname,
                        item.href
                      );
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            prefetch={true}
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => handleLinkClick(item.href)}
                            className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gray-950 ${
                              isActive
                                ? "bg-gray-100 ring-1 ring-gray-900/12"
                                : "hover:bg-gray-50"
                            }`}
                          >
                            <span className="w-9 h-9 rounded-xl bg-white border border-gray-200 shadow-2xs flex items-center justify-center shrink-0">
                              {renderNavIcon(item.icon)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-gray-950">
                                  {item.label}
                                </span>
                                {isActive && (
                                  <span className="inline-flex items-center rounded-full bg-gray-950 px-2 py-0.5 text-[10px] font-semibold text-white">
                                    Aktif
                                  </span>
                                )}
                              </span>
                              <span className="block text-xs text-gray-600 line-clamp-1">
                                {item.description}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
