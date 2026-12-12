"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { ActivityStatus } from "@/types/end-note";

export interface TaskStatusOption {
  value: ActivityStatus;
  label: string;
  triggerClass: string;
  dotClass: string;
}

const ALL_STATUS_OPTIONS: readonly TaskStatusOption[] = [
  {
    value: "not_started",
    label: "Not Started",
    triggerClass:
      "border-border bg-muted/70 text-muted-foreground hover:border-primary/40 hover:text-foreground",
    dotClass: "bg-slate-400 dark:bg-slate-500",
  },
  {
    value: "pending",
    label: "Pending",
    triggerClass:
      "border-border bg-muted/70 text-foreground hover:border-primary/40",
    dotClass: "bg-amber-500",
  },
  {
    value: "in_progress",
    label: "In Progress",
    triggerClass:
      "border-primary/40 bg-primary/12 text-primary hover:bg-primary/18",
    dotClass: "bg-primary",
  },
  {
    value: "on_hold",
    label: "On Hold",
    triggerClass:
      "border-amber-500/40 bg-amber-500/12 text-amber-600 hover:bg-amber-500/18 dark:text-amber-400",
    dotClass: "bg-amber-500",
  },
  {
    value: "blocked",
    label: "Pending Response",
    triggerClass:
      "border-sky-500/40 bg-sky-500/12 text-sky-600 hover:bg-sky-500/18 dark:text-sky-400",
    dotClass: "bg-sky-500",
  },
  {
    value: "completed",
    label: "Completed",
    triggerClass:
      "border-success/40 bg-success/15 text-success hover:bg-success/22",
    dotClass: "bg-success",
  },
  {
    value: "postponed",
    label: "Postponed",
    triggerClass:
      "border-warning/40 bg-warning/15 text-warning hover:bg-warning/22",
    dotClass: "bg-warning",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    triggerClass:
      "border-border bg-muted text-muted-foreground hover:border-destructive/40",
    dotClass: "bg-rose-500/80",
  },
] as const;

export function TaskStatusDropdown({
  value,
  onChange,
  pendingLabel = "Pending",
  allowedValues,
  ariaLabel,
  size = "default",
}: {
  value: ActivityStatus;
  onChange: (nextStatus: ActivityStatus) => void;
  pendingLabel?: string;
  allowedValues?: readonly ActivityStatus[];
  ariaLabel?: string;
  size?: "sm" | "default";
}) {
  const options = allowedValues
    ? ALL_STATUS_OPTIONS.filter((opt) => allowedValues.includes(opt.value))
    : ALL_STATUS_OPTIONS;

  const activeOption =
    ALL_STATUS_OPTIONS.find((opt) => opt.value === value) ??
    ALL_STATUS_OPTIONS[1];

  const getLabel = (opt: TaskStatusOption) =>
    opt.value === "pending" ? pendingLabel : opt.label;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={ariaLabel}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          size === "sm" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-[11px]",
          activeOption.triggerClass
        )}
      >
        <span
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", activeOption.dotClass)}
        />
        <span>{getLabel(activeOption)}</span>
        <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={5}
        className="w-44 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
      >
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => {
                if (opt.value !== value) {
                  onChange(opt.value);
                }
              }}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-popover-foreground transition-colors focus:bg-accent focus:text-accent-foreground",
                isSelected && "bg-accent/70 text-accent-foreground font-semibold"
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn("h-2 w-2 shrink-0 rounded-full", opt.dotClass)}
                />
                <span>{getLabel(opt)}</span>
              </span>
              {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
