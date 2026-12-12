"use client";

import { format, parseISO } from "date-fns";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Lightbulb,
  Loader2,
  Paperclip,
  Repeat,
  Sparkles,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { getDayRatingOption } from "@/lib/constants/day-rating";
import { cn } from "@/lib/utils";
import type {
  DailyActivityRecord,
  DailyNoteRecord,
  EndNoteAttachment,
} from "@/types/end-note";

export interface EndNoteDetailData {
  note: DailyNoteRecord;
  activities: DailyActivityRecord[];
  attachments: EndNoteAttachment[];
}

function DetailTextBlock({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="space-y-1 rounded-xl border border-border/70 bg-muted/25 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
        {value.trim() ? (
          value
        ) : (
          <span className="italic text-muted-foreground">Not recorded</span>
        )}
      </p>
    </div>
  );
}

function ActivityReadOnlyGroup({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: DailyActivityRecord[];
  emptyText: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title} ({items.length})
      </p>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">{emptyText}</p>
      ) : (
        <div className="space-y-1.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border/70 bg-card px-3 py-2 text-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {item.isFocus && (
                    <Star className="h-3.5 w-3.5 shrink-0 fill-warning text-warning" />
                  )}
                  <span
                    className={cn(
                      "font-medium break-words",
                      (item.status === "completed" ||
                        item.status === "cancelled") &&
                        "line-through text-muted-foreground"
                    )}
                  >
                    {item.title}
                  </span>
                </div>
                {item.notes && (
                  <p className="mt-0.5 text-xs text-muted-foreground break-words">
                    {item.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1 shrink-0">
                <Badge variant="outline" className="text-[10px] capitalize">
                  {item.priority}
                </Badge>
                <Badge variant="secondary" className="text-[10px] capitalize">
                  {item.status === "postponed"
                    ? "Carried forward"
                    : item.status === "blocked"
                      ? "Pending Response"
                      : item.status.replace("_", " ")}
                </Badge>
                {item.status === "completed" && item.completedAt && (
                  <Badge
                    variant="outline"
                    className="border-success/35 bg-success/10 text-[10px] text-success"
                  >
                    Done {format(parseISO(item.completedAt), "MMM d, h:mm a")}
                  </Badge>
                )}
                {item.recurrenceRuleId && (
                  <Badge
                    variant="outline"
                    className="gap-1 border-primary/35 bg-primary/10 text-[10px] text-primary"
                  >
                    <Repeat className="h-2.5 w-2.5" />
                    Recurring
                  </Badge>
                )}
                {((item.originalScheduledDate &&
                  item.originalScheduledDate !== item.scheduledDate) ||
                  item.carriedFromActivityId) && (
                  <Badge
                    variant="outline"
                    className="gap-1 border-primary/35 bg-primary/10 text-[10px] text-primary"
                  >
                    <History className="h-2.5 w-2.5" />
                    {item.originalScheduledDate &&
                    item.originalScheduledDate !== item.scheduledDate
                      ? `Carried forward from ${format(
                          parseISO(item.originalScheduledDate),
                          "MMM d"
                        )}`
                      : "Carried forward"}
                  </Badge>
                )}
                {item.postponementCount > 0 && (
                  <Badge
                    variant="outline"
                    className="border-warning/40 text-[10px] text-warning"
                  >
                    Postponed {item.postponementCount}&times;
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EndNoteDetailDialog({
  open,
  loading,
  error,
  detail,
  emptyDate,
  onOpenChange,
}: {
  open: boolean;
  loading: boolean;
  error: string | null;
  detail: EndNoteDetailData | null;
  emptyDate?: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const note = detail?.note;
  const activities = detail?.activities ?? [];
  const attachments = detail?.attachments ?? [];

  const planned = activities.filter((a) => a.activityKind === "planned");
  const completed = activities.filter((a) => a.status === "completed");
  const unplanned = activities.filter((a) => a.activityKind === "unplanned");
  const pending = activities.filter(
    (a) => a.status === "pending" || a.status === "in_progress"
  );
  const postponed = activities.filter((a) => a.status === "postponed");

  const headerDateLabel = note
    ? format(parseISO(note.localDate), "EEEE, MMMM d, yyyy")
    : emptyDate
      ? format(parseISO(emptyDate), "EEEE, MMMM d, yyyy")
      : "END Note Details";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            <span>{headerDateLabel}</span>
            {note && (
              <Badge
                variant={
                  note.lifecycleStatus === "reviewed" ? "default" : "secondary"
                }
                className="capitalize"
              >
                {note.lifecycleStatus.replace("_", " ")}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {note
              ? `${note.timezone} · Read-only snapshot of all recorded parameters`
              : emptyDate
                ? "Past date preview"
                : "Loading daily note details..."}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Loading END Note details...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {!loading && !error && !note && emptyDate && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Calendar className="h-5 w-5" />
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-semibold text-foreground">
                No END Note recorded for this day
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Nothing was planned, logged, or reflected on{" "}
                {format(parseISO(emptyDate), "MMMM d, yyyy")}. Past days without
                entries remain empty in your history.
              </p>
            </div>
          </div>
        )}

        {!loading && !error && note && (
          <div className="space-y-5">
            {/* Identity & Check-In Parameters */}
            <div className="grid gap-3 rounded-xl border border-border bg-muted/20 p-3.5 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Title
                </p>
                <p className="mt-0.5 text-sm font-semibold">
                  {note.title || "Untitled day"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Daily Slogan
                </p>
                <p className="mt-0.5 text-sm italic text-muted-foreground">
                  {note.slogan ? `“${note.slogan}”` : "None"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Mood
                </p>
                <p className="mt-0.5 text-sm capitalize">
                  {note.mood ?? "Not recorded"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Day Rating
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  {(() => {
                    const ratingOpt = getDayRatingOption(note.dayRating);
                    return ratingOpt ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                        <span className="text-base leading-none">
                          {ratingOpt.emoji}
                        </span>
                        <span>{ratingOpt.label}</span>
                        <span className="text-xs text-muted-foreground">
                          ({ratingOpt.value}/5)
                        </span>
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        Not rated
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Activity Counts Strip */}
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="gap-1">
                <Calendar className="h-3 w-3" />
                {planned.length} Planned
              </Badge>
              <Badge
                variant="outline"
                className="gap-1 border-success/40 bg-success/10 text-success"
              >
                <CheckCircle2 className="h-3 w-3" />
                {completed.length} Completed
              </Badge>
              <Badge variant="secondary">{unplanned.length} Unplanned</Badge>
              <Badge variant="outline" className="gap-1">
                <Clock className="h-3 w-3" />
                {pending.length} Pending
              </Badge>
              {postponed.length > 0 && (
                <Badge
                  variant="outline"
                  className="border-warning/40 bg-warning/10 text-warning"
                >
                  {postponed.length} Carried Forward
                </Badge>
              )}
            </div>

            <Separator />

            {/* All Activity Lists */}
            <div className="space-y-4">
              <ActivityReadOnlyGroup
                title="Planned Activities"
                items={planned}
                emptyText="No planned activities recorded."
              />
              <ActivityReadOnlyGroup
                title="Unplanned Activities"
                items={unplanned}
                emptyText="No unplanned activities recorded."
              />
            </div>

            <Separator />

            {/* All Reflection Parameters */}
            <div className="space-y-3">
              <DetailTextBlock
                label="Day Summary"
                value={note.overallSummary}
                icon={<Sparkles className="h-3.5 w-3.5 text-primary" />}
              />
              <DetailTextBlock
                label="Learning & Discoveries"
                value={note.learningNote}
                icon={<Lightbulb className="h-3.5 w-3.5 text-warning" />}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <DetailTextBlock
                  label="What Went Well"
                  value={note.wentWellNote}
                />
                <DetailTextBlock
                  label="Challenges & Pending Notes"
                  value={note.challengesNote}
                />
              </div>
              <DetailTextBlock
                label="Note for Tomorrow"
                value={note.tomorrowNote}
              />
            </div>

            {/* Custom Sections */}
            {note.customSections.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Custom Sections ({note.customSections.length})
                </p>
                {note.customSections.map((sec) => (
                  <DetailTextBlock
                    key={sec.id}
                    label={sec.title || "Custom Section"}
                    value={sec.content}
                  />
                ))}
              </div>
            )}

            {/* Attachments */}
            {attachments.length > 0 && (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Paperclip className="h-3.5 w-3.5" />
                  Attachments ({attachments.length})
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {attachments.map((att) => {
                    const isImage = att.mimeType.startsWith("image/");
                    return (
                      <a
                        key={att.id}
                        href={att.signedUrl ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 overflow-hidden rounded-xl border border-border bg-card p-2.5 hover:border-primary/40"
                      >
                        {isImage && att.signedUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={att.signedUrl}
                            alt={att.fileName}
                            className="h-12 w-12 shrink-0 rounded-lg object-cover bg-muted"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted">
                            <FileText className="h-5 w-5 text-primary" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">
                            {att.fileName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {att.mimeType}
                          </p>
                        </div>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
