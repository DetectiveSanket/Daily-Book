"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  ExternalLink,
  Minus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { AnalyticsKpiDelta } from "@/types/analytics";

export function AnalyticsKpiCard({
  title,
  value,
  subtitle,
  icon,
  delta,
  deltaSuffix = "vs prev period",
  accentClassName = "text-primary bg-primary/10",
  onInspect,
  inspectLabel = "Inspect",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  delta?: AnalyticsKpiDelta;
  deltaSuffix?: string;
  accentClassName?: string;
  onInspect?: () => void;
  inspectLabel?: string;
}) {
  const deltaValue = delta?.delta ?? 0;
  const isPositive = deltaValue > 0;
  const isNegative = deltaValue < 0;

  return (
    <Card className="border-border/70 bg-card shadow-xs transition-colors hover:border-border">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground truncate">
              {title}
            </p>
            <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {value}
            </p>
          </div>
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              accentClassName
            )}
          >
            {icon}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            {delta ? (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium",
                  isPositive &&
                    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                  isNegative &&
                    "bg-rose-500/10 text-rose-600 dark:text-rose-400",
                  !isPositive &&
                    !isNegative &&
                    "bg-muted text-muted-foreground"
                )}
              >
                {isPositive ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : isNegative ? (
                  <ArrowDownRight className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {isPositive ? `+${deltaValue}` : deltaValue}
                {delta.deltaPercent !== null ? ` (${delta.deltaPercent > 0 ? "+" : ""}${delta.deltaPercent}%)` : ""}
              </span>
            ) : null}
            {subtitle ? (
              <span className="text-muted-foreground truncate">
                {delta ? deltaSuffix : subtitle}
              </span>
            ) : null}
          </div>

          {onInspect ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onInspect}
              className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {inspectLabel}
            </Button>
          ) : null}
        </div>
        {delta && subtitle ? (
          <p className="mt-1 text-[11px] text-muted-foreground truncate">
            {subtitle}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function AnalyticsSectionHeader({
  icon,
  title,
  description,
  badge,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              {title}
            </h2>
            {badge ? (
              <Badge variant="secondary" className="text-[11px]">
                {badge}
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("border-border/70 bg-card shadow-xs", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <div className="min-w-0 space-y-0.5">
          <CardTitle className="text-sm font-semibold text-foreground sm:text-base">
            {title}
          </CardTitle>
          {subtitle ? (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

export function ChartEmptyState({
  title = "No data in this date range",
  description = "Try selecting a wider date range or log new activity to see trends here.",
  actionHref,
  actionLabel,
}: {
  title?: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 text-center">
      <BarChart2 className="mb-2 h-7 w-7 text-muted-foreground/60" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-muted-foreground">
        {description}
      </p>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "mt-3 h-7 text-xs"
          )}
        >
          {actionLabel}
          <ExternalLink className="ml-1.5 h-3 w-3" />
        </Link>
      ) : null}
    </div>
  );
}

export interface InspectModalState {
  title: string;
  description: string;
  sourceHref: string;
  sourceLabel: string;
  rows: Array<{
    id: string;
    primary: string;
    secondary?: string;
    badge?: string;
    meta?: string;
  }>;
}

export function AnalyticsInspectDialog({
  state,
  onClose,
}: {
  state: InspectModalState | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(state)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[82vh] max-w-2xl overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{state?.title ?? "Records"}</DialogTitle>
          <DialogDescription>{state?.description}</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-1 space-y-2 my-2">
          {state && state.rows.length > 0 ? (
            state.rows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.primary}
                  </p>
                  {row.secondary ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {row.secondary}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {row.meta ? (
                    <span className="text-xs text-muted-foreground">
                      {row.meta}
                    </span>
                  ) : null}
                  {row.badge ? (
                    <Badge variant="outline" className="text-[11px] capitalize">
                      {row.badge.replaceAll("_", " ")}
                    </Badge>
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No underlying records match this filter.
            </div>
          )}
        </div>

        {state ? (
          <div className="flex justify-end border-t border-border pt-3">
            <Link
              href={state.sourceHref}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Open {state.sourceLabel}
              <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
