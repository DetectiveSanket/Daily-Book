"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  Calendar,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  formatRecurrenceSummary,
  getNextOccurrenceDate,
} from "@/lib/utils/recurrence";
import type { ActivityPriority, RecurrenceRuleRecord } from "@/types/end-note";

const PRIORITY_STYLE: Record<ActivityPriority, string> = {
  high: "border-warning/40 bg-warning/10 text-warning",
  medium: "border-primary/30 bg-primary/10 text-primary",
  low: "border-border bg-muted text-muted-foreground",
};

function formatShortDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "MMM d, yyyy");
  } catch {
    return dateStr;
  }
}

export function RecurringTasksTab({
  rules,
  todayDate,
  isMutating,
  onNewRuleClick,
  onEditRuleClick,
  onToggleRule,
  onDeleteRule,
}: {
  rules: RecurrenceRuleRecord[];
  todayDate: string;
  isMutating: boolean;
  onNewRuleClick: () => void;
  onEditRuleClick: (rule: RecurrenceRuleRecord) => void;
  onToggleRule: (rule: RecurrenceRuleRecord) => void;
  onDeleteRule: (ruleId: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paused">(
    "all"
  );

  const counts = useMemo(() => {
    let active = 0;
    let paused = 0;
    for (const r of rules) {
      if (r.isActive) active += 1;
      else paused += 1;
    }
    return { total: rules.length, active, paused };
  }, [rules]);

  const filteredRules = useMemo(() => {
    if (statusFilter === "active") return rules.filter((r) => r.isActive);
    if (statusFilter === "paused") return rules.filter((r) => !r.isActive);
    return rules;
  }, [rules, statusFilter]);

  return (
    <div className="space-y-4">
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Repeat className="h-4 w-4 text-primary" />
                Recurring Tasks ({counts.total})
              </CardTitle>
              <CardDescription className="text-xs">
                Manage repeating daily, weekly, monthly, and yearly task rules.
                Active rules automatically generate occurrences in END Notes.
              </CardDescription>
            </div>

            <Button
              type="button"
              size="sm"
              disabled={isMutating}
              onClick={onNewRuleClick}
              className="gap-1.5 self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              New Recurring Task
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-0">
          <div className="flex flex-wrap gap-1.5">
            {(["all", "active", "paused"] as const).map((key) => (
              <Button
                key={key}
                type="button"
                size="xs"
                variant={statusFilter === key ? "default" : "outline"}
                onClick={() => setStatusFilter(key)}
                className="capitalize"
              >
                {key}{" "}
                {key === "all"
                  ? `(${counts.total})`
                  : key === "active"
                    ? `(${counts.active})`
                    : `(${counts.paused})`}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {filteredRules.length === 0 ? (
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="flex flex-col items-center justify-center gap-2 p-8 text-center">
            <Repeat className="h-7 w-7 text-muted-foreground/60" />
            <p className="text-sm font-medium">
              {rules.length === 0
                ? "No recurring tasks yet"
                : "No recurring tasks match this filter"}
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              {rules.length === 0
                ? "Create a recurring rule for habits, routines, or weekly reviews to automatically populate Today's Plan."
                : "Switch between All, Active, and Paused to view your other rules."}
            </p>
            {rules.length === 0 && (
              <Button
                type="button"
                size="sm"
                onClick={onNewRuleClick}
                disabled={isMutating}
                className="mt-2 gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Create Recurring Task
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filteredRules.map((rule) => {
            const summary = formatRecurrenceSummary(rule);
            const nextDate = rule.isActive
              ? getNextOccurrenceDate(rule, todayDate)
              : null;

            return (
              <Card
                key={rule.id}
                className={cn(
                  "border-border/80 shadow-2xs transition-colors",
                  !rule.isActive && "bg-muted/30 opacity-85"
                )}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground break-words">
                        {rule.title}
                      </p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "h-5 px-1.5 text-[10px] capitalize",
                          PRIORITY_STYLE[rule.priority]
                        )}
                      >
                        {rule.priority}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          "h-5 px-1.5 text-[10px]",
                          rule.isActive
                            ? "border-success/40 bg-success/10 text-success"
                            : "border-border bg-muted text-muted-foreground"
                        )}
                      >
                        {rule.isActive ? "Active" : "Paused"}
                      </Badge>
                    </div>

                    {rule.description && (
                      <p className="text-xs text-muted-foreground break-words">
                        {rule.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-primary">
                        <Repeat className="h-3.5 w-3.5" />
                        {summary}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Starts {formatShortDate(rule.startDate)}
                        {rule.endDate
                          ? ` · Ends ${formatShortDate(rule.endDate)}`
                          : ""}
                      </span>
                      {nextDate && (
                        <span>Next: {formatShortDate(nextDate)}</span>
                      )}
                      {rule.lastGeneratedDate && (
                        <span>
                          Last generated: {formatShortDate(rule.lastGeneratedDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => onToggleRule(rule)}
                      className="gap-1"
                    >
                      {rule.isActive ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Resume
                        </>
                      )}
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isMutating}
                      onClick={() => onEditRuleClick(rule)}
                      className="gap-1"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>

                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      disabled={isMutating}
                      onClick={() => onDeleteRule(rule.id)}
                      title="Delete recurring rule"
                      aria-label={`Delete ${rule.title}`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
