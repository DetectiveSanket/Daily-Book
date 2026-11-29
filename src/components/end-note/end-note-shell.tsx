"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  Archive,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MoonStar,
  Save,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createDailyActivityAction,
  deleteDailyActivityAction,
  deleteDailyNoteAttachmentAction,
  postponeActivityAction,
  saveDailyNoteAction,
  updateDailyActivityAction,
  uploadDailyNoteAttachmentAction,
} from "@/lib/actions/end-note";
import { addDaysToIsoDate } from "@/lib/utils/date";
import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
  DailyNoteLifecycleStatus,
  EndNoteAttachment,
  EndNoteWorkspaceSeed,
} from "@/types/end-note";
import { AllEndNotesTab } from "./all-end-notes-tab";
import { EndOfDayTab, type NoteDraftState } from "./end-of-day-tab";
import { PostponeDialog } from "./postpone-dialog";
import { TodaysPlanTab } from "./todays-plan-tab";

type EndNoteTab = "plan" | "eod" | "all";
type SaveStatus = "saved" | "dirty" | "saving" | "error";

function buildDraftFromSeed(seed: EndNoteWorkspaceSeed): NoteDraftState {
  const n = seed.note;
  return {
    title: n?.title ?? "",
    slogan: n?.slogan ?? "",
    overallSummary: n?.overallSummary ?? "",
    accomplishmentsNote: n?.accomplishmentsNote ?? "",
    pendingNote: n?.pendingNote ?? "",
    wentWellNote: n?.wentWellNote ?? "",
    challengesNote: n?.challengesNote ?? "",
    learningNote: n?.learningNote ?? "",
    unplannedNote: n?.unplannedNote ?? "",
    tomorrowNote: n?.tomorrowNote ?? "",
    mood: n?.mood ?? null,
    dayRating: n?.dayRating ?? null,
    customSections: n?.customSections ?? [],
  };
}

export function EndNoteShell({
  seed,
  initialTab = "plan",
}: {
  seed: EndNoteWorkspaceSeed;
  initialTab?: EndNoteTab;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<EndNoteTab>(initialTab);
  const [draft, setDraft] = useState<NoteDraftState>(() =>
    buildDraftFromSeed(seed)
  );
  const [activities, setActivities] = useState<DailyActivityRecord[]>(
    seed.activities
  );
  const [attachments, setAttachments] = useState<EndNoteAttachment[]>(
    seed.attachments
  );
  const [lifecycleStatus, setLifecycleStatus] =
    useState<DailyNoteLifecycleStatus>(seed.note?.lifecycleStatus ?? "draft");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [isMutating, setIsMutating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [postponeTarget, setPostponeTarget] =
    useState<DailyActivityRecord | null>(null);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDraftRef = useRef<NoteDraftState>(draft);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  const persistDraft = useCallback(
    async (
      nextDraft: NoteDraftState,
      explicitStatus?: DailyNoteLifecycleStatus
    ) => {
      if (!seed.note) return;
      setSaveStatus("saving");
      const statusToSave =
        explicitStatus ??
        (lifecycleStatus === "draft" ? "in_progress" : lifecycleStatus);

      const res = await saveDailyNoteAction({
        noteId: seed.note.id,
        ...nextDraft,
        lifecycleStatus: statusToSave,
      });

      if (res.success && res.data) {
        setSaveStatus("saved");
        setLifecycleStatus(res.data.lifecycleStatus);
      } else {
        setSaveStatus("error");
        toast.error(res.error ?? "Failed to save END Note.");
      }
    },
    [seed.note, lifecycleStatus]
  );

  function handleDraftChange(patch: Partial<NoteDraftState>) {
    const updated = { ...latestDraftRef.current, ...patch };
    latestDraftRef.current = updated;
    setDraft(updated);
    setSaveStatus("dirty");

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = setTimeout(() => {
      void persistDraft(latestDraftRef.current);
    }, 900);
  }

  function navigateToDate(dateStr: string, tab: EndNoteTab = activeTab) {
    router.push(`/end-note?date=${dateStr}&tab=${tab}`);
  }

  function handleTabChange(nextTab: string) {
    const tab = nextTab as EndNoteTab;
    setActiveTab(tab);
    const url = `/end-note?date=${seed.selectedDate}&tab=${tab}`;
    window.history.replaceState(null, "", url);
  }

  async function handleCreateActivity(input: {
    title: string;
    notes?: string;
    activityKind: ActivityKind;
    priority: ActivityPriority;
    isFocus: boolean;
  }) {
    if (!seed.note) return;
    setIsMutating(true);
    const res = await createDailyActivityAction({
      dailyNoteId: seed.note.id,
      scheduledDate: seed.selectedDate,
      title: input.title,
      notes: input.notes,
      activityKind: input.activityKind,
      priority: input.priority,
      status: input.activityKind === "unplanned" ? "completed" : "pending",
      isFocus: input.isFocus,
    });
    setIsMutating(false);

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Unable to add activity.");
      return;
    }

    setActivities((prev) => [...prev, res.data!]);
    toast.success(
      input.activityKind === "planned"
        ? "Planned activity added"
        : "Unplanned activity logged"
    );
  }

  async function handleStatusChange(
    activityId: string,
    status: ActivityStatus
  ) {
    const previous = activities;
    setActivities((prev) =>
      prev.map((a) =>
        a.id === activityId
          ? {
              ...a,
              status,
              completedAt:
                status === "completed" ? new Date().toISOString() : null,
            }
          : a
      )
    );

    const res = await updateDailyActivityAction({ activityId, status });
    if (!res.success) {
      setActivities(previous);
      toast.error(res.error ?? "Unable to update status.");
    }
  }

  async function handleUpdateActivity(
    activityId: string,
    patch: {
      title?: string;
      notes?: string;
      priority?: ActivityPriority;
      isFocus?: boolean;
    }
  ) {
    const previous = activities;
    setActivities((prev) =>
      prev.map((a) => (a.id === activityId ? { ...a, ...patch } : a))
    );

    const res = await updateDailyActivityAction({ activityId, ...patch });
    if (!res.success) {
      setActivities(previous);
      toast.error(res.error ?? "Unable to update activity.");
    } else {
      toast.success("Activity updated");
    }
  }

  async function handleDeleteActivity(activityId: string) {
    const previous = activities;
    setActivities((prev) => prev.filter((a) => a.id !== activityId));

    const res = await deleteDailyActivityAction(activityId);
    if (!res.success) {
      setActivities(previous);
      toast.error(res.error ?? "Unable to delete activity.");
    } else {
      toast.success("Activity removed");
    }
  }

  async function handleConfirmPostpone(
    activityId: string,
    targetDate: string,
    reason: string
  ) {
    setIsMutating(true);
    const res = await postponeActivityAction({
      activityId,
      targetDate,
      reason: reason || undefined,
    });
    setIsMutating(false);

    if (!res.success) {
      toast.error(res.error ?? "Unable to postpone activity.");
      return;
    }

    setActivities((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, status: "postponed", completedAt: null } : a
      )
    );
    setPostponeTarget(null);
    toast.success(
      `Moved to ${format(parseISO(targetDate), "MMM d, yyyy")} with history preserved`
    );
  }

  async function handleQuickPostponeTomorrow(activity: DailyActivityRecord) {
    const tomorrow = addDaysToIsoDate(activity.scheduledDate, 1);
    await handleConfirmPostpone(activity.id, tomorrow, "");
  }

  async function handleUploadAttachment(file: File) {
    if (!seed.note) return;
    setIsUploading(true);
    const fd = new FormData();
    fd.append("noteId", seed.note.id);
    fd.append("file", file);

    const res = await uploadDailyNoteAttachmentAction(fd);
    setIsUploading(false);

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Attachment upload failed.");
      return;
    }

    setAttachments((prev) => [res.data!, ...prev]);
    toast.success("Attachment uploaded");
  }

  async function handleDeleteAttachment(attachmentId: string) {
    const previous = attachments;
    setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));

    const res = await deleteDailyNoteAttachmentAction(attachmentId);
    if (!res.success) {
      setAttachments(previous);
      toast.error(res.error ?? "Unable to delete attachment.");
    } else {
      toast.success("Attachment deleted");
    }
  }

  const isToday = seed.selectedDate === seed.todayDate;

  return (
    <div className="space-y-6">
      {/* Top Bar: Title, Date Navigation & Save Status */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              END Note
            </h2>
            <Badge
              variant={lifecycleStatus === "reviewed" ? "default" : "secondary"}
              className="capitalize"
            >
              {lifecycleStatus.replace("_", " ")}
            </Badge>
            <Badge variant="outline" className="text-xs font-normal">
              {seed.timezone}
            </Badge>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {format(parseISO(seed.selectedDate), "EEEE, MMMM d, yyyy")}
            {isToday ? " · Today" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date switcher */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Previous day"
              onClick={() =>
                navigateToDate(addDaysToIsoDate(seed.selectedDate, -1))
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Input
              type="date"
              aria-label="Select date"
              value={seed.selectedDate}
              onChange={(e) => {
                if (e.target.value) navigateToDate(e.target.value);
              }}
              className="h-7 w-[136px] border-0 bg-transparent px-1.5 text-xs shadow-none focus-visible:ring-0"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Next day"
              onClick={() =>
                navigateToDate(addDaysToIsoDate(seed.selectedDate, 1))
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            {!isToday && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={() => navigateToDate(seed.todayDate)}
              >
                Today
              </Button>
            )}
          </div>

          {/* Save status indicator */}
          {seed.persistenceReady && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                {saveStatus === "saving" && (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    Saving...
                  </>
                )}
                {saveStatus === "saved" && (
                  <>
                    <Check className="h-3.5 w-3.5 text-success" />
                    Saved
                  </>
                )}
                {saveStatus === "dirty" && (
                  <>
                    <Clock className="h-3.5 w-3.5 text-warning" />
                    Unsaved
                  </>
                )}
                {saveStatus === "error" && (
                  <>
                    <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                    Save failed
                  </>
                )}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saveStatus === "saving"}
                onClick={() => void persistDraft(latestDraftRef.current)}
                className="gap-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </Button>

              {lifecycleStatus !== "reviewed" && (
                <Button
                  type="button"
                  size="sm"
                  disabled={saveStatus === "saving"}
                  onClick={() =>
                    void persistDraft(latestDraftRef.current, "reviewed")
                  }
                  className="gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Reviewed
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {!seed.persistenceReady && (
        <Card className="border-warning/40 bg-warning/10">
          <CardContent className="flex items-start gap-3 p-4 text-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div>
              <p className="font-medium text-foreground">
                Database persistence is not connected yet
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Ensure Supabase environment variables are configured and
                migrations 000001–000009 are applied to enable saving END Notes,
                tasks, and private attachments.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="space-y-5"
      >
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="plan" className="gap-1.5">
            <Sun className="h-4 w-4" />
            <span>Today&apos;s Plan</span>
          </TabsTrigger>
          <TabsTrigger value="eod" className="gap-1.5">
            <MoonStar className="h-4 w-4" />
            <span>End of Day</span>
          </TabsTrigger>
          <TabsTrigger value="all" className="gap-1.5">
            <Archive className="h-4 w-4" />
            <span>All END Notes</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="plan">
          <TodaysPlanTab
            activities={activities}
            isMutating={isMutating || !seed.persistenceReady}
            onCreateActivity={handleCreateActivity}
            onStatusChange={handleStatusChange}
            onUpdateActivity={handleUpdateActivity}
            onDeleteActivity={handleDeleteActivity}
            onPostponeClick={setPostponeTarget}
          />
        </TabsContent>

        <TabsContent value="eod">
          <EndOfDayTab
            draft={draft}
            activities={activities}
            attachments={attachments}
            isMutating={isMutating || !seed.persistenceReady}
            isUploading={isUploading}
            onDraftChange={handleDraftChange}
            onCreateActivity={handleCreateActivity}
            onStatusChange={handleStatusChange}
            onUpdateActivity={handleUpdateActivity}
            onDeleteActivity={handleDeleteActivity}
            onPostponeClick={setPostponeTarget}
            onQuickPostponeTomorrow={handleQuickPostponeTomorrow}
            onUploadAttachment={handleUploadAttachment}
            onDeleteAttachment={handleDeleteAttachment}
          />
        </TabsContent>

        <TabsContent value="all">
          <AllEndNotesTab
            summaries={seed.summaries}
            selectedDate={seed.selectedDate}
            todayDate={seed.todayDate}
            onOpenDate={(dateStr, targetTab = "eod") =>
              navigateToDate(dateStr, targetTab)
            }
          />
        </TabsContent>
      </Tabs>

      <PostponeDialog
        activity={postponeTarget}
        open={Boolean(postponeTarget)}
        isSubmitting={isMutating}
        onOpenChange={(open) => {
          if (!open) setPostponeTarget(null);
        }}
        onConfirm={handleConfirmPostpone}
      />
    </div>
  );
}
