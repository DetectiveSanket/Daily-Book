"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BatteryLow,
  BookOpen,
  CalendarArrowUp,
  CheckCircle2,
  FileText,
  Flame,
  Focus,
  ImagePlus,
  Lightbulb,
  Meh,
  Moon,
  Paperclip,
  Plus,
  RefreshCw,
  Smile,
  Sparkles,
  Target,
  Trash2,
  Wind,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DAY_RATING_OPTIONS,
  getDayRatingOption,
} from "@/lib/constants/day-rating";
import { DAILY_SLOGANS } from "@/lib/constants/slogans";
import { cn } from "@/lib/utils";
import { addDaysToIsoDate } from "@/lib/utils/date";
import { isActiveDailyTaskStatus } from "@/lib/utils/tasks-hub";
import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  CustomNoteSection,
  DailyActivityRecord,
  DailyNoteMood,
  EndNoteAttachment,
} from "@/types/end-note";
import { ActivityItemRow } from "./activity-item-row";

export interface NoteDraftState {
  title: string;
  slogan: string;
  overallSummary: string;
  accomplishmentsNote: string;
  pendingNote: string;
  wentWellNote: string;
  challengesNote: string;
  learningNote: string;
  unplannedNote: string;
  tomorrowNote: string;
  mood: DailyNoteMood | null;
  dayRating: number | null;
  customSections: CustomNoteSection[];
}

const MOOD_OPTIONS: Array<{
  value: DailyNoteMood;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "energized", label: "Energized", icon: Zap },
  { value: "focused", label: "Focused", icon: Focus },
  { value: "calm", label: "Calm", icon: Wind },
  { value: "neutral", label: "Neutral", icon: Meh },
  { value: "tired", label: "Tired", icon: Moon },
  { value: "stressed", label: "Stressed", icon: Flame },
  { value: "low", label: "Low", icon: BatteryLow },
];

const TEXTAREA_CLASS =
  "min-h-[96px] w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 resize-y";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function EndOfDayTab({
  selectedDate,
  draft,
  activities,
  attachments,
  isMutating,
  isUploading,
  onDraftChange,
  onCreateActivity,
  onStatusChange,
  onUpdateActivity,
  onDeleteActivity,
  onPostponeClick,
  onQuickPostponeTomorrow,
  onHistoryClick,
  onUploadAttachment,
  onDeleteAttachment,
}: {
  selectedDate: string;
  draft: NoteDraftState;
  activities: DailyActivityRecord[];
  attachments: EndNoteAttachment[];
  isMutating: boolean;
  isUploading: boolean;
  onDraftChange: (patch: Partial<NoteDraftState>) => void;
  onCreateActivity: (input: {
    title: string;
    notes?: string;
    activityKind: ActivityKind;
    priority: ActivityPriority;
    isFocus: boolean;
  }) => Promise<void>;
  onStatusChange: (activityId: string, status: ActivityStatus) => void;
  onUpdateActivity: (
    activityId: string,
    patch: {
      title?: string;
      notes?: string;
      priority?: ActivityPriority;
      isFocus?: boolean;
    }
  ) => void;
  onDeleteActivity: (activityId: string) => void;
  onPostponeClick: (activity: DailyActivityRecord) => void;
  onQuickPostponeTomorrow: (
    activity: DailyActivityRecord,
    pinAsFocus?: boolean
  ) => void;
  onHistoryClick?: (activity: DailyActivityRecord) => void;
  onUploadAttachment: (file: File) => Promise<void>;
  onDeleteAttachment: (attachmentId: string) => Promise<void>;
}) {
  const [unplannedTitle, setUnplannedTitle] = useState("");
  const [unplannedPriority, setUnplannedPriority] =
    useState<ActivityPriority>("medium");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const completedActivities = useMemo(
    () => activities.filter((a) => a.status === "completed"),
    [activities]
  );

  const pendingActivities = useMemo(
    () => activities.filter((a) => isActiveDailyTaskStatus(a.status)),
    [activities]
  );

  const postponedActivities = useMemo(
    () => activities.filter((a) => a.status === "postponed"),
    [activities]
  );

  const unplannedActivities = useMemo(
    () => activities.filter((a) => a.activityKind === "unplanned"),
    [activities]
  );

  const activeUnplannedActivities = useMemo(
    () => unplannedActivities.filter((a) => isActiveDailyTaskStatus(a.status)),
    [unplannedActivities]
  );

  function cycleSlogan() {
    const currentIdx = DAILY_SLOGANS.indexOf(
      draft.slogan as (typeof DAILY_SLOGANS)[number]
    );
    const nextIdx = (currentIdx + 1) % DAILY_SLOGANS.length;
    onDraftChange({ slogan: DAILY_SLOGANS[nextIdx] });
  }

  async function handleAddUnplanned(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = unplannedTitle.trim();
    if (!trimmed) return;
    await onCreateActivity({
      title: trimmed,
      activityKind: "unplanned",
      priority: unplannedPriority,
      isFocus: false,
    });
    setUnplannedTitle("");
  }

  function handleAddCustomSection() {
    const next: CustomNoteSection = {
      id: `sec-${Date.now()}`,
      title: "",
      content: "",
    };
    onDraftChange({
      customSections: [...draft.customSections, next],
    });
  }

  function handleUpdateCustomSection(
    id: string,
    patch: Partial<CustomNoteSection>
  ) {
    onDraftChange({
      customSections: draft.customSections.map((sec) =>
        sec.id === id ? { ...sec, ...patch } : sec
      ),
    });
  }

  function handleRemoveCustomSection(id: string) {
    onDraftChange({
      customSections: draft.customSections.filter((sec) => sec.id !== id),
    });
  }

  const carriedForwardActivities = useMemo(
    () => activities.filter((a) => a.status === "postponed"),
    [activities]
  );

  const nextDayDate = useMemo(
    () => addDaysToIsoDate(selectedDate, 1),
    [selectedDate]
  );

  return (
    <div className="space-y-6">
      {/* 1. Title, Slogan, Mood & Day Rating */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" />
            Daily Identity &amp; Check-In
          </CardTitle>
          <CardDescription>
            Give today a memorable headline, capture your mood, and rate how the
            day felt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="note-title">Title for the day</Label>
              <Input
                id="note-title"
                value={draft.title}
                onChange={(e) => onDraftChange({ title: e.target.value })}
                placeholder="e.g., Deep focus sprint & evening reset"
                maxLength={180}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="note-slogan">Daily slogan</Label>
                <button
                  type="button"
                  onClick={cycleSlogan}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <RefreshCw className="h-3 w-3" />
                  Inspire me
                </button>
              </div>
              <Input
                id="note-slogan"
                value={draft.slogan}
                onChange={(e) => onDraftChange({ slogan: e.target.value })}
                placeholder="A short motivational line..."
                maxLength={240}
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Smile className="h-3.5 w-3.5 text-primary" />
                Mood
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {MOOD_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = draft.mood === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        onDraftChange({
                          mood: active ? null : option.value,
                        })
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-primary/12 text-primary"
                          : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Day rating</Label>
              <div className="flex flex-wrap items-center gap-1.5">
                {DAY_RATING_OPTIONS.map((option) => {
                  const selected = draft.dayRating === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-label={`Rate day ${option.value} out of 5: ${option.label}`}
                      title={`${option.label} (${option.value}/5)`}
                      onClick={() =>
                        onDraftChange({
                          dayRating: selected ? null : option.value,
                        })
                      }
                      className={cn(
                        "flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "border-primary bg-primary/12 text-foreground shadow-2xs scale-105"
                          : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:scale-105"
                      )}
                    >
                      <span className="text-base leading-none">
                        {option.emoji}
                      </span>
                      <span className="text-xs font-medium">
                        {option.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const activeRating = getDayRatingOption(draft.dayRating);
                return activeRating ? (
                  <p className="text-xs text-muted-foreground">
                    Selected: {activeRating.emoji} {activeRating.label} (
                    {activeRating.value}/5)
                  </p>
                ) : null;
              })()}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Activity Reality Check: Completed, Pending (Move to Tomorrow), Postponed, Unplanned */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-success" />
                What Actually Happened
              </CardTitle>
              <CardDescription>
                Review completed work, move pending items forward, and log
                unplanned activities separately from your original plan.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge
                variant="outline"
                className="border-success/40 bg-success/10 text-success"
              >
                {completedActivities.length} Completed
              </Badge>
              <Badge variant="outline">
                {pendingActivities.length} Pending
              </Badge>
              <Badge
                variant="outline"
                className="border-warning/40 bg-warning/10 text-warning"
              >
                {postponedActivities.length} Postponed
              </Badge>
              <Badge variant="secondary">
                {unplannedActivities.length} Unplanned
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Pending items needing EOD triage */}
          {pendingActivities.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-warning/30 bg-warning/5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-warning">
                  Pending Activities ({pendingActivities.length})
                </p>
                <span className="text-[11px] text-muted-foreground">
                  Move stalled tasks to Learning, Milestone, On Hold, or a later
                  date to stop daily carry-forward
                </span>
              </div>
              <div className="space-y-2">
                {pendingActivities.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-card px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onStatusChange(item.id, "completed")}
                        className="h-5 w-5 sm:h-4 sm:w-4 shrink-0 rounded-full border border-muted-foreground/60 hover:border-success hover:bg-success/15"
                        title="Mark completed"
                      />
                      <span className="text-sm font-medium break-words sm:truncate">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pl-7 sm:pl-0">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isMutating}
                        onClick={() => onQuickPostponeTomorrow(item, false)}
                        className="gap-1"
                      >
                        <CalendarArrowUp className="h-3 w-3" />
                        Tomorrow
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isMutating}
                        onClick={() => onQuickPostponeTomorrow(item, true)}
                        className="gap-1 border-primary/35 text-primary hover:bg-primary/10"
                        title="Move to tomorrow and pin in your Top 3 Focus Priorities"
                      >
                        <Target className="h-3 w-3" />
                        Tomorrow&apos;s Focus
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={isMutating}
                        onClick={() => onPostponeClick(item)}
                        className="text-primary hover:bg-primary/10 hover:text-primary"
                      >
                        Move / Route...
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Unplanned Activities */}
          <div className="space-y-3">
            <div>
              <Label className="text-sm font-semibold">
                Unplanned Activities
              </Label>
              <p className="text-xs text-muted-foreground">
                Record things you actually did today that were not in your
                morning plan.
              </p>
            </div>

            <form
              onSubmit={handleAddUnplanned}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Input
                value={unplannedTitle}
                onChange={(e) => setUnplannedTitle(e.target.value)}
                placeholder="Log an unplanned activity..."
                className="flex-1"
                disabled={isMutating}
              />
              <div className="flex gap-2">
                <select
                  aria-label="Unplanned activity priority"
                  value={unplannedPriority}
                  onChange={(e) =>
                    setUnplannedPriority(e.target.value as ActivityPriority)
                  }
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isMutating || !unplannedTitle.trim()}
                  className="h-9 gap-1 shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Log
                </Button>
              </div>
            </form>

            {activeUnplannedActivities.length > 0 && (
              <div className="space-y-2">
                {activeUnplannedActivities.map((item) => (
                  <ActivityItemRow
                    key={item.id}
                    activity={item}
                    pendingLabel="Pending"
                    onStatusChange={onStatusChange}
                    onUpdate={onUpdateActivity}
                    onDelete={onDeleteActivity}
                    onPostponeClick={onPostponeClick}
                    onHistoryClick={onHistoryClick}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Compact Note Summary of Completed & Postponed Tasks (stored in Tasks Hub) */}
          {(completedActivities.length > 0 || postponedActivities.length > 0) && (
            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              {completedActivities.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completed on this day ({completedActivities.length})
                    </span>
                    <Link
                      href="/tasks?tab=completed"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Open in Completed Tasks
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {completedActivities.map((item) => (
                      <Badge
                        key={item.id}
                        variant="outline"
                        className="border-success/35 bg-success/10 py-0.5 text-xs font-normal text-foreground"
                      >
                        <CheckCircle2 className="mr-1 h-3 w-3 text-success" />
                        <span className="max-w-[260px] truncate">
                          {item.title}
                        </span>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {postponedActivities.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    {postponedActivities.length} postponed from this day
                  </span>
                  <Link
                    href="/tasks?tab=postponed"
                    className="inline-flex items-center gap-1 font-medium text-warning hover:underline"
                  >
                    View Postponed Tasks
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Journal Reflection Sections */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Reflection &amp; Learning
          </CardTitle>
          <CardDescription>
            Write freely about how the day went, what you learned, and what
            deserves attention next.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="note-summary">Day summary</Label>
            <textarea
              id="note-summary"
              value={draft.overallSummary}
              onChange={(e) =>
                onDraftChange({ overallSummary: e.target.value })
              }
              placeholder="How did your day go overall?"
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="note-learning"
              className="flex items-center gap-1.5"
            >
              <Lightbulb className="h-3.5 w-3.5 text-warning" />
              Learning &amp; discoveries
            </Label>
            <textarea
              id="note-learning"
              value={draft.learningNote}
              onChange={(e) => onDraftChange({ learningNote: e.target.value })}
              placeholder="What did you learn, realize, or understand today?"
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="note-went-well">What went well</Label>
              <textarea
                id="note-went-well"
                value={draft.wentWellNote}
                onChange={(e) =>
                  onDraftChange({ wentWellNote: e.target.value })
                }
                placeholder="Wins, smooth moments, or habits that worked..."
                className={TEXTAREA_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-challenges">
                Challenges &amp; pending notes
              </Label>
              <textarea
                id="note-challenges"
                value={draft.challengesNote}
                onChange={(e) =>
                  onDraftChange({ challengesNote: e.target.value })
                }
                placeholder="Blockers, distractions, or unfinished context..."
                className={TEXTAREA_CLASS}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note-tomorrow">Note for tomorrow</Label>
            <textarea
              id="note-tomorrow"
              value={draft.tomorrowNote}
              onChange={(e) => onDraftChange({ tomorrowNote: e.target.value })}
              placeholder="Top priority or reminder for tomorrow morning..."
              className="min-h-[76px] w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 resize-y"
            />
          </div>
        </CardContent>
      </Card>

      {/* 4. Custom Sections */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Custom Sections</CardTitle>
            <CardDescription>
              Add your own prompts or structured notes when needed (e.g.,
              Gratitude, Health, Reading).
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddCustomSection}
            className="gap-1 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add section
          </Button>
        </CardHeader>
        <CardContent>
          {draft.customSections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
              No custom sections added for this day. Click &ldquo;Add
              section&rdquo; to create one.
            </div>
          ) : (
            <div className="space-y-4">
              {draft.customSections.map((sec) => (
                <div
                  key={sec.id}
                  className="space-y-2.5 rounded-xl border border-border bg-muted/25 p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      value={sec.title}
                      onChange={(e) =>
                        handleUpdateCustomSection(sec.id, {
                          title: e.target.value,
                        })
                      }
                      placeholder="Section title (e.g., Gratitude, Health Log)"
                      className="flex-1 bg-background font-medium"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemoveCustomSection(sec.id)}
                      title="Remove section"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <textarea
                    value={sec.content}
                    onChange={(e) =>
                      handleUpdateCustomSection(sec.id, {
                        content: e.target.value,
                      })
                    }
                    placeholder="Write your notes for this section..."
                    className={TEXTAREA_CLASS}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. Attachments */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Paperclip className="h-4 w-4 text-primary" />
              Attachments
            </CardTitle>
            <CardDescription>
              Private images (JPEG, PNG, WebP, GIF) and PDF documents stored in
              your private bucket.
            </CardDescription>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  await onUploadAttachment(file);
                  e.target.value = "";
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="gap-1.5 shrink-0"
            >
              <ImagePlus className="h-4 w-4" />
              {isUploading ? "Uploading..." : "Add file"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {attachments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
              No attachments yet. Add photos, whiteboard snapshots, or PDFs
              relevant to today.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {attachments.map((att) => {
                const isImage = att.mimeType.startsWith("image/");
                return (
                  <div
                    key={att.id}
                    className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card"
                  >
                    {isImage && att.signedUrl ? (
                      <a
                        href={att.signedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block h-36 w-full overflow-hidden bg-muted"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={att.signedUrl}
                          alt={att.fileName}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                      </a>
                    ) : (
                      <a
                        href={att.signedUrl ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-36 w-full flex-col items-center justify-center gap-2 bg-muted/50 p-4 text-center hover:bg-muted"
                      >
                        <FileText className="h-8 w-8 text-primary" />
                        <span className="text-xs font-medium text-primary">
                          Open PDF
                        </span>
                      </a>
                    )}
                    <div className="flex items-center justify-between gap-2 p-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">
                          {att.fileName}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatFileSize(att.sizeBytes)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onDeleteAttachment(att.id)}
                        title="Delete attachment"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 6. Tomorrow's Focus & Carry Forward */}
      <Card className="border-primary/25 bg-primary/[0.02] shadow-2xs">
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-primary" />
              Prepare Tomorrow&apos;s Focus
            </CardTitle>
            <CardDescription>
              Pin your highest-priority pending tasks into Tomorrow&apos;s Top 3
              Priorities (
              <span className="font-medium text-foreground">{nextDayDate}</span>
              ), or move stalled / multi-day tasks to Learning, a Milestone,
              Inbox, On Hold, or 5–10 days out.
            </CardDescription>
          </div>
          <Link
            href={`/tomorrows-focus?date=${nextDayDate}`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "gap-1.5 shrink-0",
            })}
          >
            Open Tomorrow&apos;s Focus
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="space-y-4">
          {pendingActivities.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Tasks ({pendingActivities.length})
              </p>
              <div className="space-y-2">
                {pendingActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground capitalize">
                        Priority: {act.priority}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => onQuickPostponeTomorrow(act, true)}
                        className="h-7 gap-1.5 border-primary/35 text-xs text-primary hover:bg-primary/10"
                      >
                        <Target className="h-3.5 w-3.5 text-primary" />
                        Pin to Tomorrow&apos;s Focus
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => onPostponeClick(act)}
                        className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <CalendarArrowUp className="h-3.5 w-3.5" />
                        Move / Route...
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No pending tasks left to carry forward from this day.
            </p>
          )}

          {carriedForwardActivities.length > 0 && (
            <div className="space-y-2 border-t border-border/70 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Carried Forward ({carriedForwardActivities.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {carriedForwardActivities.map((act) => (
                  <Badge
                    key={act.id}
                    variant="secondary"
                    className="gap-1.5 py-1 text-xs font-normal"
                  >
                    <CalendarArrowUp className="h-3 w-3 text-primary" />
                    <span className="max-w-[240px] truncate">{act.title}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
