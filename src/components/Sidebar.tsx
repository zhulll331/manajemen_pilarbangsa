"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Loader2, LogOut, UserCircle, X } from "lucide-react";
import { performClientLogout } from "@/lib/auth/client-logout";
import { getDashboardMenu, isDashboardMenuActive } from "./dashboard-navigation";

export function Sidebar({
  role = "ketua",
  isOpen = false,
  setIsOpen,
  isLoggingOut,
  onLogout,
}: {
  role?: string;
  isOpen?: boolean;
  setIsOpen?: (value: boolean) => void;
  isLoggingOut?: boolean;
  onLogout?: () => void;
}) {
  const pathname = usePathname();
  const sidebarRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [internalLoggingOut, setInternalLoggingOut] = useState(false);
  const loggingOut = isLoggingOut ?? internalLoggingOut;

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    if (onLogout) {
      onLogout();
      return;
    }
    setInternalLoggingOut(true);
    setIsOpen?.(false);
    await performClientLogout();
  };

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen?.(false);
      if (event.key !== "Tab") return;
      const controls = Array.from(
        sidebarRef.current?.querySelectorAll<HTMLElement>("a[href], button") || []
      ).filter((element) => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      previousFocus?.focus();
    };
  }, [isOpen, setIsOpen]);

  return (
    <>
      {isOpen && (
        <div
          className="admin-nav-backdrop"
          onClick={() => setIsOpen?.(false)}
          aria-hidden="true"
        />
      )}
      <div className="admin-sidebar-slot">
        <aside
          ref={sidebarRef}
          id="admin-navigation"
          aria-label="Navigasi pengurus"
          className={`admin-sidebar ${isOpen ? "is-open" : ""}`}
        >
          <Link
            href="/"
            onClick={() => setIsOpen?.(false)}
            className="admin-brand"
            aria-label="Pilar Bangsa — website publik"
          >
            <Image src="/logo_pilar.svg" alt="" width={46} height={46} priority />
            <span className="admin-nav-label">
              <strong>Pilar Bangsa</strong>
              <small>DIGITAL OFFICE</small>
            </span>
          </Link>

          <button
            ref={closeRef}
            onClick={() => setIsOpen?.(false)}
            className="admin-mobile-close"
            aria-label="Tutup navigasi"
          >
            <X size={20} />
          </button>

          <nav id="admin-menu-items" className="admin-menu" aria-label="Menu utama">
            {getDashboardMenu(role).map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setIsOpen?.(false)}
                className="admin-nav-item"
                aria-current={isDashboardMenuActive(pathname, href) ? "page" : undefined}
                aria-label={label}
                title={label}
              >
                <Icon size={21} strokeWidth={1.7} />
                <span className="admin-nav-label">{label}</span>
              </Link>
            ))}
          </nav>

          <div className="admin-sidebar-bottom">
            <Link
              href="/"
              onClick={() => setIsOpen?.(false)}
              className="admin-nav-item"
              aria-label="Website publik"
              title="Website publik"
            >
              <ArrowUpRight size={21} />
              <span className="admin-nav-label">Website publik</span>
            </Link>
            <Link
              href="/dashboard/profil"
              onClick={() => setIsOpen?.(false)}
              className="admin-nav-item"
              aria-current={pathname === "/dashboard/profil" ? "page" : undefined}
              aria-label="Profil saya"
              title="Profil saya"
            >
              <UserCircle size={21} />
              <span className="admin-nav-label">Profil saya</span>
            </Link>
            <button
              type="button"
              onClick={handleLogoutClick}
              disabled={loggingOut}
              aria-busy={loggingOut}
              className="admin-nav-item admin-logout"
              aria-label={loggingOut ? "Sedang keluar" : "Keluar"}
              title={loggingOut ? "Sedang keluar..." : "Keluar"}
            >
              {loggingOut ? (
                <Loader2 size={20} className="animate-spin" aria-hidden="true" />
              ) : (
                <LogOut size={20} aria-hidden="true" />
              )}
              <span className="admin-nav-label">
                {loggingOut ? "Keluar..." : "Keluar"}
              </span>
            </button>
            <div className="admin-identity-line" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
