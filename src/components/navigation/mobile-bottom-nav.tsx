"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreVertical, Plus, X } from "lucide-react";
import { useQuickCapture } from "@/components/inbox/quick-capture-provider";
import {
  PRIMARY_NAV_ITEMS,
  SECONDARY_NAV_ITEMS,
} from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

const PINNED_BOTTOM_HREFS = new Set([
  "/home",
  "/end-note",
  "/learning",
]);

export function MobileBottomNav() {
  const pathname = usePathname();
  const { openQuickCapture } = useQuickCapture();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const optionItems = useMemo(() => {
    const allItems = [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS];
    return allItems.filter((item) => !PINNED_BOTTOM_HREFS.has(item.href));
  }, []);

  const isOptionRouteActive = useMemo(
    () =>
      optionItems.some(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
      ),
    [optionItems, pathname]
  );

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const linkClass = (href: string) => {
    const isActive = pathname === href || pathname.startsWith(`${href}/`);
    return cn(
      "flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors active:scale-95",
      isActive
        ? "text-primary"
        : "text-muted-foreground hover:text-foreground"
    );
  };

  return (
    <div ref={menuContainerRef} className="md:hidden">
      {/* Backdrop when Option menu is open */}
      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] animate-in fade-in-0 duration-150"
        />
      )}

      {/* Bottom-to-top right-side Option menu */}
      {menuOpen && (
        <div
          role="menu"
          aria-label="More workspace options"
          className="fixed right-3 bottom-20 z-50 w-56 max-h-[calc(100vh-6.5rem)] overflow-y-auto rounded-2xl border border-border bg-popover/95 p-2 shadow-xl backdrop-blur-md animate-in fade-in-0 slide-in-from-bottom-3 duration-150 origin-bottom-right"
        >
          <div className="flex flex-col-reverse gap-1">
            {optionItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={isActive ? false : item.prefetch}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors active:scale-[0.98]",
                    isActive
                      ? "bg-primary/12 text-primary"
                      : "text-popover-foreground hover:bg-muted"
                  )}
                >
                  <NavIcon
                    name={item.icon}
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md supports-[backdrop-filter]:bg-surface/85"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1 items-center">
          <Link
            href="/home"
            className={linkClass("/home")}
            onClick={() => setMenuOpen(false)}
          >
            <NavIcon name="home" className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/end-note"
            className={linkClass("/end-note")}
            onClick={() => setMenuOpen(false)}
          >
            <NavIcon name="notebook-pen" className="h-5 w-5" />
            <span>END Note</span>
          </Link>

          <div className="flex items-center justify-center">
            <button
              type="button"
              aria-label="Quick Capture"
              onClick={() => {
                setMenuOpen(false);
                openQuickCapture();
              }}
              className="flex h-11 w-11 -mt-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-4 ring-background transition-transform active:scale-95"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <Link
            href="/learning"
            className={linkClass("/learning")}
            onClick={() => setMenuOpen(false)}
          >
            <NavIcon name="graduation-cap" className="h-5 w-5" />
            <span>Learn</span>
          </Link>

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors active:scale-95",
              menuOpen || isOptionRouteActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <MoreVertical className="h-5 w-5" />
            )}
            <span>Option</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
