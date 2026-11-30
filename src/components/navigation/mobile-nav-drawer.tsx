"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { AppLogo } from "@/components/shared/app-logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  INSIGHTS_NAV_ITEMS,
  SECONDARY_NAV_ITEMS,
  WORKSPACE_NAV_ITEMS,
} from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

export function MobileNavDrawer() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const renderLink = (item: (typeof WORKSPACE_NAV_ITEMS)[number]) => {
    const isActive =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setOpen(false)}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        )}
      >
        <NavIcon
          name={item.icon}
          className={cn(
            "h-4 w-4 shrink-0",
            isActive ? "text-sidebar-primary" : ""
          )}
        />
        <span>{item.title}</span>
      </Link>
    );
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Open navigation menu"
        onClick={() => setOpen(true)}
        className="md:hidden h-9 w-9 rounded-lg shrink-0"
      >
        <Menu className="h-5 w-5" />
      </Button>

      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          {/* Drawer panel */}
          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-xl animate-in slide-in-from-left duration-200">
            <div className="flex h-16 items-center justify-between gap-2.5 border-b border-sidebar-border px-4">
              <Link
                href="/home"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 font-semibold tracking-tight"
              >
                <AppLogo size={32} />
                <div className="leading-tight">
                  <span className="block text-sm font-semibold">
                    Personal Growth
                  </span>
                  <span className="block text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                    Workspace
                  </span>
                </div>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="h-8 w-8 rounded-lg"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <nav
              aria-label="Mobile drawer navigation"
              className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
            >
              <div className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Workspace
                </p>
                {WORKSPACE_NAV_ITEMS.map(renderLink)}
              </div>

              <div className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Insights
                </p>
                {INSIGHTS_NAV_ITEMS.map(renderLink)}
              </div>

              <div className="space-y-1 pt-2">
                <Separator className="mb-3" />
                {SECONDARY_NAV_ITEMS.map(renderLink)}
              </div>
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}
