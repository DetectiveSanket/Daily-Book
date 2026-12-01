"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  ListTodo,
  Loader2,
  MoonStar,
  Repeat,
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
  getEndNoteDetailAction,
  postponeActivityAction,
  saveDailyNoteAction,
  updateDailyActivityAction,
  uploadDailyNoteAttachmentAction,
} from "@/lib/actions/end-note";
import {
  createRecurrenceRuleAction,
  deleteRecurrenceRuleAction,
  toggleRecurrenceRuleAction,
  updateRecurrenceRuleAction,
} from "@/lib/actions/recurrence";
import { addDaysToIsoDate } from "@/lib/utils/date";
import type {
  ActivityKind,
  ActivityPriority,
  ActivityStatus,
  DailyActivityRecord,
  DailyNoteLifecycleStatus,
  EndNoteAttachment,
  EndNoteWorkspaceSeed,
  RecurrenceRuleRecord,
} from "@/types/end-note";
import { AllEndNotesTab } from "./all-end-notes-tab";
import { AllTasksTab } from "./all-tasks-tab";
import { EndOfDayTab, type NoteDraftState } from "./end-of-day-tab";
import { PostponeDialog } from "./postpone-dialog";
import {
  RecurrenceRuleDialog,
  type RecurrenceRuleFormSubmit,
} from "./recurrence-rule-dialog";
import { RecurringTasksTab } from "./recurring-tasks-tab";
import { TaskHistoryDialog } from "./task-history-dialog";
import { TodaysPlanTab } from "./todays-plan-tab";

type EndNoteTab = "plan" | "eod" | "all" | "tasks" | "recurring";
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
  const [allActivities, setAllActivities] = useState<DailyActivityRecord[]>(
    seed.allActivities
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
  const [historyTarget, setHistoryTarget] =
    useState<DailyActivityRecord | null>(null);
  const [recurrenceRules, setRecurrenceRules] = useState<
    RecurrenceRuleRecord[]
  >(seed.recurrenceRules);
  const [recurrenceDialogOpen, setRecurrenceDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurrenceRuleRecord | null>(
    null
  );

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDraftRef = useRef<NoteDraftState>(draft);
  const saveSeqRef = useRef<number>(0);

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
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const seqAtStart = saveSeqRef.current;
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
        setLifecycleStatus(res.data.lifecycleStatus);
        if (saveSeqRef.current === seqAtStart) {
          setSaveStatus("saved");
        } else {
          setSaveStatus("dirty");
        }
        if (res.data.carriedForwardCount > 0 && res.data.carriedTargetDate) {
          setActivities((prev) =>
            prev.map((a) =>
              a.status === "pending" || a.status === "in_progress"
                ? { ...a, status: "postponed", completedAt: null }
                : a
            )
          );
          setAllActivities((prev) =>
            prev.map((a) =>
              a.dailyNoteId === seed.note?.id &&
              (a.status === "pending" || a.status === "in_progress")
                ? { ...a, status: "postponed", completedAt: null }
                : a
            )
          );
          router.refresh();
          toast.success(
            `Marked as reviewed · ${res.data.carriedForwardCount} pending ${
              res.data.carriedForwardCount === 1 ? "task" : "tasks"
            } carried forward to ${format(
              parseISO(res.data.carriedTargetDate),
              "MMM d"
            )}`
          );
        }
      } else {
        setSaveStatus("error");
        toast.error(res.error ?? "Failed to save END Note.");
      }
    },
    [seed.note, lifecycleStatus, router]
  );

  function handleDraftChange(patch: Partial<NoteDraftState>) {
    const updated = { ...latestDraftRef.current, ...patch };
    latestDraftRef.current = updated;
    saveSeqRef.current += 1;
    setDraft(updated);
    setSaveStatus("dirty");

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = setTimeout(() => {
      void persistDraft(latestDraftRef.current);
    }, 900);
  }

  async function navigateToDate(
    dateStr: string,
    tab: EndNoteTab = activeTab
  ) {
    if (autosaveTimerRef.current && seed.note) {
      await persistDraft(latestDraftRef.current);
    }
    router.push(`/end-note?date=${dateStr}&tab=${tab}`);
  }

  const liveSummaries = useMemo(() => {
    if (!seed.note) return seed.summaries;

    let plannedCount = 0;
    let completedCount = 0;
    let pendingCount = 0;
    let postponedCount = 0;
    let unplannedCount = 0;

    for (const act of activities) {
      if (act.activityKind === "planned") plannedCount += 1;
      if (act.activityKind === "unplanned") unplannedCount += 1;
      if (act.status === "completed") completedCount += 1;
      if (act.status === "pending" || act.status === "in_progress")
        pendingCount += 1;
      if (act.status === "postponed") postponedCount += 1;
    }

    const liveItem = {
      id: seed.note.id,
      localDate: seed.selectedDate,
      title: draft.title,
      slogan: draft.slogan,
      overallSummary:
        draft.overallSummary ||
        draft.wentWellNote ||
        draft.challengesNote ||
        draft.tomorrowNote,
      learningNote: draft.learningNote,
      mood: draft.mood,
      dayRating: draft.dayRating,
      lifecycleStatus,
      plannedCount,
      completedCount,
      pendingCount,
      postponedCount,
      unplannedCount,
      attachmentCount: attachments.length,
      updatedAt: seed.note.updatedAt,
    };

    const exists = seed.summaries.some(
      (s) => s.localDate === seed.selectedDate
    );
    if (exists) {
      return seed.summaries.map((s) =>
        s.localDate === seed.selectedDate ? liveItem : s
      );
    }
    return [liveItem, ...seed.summaries];
  }, [
    seed.note,
    seed.selectedDate,
    seed.summaries,
    activities,
    attachments.length,
    draft,
    lifecycleStatus,
  ]);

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
    setAllActivities((prev) => [res.data!, ...prev]);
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
    const previousAll = allActivities;
    const nextCompletedAt =
      status === "completed" ? new Date().toISOString() : null;

    setActivities((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, status, completedAt: nextCompletedAt } : a
      )
    );
    setAllActivities((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, status, completedAt: nextCompletedAt } : a
      )
    );

    const res = await updateDailyActivityAction({ activityId, status });
    if (!res.success) {
      setActivities(previous);
      setAllActivities(previousAll);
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
    const previousAll = allActivities;
    setActivities((prev) =>
      prev.map((a) => (a.id === activityId ? { ...a, ...patch } : a))
    );
    setAllActivities((prev) =>
      prev.map((a) => (a.id === activityId ? { ...a, ...patch } : a))
    );

    const res = await updateDailyActivityAction({ activityId, ...patch });
    if (!res.success) {
      setActivities(previous);
      setAllActivities(previousAll);
      toast.error(res.error ?? "Unable to update activity.");
    } else {
      toast.success("Activity updated");
    }
  }

  async function handleDeleteActivity(activityId: string) {
    const previous = activities;
    const previousAll = allActivities;
    setActivities((prev) => prev.filter((a) => a.id !== activityId));
    setAllActivities((prev) => prev.filter((a) => a.id !== activityId));

    const res = await deleteDailyActivityAction(activityId);
    if (!res.success) {
      setActivities(previous);
      setAllActivities(previousAll);
      toast.error(res.error ?? "Unable to delete activity.");
    } else {
      toast.success("Activity removed");
    }
  }

  async function refreshActiveDateActivities() {
    const detail = await getEndNoteDetailAction(seed.selectedDate);
    if (!detail.success || !detail.data) return;
    const fresh = detail.data.activities;
    setActivities(fresh);
    setAllActivities((prev) => {
      const otherDays = prev.filter(
        (a) => a.scheduledDate !== seed.selectedDate
      );
      return [...fresh, ...otherDays];
    });
  }

  function handleOpenNewRule() {
    setEditingRule(null);
    setRecurrenceDialogOpen(true);
  }

  function handleOpenEditRule(rule: RecurrenceRuleRecord) {
    setEditingRule(rule);
    setRecurrenceDialogOpen(true);
  }

  async function handleSubmitRecurrenceRule(values: RecurrenceRuleFormSubmit) {
    setIsMutating(true);
    try {
      if (editingRule) {
        const res = await updateRecurrenceRuleAction({
          ruleId: editingRule.id,
          title: values.title,
          description: values.description,
          priority: values.priority,
          frequency: values.frequency,
          intervalCount: values.intervalCount,
          weekdays: values.weekdays,
          startDate: values.startDate,
          endDate: values.endDate,
          editScope: values.editScope,
        });

        if (!res.success || !res.data) {
          toast.error(res.error ?? "Unable to update recurring task.");
          return;
        }

        const updatedRule = res.data.rule;
        setRecurrenceRules((prev) =>
          prev.map((r) => (r.id === updatedRule.id ? updatedRule : r))
        );
        setRecurrenceDialogOpen(false);
        setEditingRule(null);
        toast.success("Recurring task updated.");
        await refreshActiveDateActivities();
        router.refresh();
      } else {
        const res = await createRecurrenceRuleAction({
          title: values.title,
          description: values.description,
          priority: values.priority,
          frequency: values.frequency,
          intervalCount: values.intervalCount,
          weekdays: values.weekdays,
          startDate: values.startDate,
          endDate: values.endDate,
        });

        if (!res.success || !res.data) {
          toast.error(res.error ?? "Unable to create recurring task.");
          return;
        }

        const createdRule = res.data.rule;
        setRecurrenceRules((prev) => [createdRule, ...prev]);
        setRecurrenceDialogOpen(false);
        setEditingRule(null);
        toast.success(
          res.data.generatedCount > 0
            ? `Recurring task created (${res.data.generatedCount} occurrence${res.data.generatedCount > 1 ? "s" : ""} generated).`
            : "Recurring task created."
        );
        await refreshActiveDateActivities();
        router.refresh();
      }
    } finally {
      setIsMutating(false);
    }
  }

  async function handleToggleRecurrenceRule(rule: RecurrenceRuleRecord) {
    setIsMutating(true);
    try {
      const res = await toggleRecurrenceRuleAction({
        ruleId: rule.id,
        isActive: !rule.isActive,
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Unable to update recurring rule.");
        return;
      }

      const updatedRule = res.data.rule;
      setRecurrenceRules((prev) =>
        prev.map((r) => (r.id === updatedRule.id ? updatedRule : r))
      );
      toast.success(
        updatedRule.isActive
          ? "Recurring task resumed."
          : "Recurring task paused."
      );
      await refreshActiveDateActivities();
      router.refresh();
    } finally {
      setIsMutating(false);
    }
  }

  async function handleDeleteRecurrenceRule(ruleId: string) {
    setIsMutating(true);
    try {
      const res = await deleteRecurrenceRuleAction({ ruleId });
      if (!res.success) {
        toast.error(res.error ?? "Unable to delete recurring rule.");
        return;
      }
      setRecurrenceRules((prev) => prev.filter((r) => r.id !== ruleId));
      toast.success("Recurring rule deleted.");
      router.refresh();
    } finally {
      setIsMutating(false);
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
    setAllActivities((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, status: "postponed", completedAt: null } : a
      )
    );
    setPostponeTarget(null);
    router.refresh();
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
  const isFutureDate = seed.selectedDate > seed.todayDate;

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
                Apply migrations{" "}
                <code>20261129000003_end_note_and_tasks.sql</code>,{" "}
                <code>20261129000006_harden_fk_ownership_and_audit_immutability.sql</code>
                , and <code>20261129000009_daily_note_custom_sections.sql</code>{" "}
                in your Supabase SQL Editor to enable saving END Notes, tasks,
                and attachments.
              </p>
              {seed.persistenceError && (
                <p className="mt-1.5 text-xs font-mono text-warning">
                  Details: {seed.persistenceError}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="space-y-5"
      >
        <TabsList className="grid w-full grid-cols-2 gap-2 sm:inline-flex sm:w-auto sm:gap-3 bg-transparent p-0 group-data-horizontal/tabs:h-auto">
          <TabsTrigger
            value="plan"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <Sun className="h-4 w-4 shrink-0" />
            <span className="truncate">Today&apos;s Plan</span>
          </TabsTrigger>
          <TabsTrigger
            value="eod"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <MoonStar className="h-4 w-4 shrink-0" />
            <span className="truncate">End of Day</span>
          </TabsTrigger>
          <TabsTrigger
            value="tasks"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <ListTodo className="h-4 w-4 shrink-0" />
            <span className="truncate">All Tasks</span>
          </TabsTrigger>
          <TabsTrigger
            value="recurring"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <Repeat className="h-4 w-4 shrink-0" />
            <span className="truncate">Recurring</span>
          </TabsTrigger>
          <TabsTrigger
            value="all"
            className="h-10 gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground shadow-2xs transition-all hover:border-primary/40 hover:text-foreground data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:border-primary dark:data-active:bg-primary dark:data-active:text-primary-foreground"
          >
            <Archive className="h-4 w-4 shrink-0" />
            <span className="truncate">All END Notes</span>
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
            onHistoryClick={setHistoryTarget}
            onNewRecurringClick={handleOpenNewRule}
          />
        </TabsContent>

        <TabsContent value="eod" className="space-y-6">
          {isFutureDate ? (
            <Card className="border-border/80 shadow-2xs">
              <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h3 className="text-base font-semibold">
                    {format(parseISO(seed.selectedDate), "MMMM d, yyyy")} is a
                    future date
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    End of Day reflections are for today or past dates once the
                    day unfolds. You can still plan upcoming tasks for this date
                    in Today&apos;s Plan, or jump back to Today.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleTabChange("plan")}
                  >
                    Plan tasks for this date
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void navigateToDate(seed.todayDate, "eod")}
                  >
                    Go to Today
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <EndOfDayTab
                selectedDate={seed.selectedDate}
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
                onHistoryClick={setHistoryTarget}
                onUploadAttachment={handleUploadAttachment}
                onDeleteAttachment={handleDeleteAttachment}
              />

              {seed.persistenceReady && (
                <Card className="border-border/80 bg-card/95 shadow-2xs">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {saveStatus === "saving" && (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span>Saving your End of Day journal...</span>
                        </>
                      )}
                      {saveStatus === "saved" && (
                        <>
                          <Check className="h-4 w-4 text-success" />
                          <span>
                            All End of Day changes are saved automatically.
                          </span>
                        </>
                      )}
                      {saveStatus === "dirty" && (
                        <>
                          <Clock className="h-4 w-4 text-warning" />
                          <span>
                            Unsaved changes (autosaves shortly, or click Save).
                          </span>
                        </>
                      )}
                      {saveStatus === "error" && (
                        <>
                          <AlertCircle className="h-4 w-4 text-destructive" />
                          <span>
                            Failed to save. Click Save End of Day to retry.
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={saveStatus === "saving"}
                        onClick={() => void persistDraft(latestDraftRef.current)}
                        className="gap-1.5"
                      >
                        <Save className="h-4 w-4" />
                        Save End of Day
                      </Button>
                      {lifecycleStatus !== "reviewed" ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={saveStatus === "saving"}
                          onClick={() =>
                            void persistDraft(latestDraftRef.current, "reviewed")
                          }
                          className="gap-1.5"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark as Reviewed
                        </Button>
                      ) : (
                        <Badge variant="default" className="h-8 gap-1 px-3">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Reviewed
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="tasks">
          <AllTasksTab
            allActivities={allActivities}
            todayDate={seed.todayDate}
            onStatusChange={handleStatusChange}
            onUpdateActivity={handleUpdateActivity}
            onDeleteActivity={handleDeleteActivity}
            onPostponeClick={setPostponeTarget}
            onHistoryClick={setHistoryTarget}
            onOpenDate={(dateStr, targetTab = "plan") =>
              void navigateToDate(dateStr, targetTab)
            }
          />
        </TabsContent>

        <TabsContent value="recurring">
          <RecurringTasksTab
            rules={recurrenceRules}
            todayDate={seed.todayDate}
            isMutating={isMutating || !seed.persistenceReady}
            onNewRuleClick={handleOpenNewRule}
            onEditRuleClick={handleOpenEditRule}
            onToggleRule={(rule) => void handleToggleRecurrenceRule(rule)}
            onDeleteRule={(ruleId) => void handleDeleteRecurrenceRule(ruleId)}
          />
        </TabsContent>

        <TabsContent value="all">
          <AllEndNotesTab
            summaries={liveSummaries}
            selectedDate={seed.selectedDate}
            todayDate={seed.todayDate}
            onOpenDate={(dateStr, targetTab = "eod") =>
              void navigateToDate(dateStr, targetTab)
            }
          />
        </TabsContent>
      </Tabs>

      <PostponeDialog
        key={postponeTarget ? `postpone-${postponeTarget.id}` : "postpone-none"}
        activity={postponeTarget}
        open={Boolean(postponeTarget)}
        isSubmitting={isMutating}
        onOpenChange={(open) => {
          if (!open) setPostponeTarget(null);
        }}
        onConfirm={handleConfirmPostpone}
      />

      <TaskHistoryDialog
        key={historyTarget ? `history-${historyTarget.id}` : "history-none"}
        activity={historyTarget}
        open={Boolean(historyTarget)}
        onOpenChange={(open) => {
          if (!open) setHistoryTarget(null);
        }}
      />

      <RecurrenceRuleDialog
        key={editingRule ? `rec-edit-${editingRule.id}` : `rec-new-${recurrenceDialogOpen}`}
        rule={editingRule}
        defaultStartDate={seed.selectedDate}
        open={recurrenceDialogOpen}
        isSubmitting={isMutating}
        onOpenChange={(open) => {
          setRecurrenceDialogOpen(open);
          if (!open) setEditingRule(null);
        }}
        onSubmit={handleSubmitRecurrenceRule}
      />
    </div>
  );
}
