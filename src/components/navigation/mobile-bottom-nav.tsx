"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

export function MobileBottomNav() {
  const pathname = usePathname();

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
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md supports-[backdrop-filter]:bg-surface/85"
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1 items-center">
        <Link href="/home" className={linkClass("/home")}>
          <NavIcon name="home" className="h-5 w-5" />
          <span>Home</span>
        </Link>

        <Link href="/end-note" className={linkClass("/end-note")}>
          <NavIcon name="notebook-pen" className="h-5 w-5" />
          <span>END Note</span>
        </Link>

        <div className="flex items-center justify-center">
          <Link
            href="/inbox"
            aria-label="Quick Capture"
            className="flex h-11 w-11 -mt-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-4 ring-background transition-transform active:scale-95"
          >
            <Plus className="h-5 w-5" />
          </Link>
        </div>

        <Link href="/learning" className={linkClass("/learning")}>
          <NavIcon name="graduation-cap" className="h-5 w-5" />
          <span>Learn</span>
        </Link>

        <Link href="/analytics" className={linkClass("/analytics")}>
          <NavIcon name="bar-chart-3" className="h-5 w-5" />
          <span>Analytics</span>
        </Link>
      </div>
    </nav>
  );
}
